import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { ChevronRight, CircleAlert, Plus, Presentation } from 'lucide-react'
import { ShowMedsSheet } from './ShowMedsSheet'
import {
  listMedications,
  removeMedication,
  MAX_MEDICATIONS,
  type RegisteredMedication,
} from '../lib/db'
import { useDialog } from '../lib/dialog'
import { friendlyError } from '../lib/errors'
import { getDrugBySeq } from '../lib/nedrug-api'
import { getHealthFoodByReportNo } from '../lib/healthfood-api'
import { findConflictsAmong, type AmongResult } from '../lib/dur'
import { MedBadge, MedsDurNotice, type AmongStatus, type MedsCheck } from './MedsDurNotice'
import { splitMedName } from '../lib/med-name'
import type { DetailActions, DetailTarget } from './DetailModal'

interface Props {
  refreshSignal?: number
  onChange?: () => void
  /** "확인" 탭으로 이동해 약을 검색 */
  onAdd?: () => void
  /** 약 상세 열기·바꾸기·닫기 (App의 상세 상태) */
  setDetail?: Dispatch<SetStateAction<DetailTarget>>
  /** 내 약끼리 대조 결과를 홈 요약에 나눠 준다. 어느 갱신 신호의 결과인지 같이 (plan.md 78) */
  onAmongResult?: (signal: number, result: AmongResult) => void
  /** 대조 상태가 바뀔 때마다 알린다. 열려 있는 상세가 이것을 본다 (plan.md 103) */
  onCheckChange?: (check: MedsCheck) => void
  /** 지금 탭을 다시 누를 때마다 바뀐다 */
  rootSignal?: number
}

export function RegisteredList({ refreshSignal, onChange, onAdd, setDetail, onAmongResult, onCheckChange, rootSignal = 0 }: Props) {
  const [meds, setMeds] = useState<RegisteredMedication[]>([])
  // 의사·약사에게 보여 주는 화면 (plan.md 101). 연 때의 rootSignal을 들고 있어, 지금 탭을 다시 누르면 닫힌다
  const [shownAt, setShownAt] = useState<number>()
  const closeShow = useCallback(() => setShownAt(undefined), [])
  // 뺀 뒤 초점을 줄 자리 (뺀 줄의 순서). 줄이 사라지면 초점이 문서 처음으로 가 버렸다 (plan.md 96)
  const refocusAt = useRef<number | null>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const [loading, setLoading] = useState(true)
  // 목록을 못 읽음. "등록한 약이 없어요"로 보이면 약이 지워진 줄 안다 (plan.md 103)
  const [loadFailed, setLoadFailed] = useState(false)
  // 내 약끼리 병용금기 (plan.md 61). 대조 전이거나 대조 자체가 실패하면 undefined
  const [dur, setDur] = useState<AmongResult | undefined>()
  // 대조 진행 상태: 확인 중이면 "확인하고 있어요", 실패하면 "확인하지 못했어요 + 다시 확인" (plan.md 83)
  const [durStatus, setDurStatus] = useState<AmongStatus>('idle')
  // 지우기·다시 확인으로 대조가 겹치면 마지막 것만 화면에 반영한다
  const amongSeq = useRef(0)
  const { confirm, toast } = useDialog()

  const checkAmong = useCallback(
    (list: RegisteredMedication[], isCurrent: () => boolean = () => true, report?: (r: AmongResult) => void) => {
    const seq = ++amongSeq.current
    const current = () => isCurrent() && seq === amongSeq.current
    setDur(undefined)
    if (list.length < 2) {
      setDurStatus('idle')
      report?.({ conflicts: [], unchecked: 0 })
      return
    }
    setDurStatus('checking')
    findConflictsAmong(list)
      .then((r) => {
        if (!current()) return
        setDur(r)
        setDurStatus('idle')
        report?.(r)
      })
      .catch(() => {
        // 초록으로 단정하지 않는다: 결과 대신 "확인하지 못했어요"를 보인다
        if (current()) setDurStatus('failed')
      })
    },
    [],
  )
  const onAmongResultRef = useRef(onAmongResult)
  useEffect(() => {
    onAmongResultRef.current = onAmongResult
  }, [onAmongResult])

  useEffect(() => {
    onCheckChange?.({ result: dur, status: durStatus, onRetry: () => checkAmong(meds) })
  }, [onCheckChange, dur, durStatus, meds, checkAmong])

  // "불러오는 중"은 처음 한 번만(초기값). 다시 불러올 때마다 띄우면 목록이 잠깐 사라져 초점이 문서 처음으로 갔다 (plan.md 96)
  useEffect(() => {
    let cancelled = false
    listMedications()
      .then((list) => {
        if (cancelled) return
        setLoadFailed(false)
        setMeds(list)
        const signal = refreshSignal ?? 0
        checkAmong(list, () => !cancelled, (r) => onAmongResultRef.current?.(signal, r))
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [refreshSignal, checkAmong])

  /** 다시 읽는다. 버튼이 사라지므로 초점은 첫 줄(없으면 제목)로 */
  function reload() {
    setLoadFailed(false)
    setLoading(true)
    refocusAt.current = 0
    onChange?.()
  }

  /**
   * 줄을 누르면 상세를 바로 열고(저장된 내용 + 불러오는 중), 식약처에서 한 건을 다시 받아 바꾼다 (plan.md 73).
   * 받는 사이 상세를 닫았거나 다른 약을 열었으면 바꾸지 않는다
   */
  async function openDetail(med: RegisteredMedication) {
    if (!setDetail || med.id == null) return
    const id = med.id
    const actions: DetailActions = {
      onRemove: () => void handleRemove(id, med.itemName, med.kind, () => setDetail(null)),
    }
    const isSame = (t: DetailTarget) => t?.kind === 'saved' && t.med.id === id
    setDetail({ kind: 'saved', med, loading: true, actions })
    try {
      const target: DetailTarget =
        med.kind === 'drug'
          ? await getDrugBySeq(med.itemSeq).then((raw) => (raw ? { kind: 'drug', raw, actions, myMed: med } : null))
          : await getHealthFoodByReportNo(med.itemSeq).then((raw) =>
              raw ? { kind: 'healthfood', raw, actions, myMed: med } : null,
            )
      setDetail((prev) => (isSame(prev) ? (target ?? { kind: 'saved', med, loading: false, actions }) : prev))
    } catch (e) {
      const onRetry = () => void openDetail(med)
      setDetail((prev) =>
        isSame(prev)
          ? { kind: 'saved', med, loading: false, error: friendlyError(e), onRetry, actions }
          : prev,
      )
    }
  }

  async function handleRemove(id: number, name: string, kind: 'drug' | 'healthfood', onRemoved?: () => void) {
    const ok = await confirm({
      title: kind === 'drug' ? '이 약을 내 약에서 뺄까요?' : '이 영양제를 내 약에서 뺄까요?',
      message: (
        <>
          <b>{name}</b>
          <br />
          내 약 목록에서 빠져요. 더 이상 드시지 않을 때만 빼&nbsp;주세요.
        </>
      ),
      confirmLabel: '빼기',
      cancelLabel: '취소',
      variant: 'danger',
    })
    if (!ok) return
    onRemoved?.()
    try {
      await removeMedication(id)
      const list = await listMedications()
      refocusAt.current = Math.max(0, meds.findIndex((m) => m.id === id))
      setMeds(list)
      checkAmong(list)
      toast(`${name} 내 약에서 뺐어요.`, 'success')
      onChange?.()
    } catch (e) {
      toast(friendlyError(e), 'error')
    }
  }

  // 뺀 줄 자리의 다음 줄(마지막이었으면 그 앞 줄), 다 뺐으면 화면 제목으로
  useEffect(() => {
    const at = refocusAt.current
    if (at === null) return
    refocusAt.current = null
    const rows = listRef.current?.querySelectorAll<HTMLElement>('.med-row')
    const title = [...document.querySelectorAll<HTMLElement>('.app__main .screen-head__title')].find((t) => t.offsetParent !== null)
    const next = rows?.length ? rows[Math.min(at, rows.length - 1)] : title
    next?.focus()
  }, [meds])

  if (loading) {
    return (
      <p className="loading-line">
        <span className="spinner" aria-hidden="true" /> 불러오는 중
      </p>
    )
  }

  if (loadFailed) {
    return (
      <>
        <div className="notice notice--error" role="alert">
          <CircleAlert aria-hidden="true" />
          <span>
            <b>내 약을 불러오지 못했어요.</b> 약이 없다는 뜻이 아니에요. 다시 불러와 보시고, 계속 안 되면 앱을 껐다 켜&nbsp;주세요.
          </span>
        </div>
        <div className="block-actions">
          <button type="button" className="btn btn--primary" onClick={reload}>
            다시 불러오기
          </button>
        </div>
      </>
    )
  }

  if (meds.length === 0) {
    return (
      <>
        <div className="group empty-box">
          <p className="empty-box__title">아직 등록한 약이 없어요</p>
          <ol className="steps">
            <li>
              <b>확인</b> 탭에서 드시는 약 이름을 검색해요.
              <span className="steps__eg">예: 와파린, 종합비타민, 오메가3</span>
            </li>
            <li>
              검색 결과에서 <b>내 약에 등록</b>을 눌러요.
            </li>
            <li>
              새 제품을 살 때 <b>약 궁합 보기</b>를 누르면 함께 먹어도 되는지 알려&nbsp;드려요.
            </li>
          </ol>
        </div>
        <div className="block-actions">
          <button type="button" className="btn btn--primary" onClick={onAdd}>
            <Plus aria-hidden="true" /> 약 검색해서 등록하기
          </button>
        </div>
      </>
    )
  }

  return (
    <>
      <div className="block-actions">
        <button type="button" className="btn btn--primary" onClick={() => setShownAt(rootSignal)}>
          <Presentation aria-hidden="true" /> 의사·약사에게 보여&nbsp;주기
        </button>
      </div>
      {shownAt === rootSignal && <ShowMedsSheet meds={meds} onClose={closeShow} />}
      <MedsDurNotice result={dur} page status={durStatus} onRetry={() => checkAmong(meds)} />
      <h2 className="group-label">
        등록한 약 <span className="num">{meds.length}</span>/{MAX_MEDICATIONS}
      </h2>
      <ul className="group" ref={listRef}>
        {meds.map((m) => (
          <li key={m.id}>
            <button type="button" className="row med-row" onClick={() => void openDetail(m)}>
              <MedRowBody med={m}>
                <MedBadge result={dur} kind={m.kind} itemSeq={m.itemSeq} />
              </MedRowBody>
              <ChevronRight className="row__chev" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      {meds.length < MAX_MEDICATIONS ? (
        <div className="block-actions">
          <button type="button" className="btn btn--secondary" onClick={onAdd}>
            <Plus aria-hidden="true" /> 약 추가하기
          </button>
        </div>
      ) : (
        <p className="group-note">
          최대 {MAX_MEDICATIONS}개까지 등록할 수 있어요. 더 드시지 않는 약을 빼면 새로 추가할 수&nbsp;있어요.
        </p>
      )}
    </>
  )
}

/**
 * 내 약 한 줄 (시안 E): 의약품은 이름(크게) / 용량 / 성분, 영양제는 이름 / "영양제". 제조사는 상세에서.
 * 허가 이름 글자는 그대로 두고 자리만 나눈다 (`splitMedName`)
 */
function MedRowBody({ med, children }: { med: RegisteredMedication; children?: React.ReactNode }) {
  if (med.kind === 'healthfood') {
    return (
      <span className="row__body">
        <span className="med-row__name">{med.itemName}</span>
        <span className="row__sub">영양제</span>
        {children}
      </span>
    )
  }
  const p = splitMedName(med.itemName)
  return (
    <span className="row__body">
      <span className="med-row__name">{p.name}</span>
      {p.dose && <span className="med-row__dose">{p.dose}</span>}
      <span className="row__sub">{[p.ingredient, ...p.notes].filter(Boolean).join(' · ') || '의약품'}</span>
      {children}
    </span>
  )
}

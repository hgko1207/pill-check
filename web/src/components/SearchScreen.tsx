import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ChevronRight,
  CircleAlert,
  Info,
  Pill,
  ScanBarcode,
  Search,
  Sparkles,
  TriangleAlert,
  X,
} from 'lucide-react'
import { searchDrug, searchDrugByBarcode } from '../lib/nedrug-api'
import { searchHealthFood, groupSameName } from '../lib/healthfood-api'
import { addMedication, listMedications } from '../lib/db'
import { checkInteraction, findConflictsAmong } from '../lib/dur'
import { friendlyError } from '../lib/errors'
import { useDialog } from '../lib/dialog'
import type { NedrugItem, InteractionResult, UnifiedSearchResult } from '../lib/types'
import type { HealthFoodItem } from '../lib/healthfood-api'
import type { RegisteredMedication } from '../lib/db'
import { ScanSheet, type ScanOutcome } from './ScanSheet'
import { splitMedName } from '../lib/med-name'
import { TvIngredientSheet } from './TvIngredientSheet'
import { ResultSheet } from './ResultSheet'
import { IngredientCard } from './IngredientCard'
import { Disclaimer } from './Disclaimer'
import { pairLabel } from './MedsDurNotice'
import type { DetailTarget } from './DetailModal'

interface Props {
  onMedicationsChanged?: () => void
  /** 부모(App)에서 갱신 신호 — 등록약을 다시 불러온다 */
  refreshSignal?: number
  /** 결과 줄을 누르면 상세 화면 열기 */
  onOpenDetail?: (target: DetailTarget) => void
  /** "내 약" 탭으로 이동 */
  onShowMeds?: () => void
  /** 확인 탭이 보이는 중인가. 숨겨지면 덮는 화면을 닫는다 (뒤로 가기 기록이 숨은 화면에 남지 않게, plan.md 63) */
  active?: boolean
  /** 지금 탭을 다시 누르면 바뀌는 값: 결과 화면을 닫고 처음으로 */
  rootSignal?: number
}

interface DrugWithRaw extends UnifiedSearchResult {
  kind: 'drug'
  raw: NedrugItem
}

interface HealthFoodWithRaw extends UnifiedSearchResult {
  kind: 'healthfood'
  raw: HealthFoodItem
  /** 같은 제품명으로 묶인 신고 건수 (제조 공장만 다름) */
  sameNameCount: number
}

type SearchResultWithRaw = DrugWithRaw | HealthFoodWithRaw

function adaptDrug(item: NedrugItem): DrugWithRaw | null {
  if (!item.ITEM_SEQ || !item.ITEM_NAME) return null
  return {
    kind: 'drug',
    id: item.ITEM_SEQ,
    name: item.ITEM_NAME,
    manufacturer: item.ENTP_NAME,
    // 이 API 응답에는 MAIN_INGR이 없고 MAIN_ITEM_INGR("[M코드]한글")만 온다 (2026-11-12 확인)
    ingredient: item.MAIN_ITEM_INGR ?? item.MAIN_INGR,
    raw: item,
  }
}

function adaptHealthFood(item: HealthFoodItem, sameNameCount: number): HealthFoodWithRaw | null {
  // 품목보고번호는 제품마다 고유(로컬 I0030 46,295건 중 빈 값·중복 0). 허가일자(PRMS_DT)는 여러 제품이 같아 쓰지 않는다
  const id = item.PRDLST_REPORT_NO || item.PRDLST_NM
  if (!id || !item.PRDLST_NM) return null
  return {
    kind: 'healthfood',
    id,
    name: item.PRDLST_NM,
    manufacturer: item.BSSH_NM,
    ingredient: item.RAWMTRL_NM,
    raw: item,
    sameNameCount,
  }
}

const isOldName = (item: HealthFoodItem) => /^\s*\(구\)/.test(item.PRDLST_NM ?? '')

function healthFoodResults(items: HealthFoodItem[]): HealthFoodWithRaw[] {
  // 이름이 "(구)"로 시작하는 옛 신고는 뒤로 (빼지는 않는다). sort는 안정 정렬이라 나머지 순서는 그대로
  const groups = groupSameName(items).sort((a, b) => Number(isOldName(a.item)) - Number(isOldName(b.item)))
  const out: HealthFoodWithRaw[] = []
  for (const { item, count } of groups) {
    const adapted = adaptHealthFood(item, count)
    if (adapted) out.push(adapted)
  }
  return out
}

/** value가 ms 넘게 유지될 때만 그 값을, 아니면 null을 돌려준다 */
function useDelayed<T>(value: T | null, ms: number): T | null {
  const [shown, setShown] = useState<T | null>(null)
  useEffect(() => {
    if (value === null) {
      setShown(null)
      return
    }
    const t = setTimeout(() => setShown(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return shown
}

export function SearchScreen({ onMedicationsChanged, refreshSignal, onOpenDetail, onShowMeds, rootSignal, active = true }: Props) {
  const [query, setQuery] = useState('')
  /** 마지막으로 검색한 말 (입력 중인 query와 구분) */
  const [searchedTerm, setSearchedTerm] = useState('')
  const [loading, setLoading] = useState(false)
  /** 의약품 결과는 보였고 영양제를 아직 받는 중 */
  const [hfPending, setHfPending] = useState(false)
  /** 검색할 때마다 1씩 올린다. 늦게 온 이전 검색의 응답은 버린다 */
  const searchSeq = useRef(0)
  const [results, setResults] = useState<SearchResultWithRaw[] | null>(null)
  /** 의약품이나 영양제 결과가 전체 건수보다 적게 왔다 (종류별 10건까지만 받는다, plan.md 62) */
  const [truncated, setTruncated] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [warn, setWarn] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [scannerOpen, setScannerOpen] = useState(false)
  const [tvOpen, setTvOpen] = useState(false)
  const [interactionContext, setInteractionContext] = useState<{
    result: InteractionResult
    product: UnifiedSearchResult
    registered: RegisteredMedication[]
  } | null>(null)
  const [actionPending, setActionPending] = useState<string | null>(null)
  // 금방 끝나는 작업(저장된 DUR 결과 등)에서 스피너가 번쩍이지 않게, 0.3초가 넘을 때만 보여 준다
  const showPending = useDelayed(actionPending, 300)
  const [registered, setRegistered] = useState<RegisteredMedication[]>([])
  const inputRef = useRef<HTMLInputElement>(null)
  const { confirm, toast } = useDialog()

  useEffect(() => {
    let cancelled = false
    listMedications().then((list) => {
      if (!cancelled) setRegistered(list)
    })
    return () => {
      cancelled = true
    }
  }, [refreshSignal])

  // 다른 탭으로 가면 덮는 화면을 닫는다. 검색어와 결과는 남긴다
  useEffect(() => {
    if (active) return
    setInteractionContext(null)
    setScannerOpen(false)
    setTvOpen(false)
  }, [active])

  // 확인 탭을 다시 누르면 결과 화면을 닫는다 (앱의 탭 다시 누르기 동작)
  useEffect(() => {
    if (rootSignal) setInteractionContext(null)
  }, [rootSignal])

  const registeredIds = new Set(registered.map((m) => m.itemSeq))

  const handleSearch = useCallback(
    async (term?: string) => {
      const q = (term ?? query).trim()
      if (q.length < 2) {
        setError('두 글자 이상 입력해 주세요.')
        return
      }
      const seq = ++searchSeq.current
      const isCurrent = () => seq === searchSeq.current
      setLoading(true)
      setHfPending(false)
      setError(null)
      setWarn(null)
      setInfo(null)

      // 영양제는 따로 받는다: 식품안전나라가 멈추면 함수가 12초 뒤에야 실패를 준다 (plan.md 57·59)
      const hfTask = searchHealthFood(q).then(
        (page) => ({ items: healthFoodResults(page.items), cut: page.total > page.items.length, error: null }),
        (e: unknown) => ({ items: [] as HealthFoodWithRaw[], cut: false, error: friendlyError(e) }),
      )

      const drugs: SearchResultWithRaw[] = []
      let drugError: string | null = null
      let drugCut = false
      try {
        const page = await searchDrug(q)
        drugCut = page.total > page.items.length
        for (const item of page.items) {
          const adapted = adaptDrug(item)
          if (adapted) drugs.push(adapted)
        }
      } catch (e) {
        drugError = friendlyError(e)
      }
      if (!isCurrent()) return

      // 검색어는 결과와 함께 바꾼다: 찾는 동안에는 이전 결과와 성분 카드를 그대로 둔다 (사라졌다 나타나는 깜빡임 방지)
      // 의약품이 1건 이상이면 영양제를 기다리지 않고 먼저 보여 준다. 0건이나 실패면 "결과가 없어요"가
      // 성급하게 뜨지 않게 영양제까지 기다린다. 영양제는 의약품 아래에 붙어 위쪽 줄이 밀리지 않는다
      if (drugs.length > 0) {
        setSearchedTerm(q)
        setResults(drugs)
        setTruncated(drugCut)
        setLoading(false)
        setHfPending(true)
      }

      const hf = await hfTask
      if (!isCurrent()) return
      setSearchedTerm(q)
      setResults([...drugs, ...hf.items])
      setTruncated(drugCut || hf.cut)
      // 의약품 검색이 실패하면 오류, 영양제만 실패하면 경고 (의약품 결과는 살아 있음)
      if (drugError) setError(drugError)
      else if (hf.error) setWarn(hf.error)
      setHfPending(false)
      setLoading(false)
    },
    [query],
  )

  // 상자 바코드는 의약품만 찾을 수 있다. 영양제 바코드는 식품안전나라 바코드 서비스 활용신청 승인 뒤에 연결한다.
  // 못 찾았거나 실패하면 바코드 화면이 그 자리에서 안내하고, 찾았을 때만 화면을 닫고 결과를 보여 준다
  const handleScan = useCallback(async (text: string): Promise<ScanOutcome> => {
    const code = text.trim()
    if (!/^\d{8,14}$/.test(code)) return { kind: 'invalid' }
    try {
      const drugs = (await searchDrugByBarcode(code)).map(adaptDrug).filter((d): d is DrugWithRaw => d !== null)
      if (drugs.length === 0) return { kind: 'not-found' }
      // 받는 중인 이름 검색의 늦은 응답이 바코드 결과를 덮지 않게 한다
      searchSeq.current++
      setScannerOpen(false)
      setHfPending(false)
      setLoading(false)
      setError(null)
      setWarn(null)
      setInfo(null)
      setQuery(drugs[0].name)
      setSearchedTerm(drugs[0].name)
      setResults(drugs)
      setTruncated(false)
      return { kind: 'found' }
    } catch (e) {
      return { kind: 'error', message: friendlyError(e) }
    }
  }, [])

  function searchByNameFromScan() {
    setScannerOpen(false)
    // 덮는 화면이 닫히고 뒤로 가기 기록이 정리된 다음 검색칸에 초점을 준다
    window.setTimeout(() => inputRef.current?.focus(), 0)
  }

  function searchIngredient(label: string) {
    setTvOpen(false)
    setQuery(label)
    void handleSearch(label)
  }

  function clearSearch() {
    setQuery('')
    setResults(null)
    setTruncated(false)
    setSearchedTerm('')
    setError(null)
    setWarn(null)
    setInfo(null)
    inputRef.current?.focus()
  }

  async function handleRegister(item: SearchResultWithRaw) {
    if (actionPending) return
    setActionPending(item.id)
    setError(null)
    try {
      await addMedication({
        kind: item.kind,
        itemSeq: item.id,
        itemName: item.name,
        manufacturer: item.manufacturer,
        mainIngredient: item.ingredient,
      })
      const list = await listMedications()
      setRegistered(list)
      toast(`${item.name} 내\u00A0약에 등록했어요.`, 'success')
      onMedicationsChanged?.()
      void warnConflictsWith(item, list)
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setActionPending(null)
    }
  }

  /**
   * 방금 등록한 약이 다른 내 약과 병용금기면 알린다 (plan.md 61). 등록은 막지 않는다 — "이미 먹고 있다"는 뜻이라서.
   * 효능군중복(노랑)은 대화상자로 띄우지 않고 내 약 탭 안내로만 보여 준다 (알림 피로를 줄이려고, plan.md 64).
   * 대조가 실패하면 조용히 넘어간다: 내 약 탭이 "확인하지 못했어요"로 알린다.
   */
  async function warnConflictsWith(item: UnifiedSearchResult, list: RegisteredMedication[]) {
    if (list.length < 2) return
    const key = `${item.kind}:${item.id}`
    let pairs: string[]
    try {
      const { conflicts } = await findConflictsAmong(list)
      pairs = conflicts
        .filter((c) => c.severity === 'danger' && (c.aKey === key || c.bKey === key))
        .map((c) => pairLabel(c.aName, c.bName))
    } catch {
      return
    }
    if (pairs.length === 0) return
    const ok = await confirm({
      title: '함께 드시면 안 되는 약이 있어요',
      message: (
        <>
          {pairs.map((p) => (
            <span key={p}>
              <b>{p}</b>
              <br />
            </span>
          ))}
          식약처 자료 기준 참고용이에요. 드시기 전에 약사에게 물어봐&nbsp;주세요.
        </>
      ),
      confirmLabel: '내 약 보기',
      cancelLabel: '닫기',
      variant: 'danger',
    })
    if (ok) onShowMeds?.()
  }

  // 결과 화면의 "다시 확인"도 이 함수를 쓴다 (그쪽은 raw 없는 UnifiedSearchResult만 갖고 있다)
  async function handleCheck(item: UnifiedSearchResult) {
    if (actionPending) return
    setActionPending(item.id)
    setError(null)
    try {
      const list = await listMedications()
      const result = await checkInteraction(item, list)
      setInteractionContext({ result, product: item, registered: list })
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setActionPending(null)
    }
  }

  const showHome = results === null && !loading

  /** 검색 결과 한 줄: 이름(크게) / 용량 / 성분, 영양제는 이름 / 제조. 누르면 상세, 아래 버튼 둘 */
  function renderResult(item: SearchResultWithRaw) {
    const isPending = showPending === item.id
    const isRegistered = registeredIds.has(item.id)
    // 상세 아래 버튼: 상세를 닫고 이 줄의 버튼과 같은 동작
    const actions = {
      onCheck: () => void handleCheck(item),
      onRegister: isRegistered ? undefined : () => void handleRegister(item),
    }
    const detailTarget: DetailTarget =
      item.kind === 'drug'
        ? { kind: 'drug', raw: item.raw, actions }
        : { kind: 'healthfood', raw: item.raw, actions }
    const parts = item.kind === 'drug' ? splitMedName(item.name) : null
    return (
      <li key={`${item.kind}-${item.id}`} className="result-item">
        <button type="button" className="row result-item__main" onClick={() => onOpenDetail?.(detailTarget)}>
          <span className="row__body">
            {parts ? (
              <>
                <span className="med-row__name">{parts.name}</span>
                {parts.dose && <span className="med-row__dose">{parts.dose}</span>}
                <span className="row__sub">{[parts.ingredient, ...parts.notes].filter(Boolean).join(' · ') || '의약품'}</span>
              </>
            ) : (
              <>
                <span className="med-row__name">{item.name}</span>
                {item.manufacturer && <span className="row__sub">제조 {item.manufacturer}</span>}
                {item.kind === 'healthfood' && item.sameNameCount > 1 && (
                  <span className="row__sub">같은 이름 신고 {item.sameNameCount}건</span>
                )}
              </>
            )}
            {isRegistered && <span className="med-badge med-badge--mine">이미 내 약</span>}
          </span>
          <ChevronRight className="row__chev" aria-hidden="true" />
        </button>
        <div className="result-item__actions">
          <button
            type="button"
            className="btn btn--primary btn--small"
            onClick={() => void handleCheck(item)}
            disabled={isPending}
          >
            {isPending ? <span className="spinner" aria-hidden="true" /> : '약\u00A0궁합 보기'}
          </button>
          {!isRegistered && (
            <button
              type="button"
              className="btn btn--secondary btn--small"
              onClick={() => void handleRegister(item)}
              disabled={isPending}
            >
              내 약에 등록
            </button>
          )}
        </div>
      </li>
    )
  }

  return (
    <>
      {/* 홈 첫 줄: 등록해 둔 내 약 요약. 누르면 내 약 탭 */}
      {showHome && registered.length > 0 && (
        <button type="button" className="hello-card" onClick={() => onShowMeds?.()}>
          <span className="hello-card__icon" aria-hidden="true">
            <Pill />
          </span>
          <span className="hello-card__body">
            <span className="hello-card__title">내 약 {registered.length}개를 등록해 두셨어요</span>
            <span className="hello-card__sub">새 제품을 찾아 약 궁합을 보세요.</span>
          </span>
          <ChevronRight className="row__chev" aria-hidden="true" />
        </button>
      )}
      <form
        className="search-form"
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          void handleSearch()
        }}
      >
        <label className="field">
          <Search aria-hidden="true" />
          <span className="sr-only">약이나 영양제 이름</span>
          <input
            ref={inputRef}
            className="field__input"
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="약이나 영양제 이름"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
          />
          {query && (
            <button type="button" className="field__clear" onClick={clearSearch} aria-label="지우기">
              <X aria-hidden="true" />
            </button>
          )}
        </label>
        {query.trim().length > 0 && (
          <button type="submit" className="btn btn--primary search-form__submit" disabled={loading}>
            {loading ? (
              <>
                <span className="spinner" aria-hidden="true" /> 찾는 중
              </>
            ) : (
              '검색'
            )}
          </button>
        )}
      </form>

      {error && (
        <div className="notice notice--error" role="alert">
          <CircleAlert aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
      {info && !error && (
        <div className="notice notice--info" role="status">
          <Info aria-hidden="true" />
          <span>{info}</span>
        </div>
      )}
      {warn && !error && (
        <div className="notice notice--warn" role="status">
          <TriangleAlert aria-hidden="true" />
          <span>{warn}</span>
        </div>
      )}

      {showHome && (
        <>
          <div className="quick">
            <button
              type="button"
              className="quick__tile"
              aria-haspopup="dialog"
              onClick={() => setScannerOpen(true)}
            >
              <span className="quick__icon" aria-hidden="true">
                <ScanBarcode />
              </span>
              <span className="quick__label">바코드로 찾기</span>
            </button>
            <button
              type="button"
              className="quick__tile"
              aria-haspopup="dialog"
              onClick={() => setTvOpen(true)}
            >
              <span className="quick__icon" aria-hidden="true">
                <Sparkles />
              </span>
              <span className="quick__label">TV에서 들은 성분&nbsp;찾기</span>
            </button>
          </div>

          <h2 className="group-label">내 약 {registered.length > 0 ? `${registered.length}개` : ''}</h2>
          <ul className="group">
            {registered.length === 0 ? (
              <li>
                <div className="row">
                  <div className="row__body">
                    <div className="row__title">아직 등록한 약이 없어요</div>
                    <div className="row__sub row__sub--guide">드시는 약을 검색해서 "내 약에 등록"을 누르면 돼요.</div>
                  </div>
                </div>
              </li>
            ) : (
              <>
                {registered.slice(0, 2).map((m) => (
                  <li key={m.id ?? m.itemSeq}>
                    <div className="row">
                      <div className="row__body">
                        <div className="row__title">{m.itemName}</div>
                        <div className="row__sub">{m.kind === 'drug' ? '의약품' : '영양제'}</div>
                      </div>
                    </div>
                  </li>
                ))}
                <li>
                  <button type="button" className="row" onClick={onShowMeds}>
                    <span className="row__body row__title row__title--link">
                      {registered.length > 2 ? `전체 보기 (${registered.length}개)` : '내 약 관리'}
                    </span>
                    <ChevronRight className="row__chev" aria-hidden="true" />
                  </button>
                </li>
              </>
            )}
          </ul>
          <Disclaimer />
        </>
      )}

      {loading && results === null && (
        <p className="loading-line">
          <span className="spinner" aria-hidden="true" /> 식약처 자료에서 찾고 있어요
        </p>
      )}

      {results !== null && (
        <>
          {searchedTerm && <IngredientCard term={searchedTerm} />}

          {results.length === 0 && !hfPending ? (
            <>
              <h2 className="group-label">검색 결과 0개</h2>
              <div className="notice notice--info">
                <Info aria-hidden="true" />
                <span>"{searchedTerm}" 검색 결과가 없어요. 이름이나 띄어쓰기를 바꿔서 다시 찾아&nbsp;보세요.</span>
              </div>
            </>
          ) : (
            // 시안 E: 탭 대신 위아래 구역. 의약품이 먼저(병용금기 판단이 있는 쪽)
            (['drug', 'healthfood'] as const).map((kind) => {
              const items = results.filter((r) => r.kind === kind)
              const label = kind === 'drug' ? '의약품' : '영양제'
              return (
                <section key={kind} aria-label={`${label} 검색 결과`}>
                  <h2 className="group-label">
                    {label} {kind === 'healthfood' && hfPending ? '' : `${items.length}개`}
                  </h2>
                  {kind === 'healthfood' && hfPending ? (
                    <p className="loading-line" role="status">
                      <span className="spinner" aria-hidden="true" /> 영양제도 찾고 있어요
                    </p>
                  ) : items.length === 0 ? (
                    <p className="group-note group-note--empty">
                      이 이름의 {kind === 'drug' ? '의약품은' : '영양제는'} 찾지 못했어요.
                    </p>
                  ) : (
                    <ul className="group">{items.map(renderResult)}</ul>
                  )}
                </section>
              )
            })
          )}
          {truncated && results.length > 0 && (
            <div className="notice notice--info" role="status">
              <Info aria-hidden="true" />
              <span>결과가 많아 일부만 보여요. 찾는 제품이 없으면 제품 이름을 더 자세히 넣어&nbsp;보세요.</span>
            </div>
          )}
          <Disclaimer />
        </>
      )}

      {scannerOpen && (
        <ScanSheet onClose={() => setScannerOpen(false)} onScan={handleScan} onSearchByName={searchByNameFromScan} />
      )}
      {tvOpen && <TvIngredientSheet onClose={() => setTvOpen(false)} onPick={searchIngredient} />}

      {interactionContext && (
        <ResultSheet
          result={interactionContext.result}
          product={interactionContext.product}
          registered={interactionContext.registered}
          onClose={() => setInteractionContext(null)}
          onRetry={() => handleCheck(interactionContext.product)}
          onCheckAnother={() => {
            setInteractionContext(null)
            clearSearch()
          }}
        />
      )}
    </>
  )
}

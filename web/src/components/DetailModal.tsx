import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, CircleAlert, Clock, ExternalLink, HeartPulse, TriangleAlert } from 'lucide-react'
import type { NedrugItem } from '../lib/types'
import type { RegisteredMedication } from '../lib/db'
import { IngredientCheck } from './IngredientCheck'
import {
  doseLines,
  shopSearchUrls,
  fetchRecalls,
  findRecall,
  type HealthFoodItem,
  type RecallItem,
} from '../lib/healthfood-api'
import {
  parseDoc,
  paragraphToReadable,
  paragraphToNodes,
  docLines,
  docHasTable,
  plainLines,
  leadLines,
  findDontArticle,
  isSubheadLine,
  markDose,
  type ParsedDoc,
  type DocNode,
} from '../lib/xmlDoc'
import { useBackClose } from '../lib/back-close'
import { isTopModal, useModalFocus } from '../lib/modal-focus'
import { shortMedName, splitMedName } from '../lib/med-name'
import { conflictsOf } from '../lib/dur'
import { medKey } from '../lib/dur-match'
import { MedsDurNotice, type MedsCheck } from './MedsDurNotice'

/** 상세의 버튼. 검색 결과에서 열면 아래 고정 버튼(약 궁합 보기·등록), 내 약에서 열면 맨 아래 빼기 버튼 */
export interface DetailActions {
  /** 누르면 상세를 닫고 검색 화면의 같은 동작을 한다 */
  onCheck?: () => void
  /** 이미 등록한 제품이면 없음 */
  onRegister?: () => void
  /** 내 약에서 빼기. 확인 창과 상세 닫기는 부르는 쪽이 한다 */
  onRemove?: () => void
}

/**
 * 내 약에서 연 상세를 식약처에서 다시 불러오는 동안, 또는 불러오지 못했을 때 저장된 내용만 보여 준다 (plan.md 73).
 * error가 있으면 다시 시도할 수 있고, 없으면(자료에서 못 찾음) 다시 시도 버튼을 숨긴다
 */
export interface SavedMedTarget {
  kind: 'saved'
  med: RegisteredMedication
  loading: boolean
  error?: string
  onRetry?: () => void
  actions?: DetailActions
}

/** 내 약에서 연 상세 맨 위 주의 카드: 이 약과 부딪치는 다른 내 약 (내 약끼리 대조 결과) */
interface DetailCaution {
  severity: 'danger' | 'warn'
  otherName: string
  /** 같은 종류(효능군)면 그 이름 */
  group?: string
}

/** myMed: 내 약에서 열었을 때만. 이 약과 부딪치는 다른 내 약을 상세 위에 보여 준다 */
export type DetailTarget =
  | { kind: 'drug'; raw: NedrugItem; actions?: DetailActions; myMed?: RegisteredMedication }
  | { kind: 'healthfood'; raw: HealthFoodItem; actions?: DetailActions; myMed?: RegisteredMedication }
  | SavedMedTarget
  | null

interface Props {
  target: DetailTarget
  onClose: () => void
  /** 내 약끼리 대조의 지금 상태. 열 때의 결과를 복사해 두면, 확인이 끝나기 전에 연 상세에 주의가 끝내 안 나왔다 (plan.md 103) */
  medsCheck?: MedsCheck
}

/** 제품 상세: 화면 전체를 덮는 화면 (위에 뒤로 버튼) */
export function DetailModal({ target, onClose, medsCheck }: Props) {
  useBackClose(target !== null, onClose)
  const sheetRef = useRef<HTMLDivElement>(null)
  useModalFocus(sheetRef, target !== null)
  useEffect(() => {
    if (!target) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isTopModal(sheetRef.current)) onClose()
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [target, onClose])

  if (!target) return null
  const actions = target.actions
  // 아래 고정 버튼은 검색 결과에서 열었을 때만 (빼기 버튼은 실수로 누르지 않게 본문 맨 아래에 둔다)
  const hasBar = !!(actions?.onCheck || actions?.onRegister)
  const myMed = target.kind === 'saved' ? target.med : target.myMed
  const caution = myMed && medsCheck && <MyMedCaution med={myMed} check={medsCheck} />
  const isDrug = target.kind === 'saved' ? target.med.kind === 'drug' : target.kind === 'drug'

  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="detail-title" ref={sheetRef}>
      <div className={hasBar ? 'sheet__body sheet__body--with-actions' : 'sheet__body'}>
        <div className="topbar">
          <button type="button" className="topbar__back" onClick={onClose}>
            <ChevronLeft aria-hidden="true" />
            뒤로
          </button>
          <p className="topbar__title">{isDrug ? '의약품' : '영양제'}</p>
        </div>
        {target.kind === 'drug' ? (
          <DrugDetail item={target.raw} caution={caution} mine={!!actions?.onRemove} />
        ) : target.kind === 'healthfood' ? (
          <HealthFoodDetail item={target.raw} caution={caution} />
        ) : (
          <SavedMedDetail target={target} caution={caution} />
        )}
        {actions?.onRemove && (
          <div className="block-actions">
            <button type="button" className="btn btn--danger-outline" onClick={actions.onRemove}>
              이제 안 먹어요 (내 약에서 빼기)
            </button>
          </div>
        )}
        <p className="fineprint">
          식품의약품안전처 공개 자료로 만든 참고용 정보예요. 진료가 아니며 약사나 의사 상담을
          대신하지&nbsp;않아요.
        </p>
      </div>

      {hasBar && actions && (
        <div className="action-bar">
          <div className="action-bar__inner">
            {actions.onRegister && (
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => {
                  onClose()
                  actions.onRegister?.()
                }}
              >
                내 약에 등록
              </button>
            )}
            {actions.onCheck && (
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  onClose()
                  actions.onCheck?.()
                }}
              >
                약 궁합 보기
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

/* ──────────────── 내 약: 불러오는 중·저장된 내용 ──────────────── */

function SavedMedDetail({ target, caution }: { target: SavedMedTarget; caution?: ReactNode }) {
  const { med, loading, error, onRetry } = target
  return (
    <article>
      {med.kind === 'drug' ? (
        <DrugHead fullName={med.itemName} fallbackIngredient={med.mainIngredient} kindLabel="의약품" />
      ) : (
        <HealthFoodHead name={med.itemName} maker={med.manufacturer} />
      )}
      {caution}

      {loading ? (
        <p className="loading-line" role="status">
          <span className="spinner" aria-hidden="true" /> 식약처에서 자세한 정보를 불러오고 있어요
        </p>
      ) : (
        <>
          <div className="notice notice--warn" role="alert">
            <TriangleAlert aria-hidden="true" />
            <span>
              {error
                ? `${error} 지금은 등록할 때 저장한 내용만 보여 드려요.`
                : '식약처 자료에서 이 제품을 다시 찾지 못했어요. 등록할 때 저장한 내용만 보여 드려요.'}
            </span>
          </div>
          {error && onRetry && (
            <div className="block-actions">
              <button type="button" className="btn btn--secondary" onClick={onRetry}>
                다시 불러오기
              </button>
            </div>
          )}
        </>
      )}

      {med.kind === 'healthfood' && (med.mainIngredient || med.extraIngredient) && (
        <DetailSection heading="원료">
          <p className="detail-text">{[med.mainIngredient, med.extraIngredient].filter(Boolean).join(', ')}</p>
        </DetailSection>
      )}
    </article>
  )
}

/* ──────────────── 의약품 상세 ──────────────── */

/** mine: 내 약 탭에서 연 상세 (빼기 버튼이 있음). 시판 중단 안내가 "등록하기 전에"가 아니게 */
function DrugDetail({ item, caution, mine = false }: { item: NedrugItem; caution?: ReactNode; mine?: boolean }) {
  const [fullOpen, setFullOpen] = useState(false)
  const cancelled = !!item.CANCEL_DATE
  const ee = parseDoc(item.EE_DOC_DATA)
  const ud = parseDoc(item.UD_DOC_DATA)
  const nb = parseDoc(item.NB_DOC_DATA)

  const meta: [string, string][] = []
  if (item.ENTP_NAME) meta.push(['제조사', item.ENTP_NAME])
  if (item.CHART) meta.push(['모양과 색', paragraphToReadable(item.CHART)])
  if (item.STORAGE_METHOD) meta.push(['보관', paragraphToReadable(item.STORAGE_METHOD)])
  if (item.VALID_TERM) meta.push(['유효기간', paragraphToReadable(item.VALID_TERM)])
  if (item.PACK_UNIT) meta.push(['포장', paragraphToReadable(item.PACK_UNIT)])
  if (item.ATC_CODE) meta.push(['ATC 코드', item.ATC_CODE])
  if (item.ITEM_PERMIT_DATE) meta.push(['허가일', formatDate(item.ITEM_PERMIT_DATE)])

  return (
    <article>
      <DrugHead
        fullName={item.ITEM_NAME ?? '(이름 없음)'}
        fallbackIngredient={item.MAIN_ITEM_INGR}
        kindLabel={item.ETC_OTC_CODE ?? '의약품'}
      >
        {cancelled && (
          <p className="detail-head__alert">
            <span className="status status--danger">시판 중단 {formatDate(item.CANCEL_DATE)}</span>
          </p>
        )}
      </DrugHead>

      {cancelled && (
        <div className="notice notice--error" role="alert">
          <CircleAlert aria-hidden="true" />
          <span>
            식약처에서 <b>{formatDate(item.CANCEL_DATE)}</b>에 {item.CANCEL_NAME ?? '취하'}된 약이에요.
            {mine ? ' 계속 드셔도 되는지 약사나 의사와 상담해 주세요.' : ' 등록하기 전에 약사나 의사와 상담해 주세요.'}
          </span>
        </div>
      )}

      {caution}

      <Glance
        rows={[
          { kind: 'use', ...leadLines(docLines(ee)) },
          {
            kind: 'how',
            ...leadLines(docLines(ud)),
            note: docHasTable(ud) ? "나이·몸무게별 용량표는 아래 '식약처 원문 전체 보기'에 있어요." : undefined,
          },
        ]}
        dont={findDontArticle(nb)}
      />

      {(ee || ud || nb) && <FullTextLink onOpen={() => setFullOpen(true)} />}

      {(meta.length > 0 || item.INGR_NAME) && (
        <>
          <h2 className="group-label">더 알아보기</h2>
          <div className="folds">
            <FoldSection heading="제조사, 모양, 보관 방법, 전체 성분">
              {meta.length > 0 && <MetaList items={meta} />}
              {item.INGR_NAME && (
                <>
                  <h3 className="detail-subhead">전체 성분 (첨가제 포함)</h3>
                  <p className="detail-text">{cleanIngrCode(paragraphToReadable(item.INGR_NAME))}</p>
                </>
              )}
            </FoldSection>
          </div>
        </>
      )}

      {fullOpen && (
        <FullTextSheet onClose={() => setFullOpen(false)}>
          <DocBlock heading="어디에 먹나요" doc={ee} />
          <DocBlock heading="어떻게 먹나요" doc={ud} />
          <DocBlock heading="주의할 점" doc={nb} />
        </FullTextSheet>
      )}
    </article>
  )
}

/**
 * 의약품 제목: 이름은 크게, 용량은 그 아래, 성분·구분은 작게 (시안 E). 허가 이름 글자는 그대로 두고 자리만 나눈다.
 * 이름 괄호에 성분이 없으면(예: "낙센에스정500/20밀리그램") 식약처 주성분 칸을 쓴다
 */
function DrugHead({
  fullName,
  fallbackIngredient,
  kindLabel,
  children,
}: {
  fullName: string
  fallbackIngredient?: string
  kindLabel: string
  children?: React.ReactNode
}) {
  const parts = splitMedName(fullName)
  const ingredient = parts.ingredient ?? (fallbackIngredient ? cleanIngrCode(fallbackIngredient) : undefined)
  const sub = [ingredient, kindLabel, ...parts.notes].filter(Boolean).join(' · ')
  return (
    <header className="detail-head">
      <h1 id="detail-title" className="detail-head__title">
        {parts.name}
        {parts.dose && <span className="detail-head__dose">{parts.dose}</span>}
      </h1>
      <p className="detail-head__sub">{sub}</p>
      {children}
    </header>
  )
}

function HealthFoodHead({ name, shape, maker }: { name: string; shape?: string; maker?: string }) {
  const sub = [shape ? `영양제 (${shape})` : '영양제', maker && `제조 ${maker}`].filter(Boolean).join(' · ')
  return (
    <header className="detail-head">
      <h1 id="detail-title" className="detail-head__title">
        {name}
      </h1>
      <p className="detail-head__sub">{sub}</p>
    </header>
  )
}

/** 이 약과 다른 내 약의 대조: 확인 중, 확인하지 못함, 부딪치는 짝. 아직 모르는데 아무 말이 없으면 "괜찮다"로 읽힌다 */
function MyMedCaution({ med, check }: { med: RegisteredMedication; check: MedsCheck }) {
  const { result, status, onRetry } = check
  const key = medKey({ kind: med.kind, id: med.itemSeq })
  const cautions = conflictsOf(result?.conflicts, { kind: med.kind, id: med.itemSeq }).map((c) => ({
    severity: c.severity,
    otherName: c.aKey === key ? c.bName : c.aName,
    group: c.group,
  }))
  return (
    <>
      <CautionCard cautions={cautions} />
      <MedsDurNotice
        page
        status={status}
        result={result && { conflicts: [], unchecked: result.unchecked }}
        onRetry={onRetry}
      />
    </>
  )
}

/**
 * 내 약끼리 부딪치는 짝 (NHS 케어 카드 방식: 색 + 무엇을 하라는 안내). 짝이 없으면 아무것도 안 보인다 —
 * "괜찮다"고 단정하지 않는다
 */
function CautionCard({ cautions }: { cautions: DetailCaution[] }) {
  const danger = cautions.filter((c) => c.severity === 'danger')
  const warn = cautions.filter((c) => c.severity === 'warn')
  return (
    <>
      {danger.length > 0 && (
        <div className="care-card care-card--danger" role="note">
          <p className="care-card__title">
            <CircleAlert aria-hidden="true" />
            함께 드시면 안 되는 내 약이 있어요
          </p>
          <ul className="care-card__list">
            {danger.map((c) => (
              <li key={c.otherName}>
                <b>{shortMedName(c.otherName)}</b>
              </li>
            ))}
          </ul>
          <p className="care-card__next">식약처 병용금기 자료 기준이에요. 드시기 전에 의사나 약사에게 물어보세요.</p>
        </div>
      )}
      {warn.length > 0 && (
        <div className="care-card care-card--warn" role="note">
          <p className="care-card__title">
            <TriangleAlert aria-hidden="true" />
            같은 종류의 내 약이 있어요
          </p>
          <ul className="care-card__list">
            {warn.map((c) => (
              <li key={c.otherName}>
                <b>{shortMedName(c.otherName)}</b>
                {c.group && ` (${c.group})`}
              </li>
            ))}
          </ul>
          <p className="care-card__next">함께 드셔도 되는지 약사에게 물어보세요.</p>
        </div>
      )}
    </>
  )
}

/** 원문 전체는 접지 않고 따로 여는 화면으로 (시안 E: 꼭 볼 내용은 펼쳐 두고, 긴 원문만 분리) */
function FullTextLink({ onOpen }: { onOpen: () => void }) {
  return (
    <div className="group full-link">
      <button type="button" className="row" onClick={onOpen}>
        <span className="row__body row__title row__title--link">식약처 원문 전체 보기</span>
        <ChevronRight className="row__chev" aria-hidden="true" />
      </button>
    </div>
  )
}

/** 식약처 원문 전체: 상세 위에 덮는 화면. 모든 항목을 펼친 채로 보여 준다 */
function FullTextSheet({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  useBackClose(true, onClose)
  const sheetRef = useRef<HTMLDivElement>(null)
  useModalFocus(sheetRef)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isTopModal(sheetRef.current)) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="full-text-title" ref={sheetRef}>
      <div className="sheet__body">
        <div className="topbar">
          <button type="button" className="topbar__back" onClick={onClose}>
            <ChevronLeft aria-hidden="true" />
            뒤로
          </button>
        </div>
        <header className="detail-head">
          <h1 id="full-text-title" className="detail-head__title">
            식약처 원문 전체
          </h1>
          <p className="detail-head__sub">식약처 허가 자료를 고치지 않고 그대로 옮겼어요.</p>
        </header>
        {children}
      </div>
    </div>
  )
}

/* ──────────────── 영양제 상세 ──────────────── */

function HealthFoodDetail({ item, caution }: { item: HealthFoodItem; caution?: ReactNode }) {
  const [fullOpen, setFullOpen] = useState(false)
  const rawmtrl = [item.RAWMTRL_NM, item.ETC_RAWMTRL_NM, item.INDIV_RAWMTRL_NM]
    .filter(Boolean)
    .map((v) => paragraphToReadable(v as string))
    .filter((v) => v.length > 0)
    .join(', ')
  const doses = doseLines(item)
  const shop = item.PRDLST_NM ? shopSearchUrls(item.PRDLST_NM) : null

  const meta: [string, string][] = []
  if (item.POG_DAYCNT) meta.push(['소비기한', item.POG_DAYCNT])
  if (item.PRMS_DT) meta.push(['허가일자', formatDate(item.PRMS_DT)])
  if (item.PRDLST_REPORT_NO) meta.push(['제품 신고 번호', item.PRDLST_REPORT_NO])
  if (item.LCNS_NO) meta.push(['영업 허가 번호', item.LCNS_NO])

  return (
    <article>
      <HealthFoodHead name={item.PRDLST_NM ?? '(이름 없음)'} shape={item.PRDT_SHAP_CD_NM} maker={item.BSSH_NM} />

      <RecallNotice item={item} />
      {caution}

      <Glance
        rows={[
          { kind: 'helps', ...leadLines(plainLines(item.PRIMARY_FNCLTY)) },
          { kind: 'how', ...leadLines(plainLines(item.NTK_MTHD)) },
          { kind: 'caution', ...leadLines(plainLines(item.IFTKN_ATNT_MATR_CN)) },
        ]}
      />

      {doses.length > 0 && (
        <section>
          <h2 className="group-label">함량</h2>
          <ul className="group">
            {doses.map((d, i) => {
              const { main, note } = splitDoseName(d.name)
              return (
                <li key={i} className="dose-row">
                  <span className="dose-row__name">
                    {main}
                    {note && <span className="dose-row__note">{note}</span>}
                  </span>
                  <span className="dose-row__amount num">
                    {formatAmount(d.amount)}
                    {d.per && <span className="dose-row__per">제품 {d.per}당</span>}
                  </span>
                </li>
              )
            })}
          </ul>
          <p className="group-note">식약처에 신고한 양이에요.</p>
        </section>
      )}

      {(item.PRIMARY_FNCLTY || item.NTK_MTHD || item.IFTKN_ATNT_MATR_CN || rawmtrl) && (
        <FullTextLink onOpen={() => setFullOpen(true)} />
      )}

      <h2 className="group-label">TV에서 들은 성분</h2>
      <div className="folds">
        <FoldSection heading="이 성분 들어 있나요?">
          <IngredientCheck item={item} />
        </FoldSection>
      </div>

      {shop && (
        <section>
          <h2 className="group-label">가격 보기</h2>
          <div className="group">
            <a className="row" href={shop.naver} target="_blank" rel="noopener noreferrer">
              <span className="row__body row__title">네이버에서 가격 보기</span>
              <ExternalLink className="row__chev" aria-hidden="true" />
            </a>
            <a className="row" href={shop.coupang} target="_blank" rel="noopener noreferrer">
              <span className="row__body row__title">쿠팡에서 가격 보기</span>
              <ExternalLink className="row__chev" aria-hidden="true" />
            </a>
          </div>
          <p className="group-note">
            제품 이름으로 쇼핑몰 검색 결과를 새 창에서 열어요. 판매 이름이 조금 다를 수&nbsp;있어요.
          </p>
        </section>
      )}

      {(meta.length > 0 || item.STDR_STND) && (
        <>
          <h2 className="group-label">더 알아보기</h2>
          <div className="folds">
            <FoldSection heading="신고 번호와 품질 기준">
              {meta.length > 0 && <MetaList items={meta} />}
              {item.STDR_STND && (
                <>
                  <h3 className="detail-subhead">품질 기준</h3>
                  <p className="detail-text">{paragraphToReadable(item.STDR_STND)}</p>
                </>
              )}
            </FoldSection>
          </div>
        </>
      )}

      {fullOpen && (
        <FullTextSheet onClose={() => setFullOpen(false)}>
          {item.PRIMARY_FNCLTY && (
            <DetailSection heading="어디에 도움이 되나요">
              <Lines lines={plainLines(item.PRIMARY_FNCLTY)} />
            </DetailSection>
          )}
          {item.NTK_MTHD && (
            <DetailSection heading="먹는 방법">
              <Lines lines={plainLines(item.NTK_MTHD)} />
            </DetailSection>
          )}
          {item.IFTKN_ATNT_MATR_CN && (
            <DetailSection heading="주의할 점">
              <Lines lines={plainLines(item.IFTKN_ATNT_MATR_CN)} />
            </DetailSection>
          )}
          {rawmtrl && (
            <DetailSection heading="들어간 재료">
              <p className="detail-text">{rawmtrl}</p>
            </DetailSection>
          )}
        </FullTextSheet>
      )}
    </article>
  )
}

/** 식약처 회수 목록과 대조. 일치할 때만 빨간 표시 (일치 없음은 "안전"이 아니므로 아무것도 안 보인다) */
function RecallNotice({ item }: { item: HealthFoodItem }) {
  const [state, setState] = useState<
    { status: 'loading' } | { status: 'error' } | { status: 'done'; recall?: RecallItem }
  >({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    setState({ status: 'loading' })
    fetchRecalls()
      .then((recalls) => {
        if (!cancelled) setState({ status: 'done', recall: findRecall(item, recalls) })
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'error' })
      })
    return () => {
      cancelled = true
    }
  }, [item])

  if (state.status === 'error') {
    return <p className="group-note recall-failed">회수 이력을 확인하지 못했어요. 잠시 후 다시 열어&nbsp;보세요.</p>
  }
  if (state.status !== 'done' || !state.recall) return null
  return (
    <div className="notice notice--error recall" role="alert">
      <TriangleAlert aria-hidden="true" />
      <span>
        <b className="recall__title">식약처 회수 이력이 있는 제품이에요</b>
        {state.recall.RTRVLPRVNS && <>회수 사유: {state.recall.RTRVLPRVNS}<br /></>}
        드시기 전에 약사와 상담해&nbsp;주세요.
      </span>
    </div>
  )
}

/* ──────────────── 보조 컴포넌트 ──────────────── */

function DetailSection({ heading, children }: { heading: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="group-label">{heading}</h2>
      <div className="group detail-box">{children}</div>
    </section>
  )
}

/** 제목 줄을 누르면 펼쳐지는 원문 묶음. 처음에는 접혀 있다 */
function FoldSection({ heading, children }: { heading: string; children: React.ReactNode }) {
  return (
    <details className="fold">
      <summary className="fold__head">{heading}</summary>
      <div className="fold__body">{children}</div>
    </details>
  )
}

function Lines({ lines }: { lines: string[] }) {
  return (
    <>
      {lines.map((line, i) => (
        <p key={i} className="detail-text">
          {line}
        </p>
      ))}
    </>
  )
}

const DONT_HEAD = 5 // 빨간 상자에 보이는 줄 수. 나머지는 원문 전체 화면에서 (접지 않는다)

/** 한눈에 보기 칸: 묻는 말 제목과 아이콘. 제목은 우리 말이고, 아래 글은 식약처 원문 그대로다 */
const GLANCE_ROW = {
  use: { title: '어디에 먹나요?', Icon: HeartPulse, tone: '' },
  helps: { title: '어디에 도움이 되나요?', Icon: HeartPulse, tone: '' },
  how: { title: '어떻게 먹나요?', Icon: Clock, tone: '' },
  caution: { title: '주의할 점이 있나요?', Icon: CircleAlert, tone: ' glance__icon--caution' },
} as const
type GlanceKind = keyof typeof GLANCE_ROW

/** 원문 한 줄. 소제목 줄은 굵게, 먹는 법은 횟수와 양에 형광펜. 글자는 바꾸지 않는다 */
function GlanceLine({ line, mark }: { line: string; mark: boolean }) {
  if (isSubheadLine(line)) return <p className="glance__sub">{line}</p>
  if (!mark) return <p className="glance__line">{line}</p>
  return (
    <p className="glance__line">
      {markDose(line).map((piece, i) =>
        piece.mark ? (
          <mark key={i} className="glance__mark">
            {piece.text}
          </mark>
        ) : (
          piece.text
        ),
      )}
    </p>
  )
}

/**
 * 한눈에 보기: 식약처 원문 앞부분을 줄 단위로 그대로 옮긴다(지어내지 않는다). 접지 않는다.
 * 순서는 시안 E: 어디에 먹나 → "…하지 말 것"(빨간 상자) → 나머지(먹는 법 등).
 */
function Glance({
  rows,
  dont,
}: {
  rows: { kind: GlanceKind; lines: string[]; more: boolean; note?: string }[]
  dont?: { title: string; items: string[] } | null
}) {
  const shown = rows.filter((r) => r.lines.length > 0 || r.note)
  if (shown.length === 0 && !dont) return null
  const head = dont?.items.slice(0, DONT_HEAD) ?? []
  const restCount = (dont?.items.length ?? 0) - head.length
  const [first, ...others] = shown
  const card = (r: (typeof shown)[number]) => {
    const { title, Icon, tone } = GLANCE_ROW[r.kind]
    return (
      <div key={r.kind} className="group detail-box glance">
        <h3 className="glance__head">
          <span className={`glance__icon${tone}`} aria-hidden="true">
            <Icon />
          </span>
          {title}
        </h3>
        {r.lines.map((line, i) => (
          <GlanceLine key={i} line={line} mark={r.kind === 'how'} />
        ))}
        {r.note && <p className="glance__tip">{r.note}</p>}
      </div>
    )
  }
  return (
    <section className="glance-list">
      <h2 className="group-label">한눈에 보기</h2>
      {first && card(first)}
      {dont && (
        <div className="dont-box">
          <p className="dont-box__title">
            <CircleAlert aria-hidden="true" />
            <span>{dont.title}</span>
          </p>
          {head.length > 0 && (
            <ul className="dont-box__list">
              {head.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          )}
          {restCount > 0 && (
            <p className="dont-box__rest">
              나머지 {restCount}가지는 아래 '식약처 원문 전체 보기'의 주의할 점에&nbsp;있어요.
            </p>
          )}
        </div>
      )}
      {others.map(card)}
      {shown.length > 0 && (
        <p className="group-note">
          식약처 원문{shown.some((r) => r.more) ? '의 앞부분' : ''}을 그대로 옮겼어요.
        </p>
      )}
    </section>
  )
}

function MetaList({ items }: { items: [string, string][] }) {
  return (
    <dl className="meta-list">
      {items.map(([k, v]) => (
        <div key={k} className="meta-list__row">
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  )
}

/** 원문 한 항목. 원문 전체 화면에서 펼친 채로 보인다 */
function DocBlock({ heading, doc }: { heading: string; doc: ParsedDoc | null }) {
  if (!doc) return null
  if (doc.rawFallback) {
    return (
      <DetailSection heading={heading}>
        <DocNodes nodes={paragraphToNodes(doc.rawFallback)} />
      </DetailSection>
    )
  }
  if (doc.sections.length === 0) return null
  const allEmpty = doc.sections.every(
    // 항목 제목만 있는 원문도 있다(와파린 효능: "1. 정맥혈전증의 예방 및 치료" 등 제목뿐)
    (s) => s.articles.length === 0 || s.articles.every((a) => a.paragraphs.length === 0 && !a.title.trim()),
  )
  if (allEmpty) return null

  return (
    <DetailSection heading={heading}>
      {doc.sections.map((section, si) => (
        <div key={si} className="doc-section">
          {section.title && <h3 className="detail-subhead">{section.title}</h3>}
          {section.articles.map((article, ai) => (
            <div key={ai} className="doc-article">
              {article.title && <p className="doc-article__title">{article.title}</p>}
              {article.paragraphs.map((p, pi) => (
                <DocNodes key={pi} nodes={paragraphToNodes(p)} />
              ))}
            </div>
          ))}
        </div>
      ))}
    </DetailSection>
  )
}

function DocNodes({ nodes }: { nodes: DocNode[] }) {
  if (nodes.length === 0) return null
  return (
    <>
      {nodes.map((node, i) =>
        node.type === 'text' ? (
          <p key={i} className="detail-text">
            {node.content}
          </p>
        ) : (
          <DocTable key={i} rows={node.rows} />
        ),
      )}
    </>
  )
}

function DocTable({ rows }: { rows: string[][] }) {
  if (rows.length === 0) return null
  // 첫 행을 머리로 본다 (간단 추정). 한 줄뿐인 표는 머리 없이 본문으로 (머리는 줄바꿈을 안 해 옆으로 잘렸다)
  const [header, ...body] = rows.length > 1 ? rows : [[], ...rows]
  return (
    <div className="doc-table-wrap">
      <table className="doc-table">
        {header.length > 0 && (
          <thead>
            <tr>
              {header.map((cell, ci) => (
                <th key={ci} scope="col">
                  {cell}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {body.map((row, ri) => (
            <tr key={ri}>
              {row.map((cell, ci) => (
                <td key={ci}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** "프로바이오틱스 수(개별인정 제 2023-2호)" → 본 이름 + 괄호 안 설명(둘째 줄) */
function splitDoseName(name: string): { main: string; note?: string } {
  const m = name.match(/^(.+?)\s*[(（]([^()（）]+)[)）]\s*$/)
  return m ? { main: m[1], note: m[2] } : { main: name }
}

/** 큰 수는 억·만 단위로: "5,000,000,000(50억)CFU" → "50억 CFU", "5,000,000,000 CFU" → "50억 CFU" */
function formatAmount(amount: string): string {
  const withKorean = amount.match(/^[\d,.\s]+[(（]([^()（）]*[억만][^()（）]*)[)）]\s*(.*)$/)
  if (withKorean) return `${withKorean[1]} ${withKorean[2]}`.trim()
  const m = amount.match(/^(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?\s*(.*)$/)
  if (!m || m[2]) return amount
  const n = Number(m[1].replace(/,/g, ''))
  const short = (v: number) => String(Math.round(v * 10) / 10)
  if (n >= 1e8) return `${short(n / 1e8)}억 ${m[3]}`.trim()
  if (n >= 1e4) return `${short(n / 1e4)}만 ${m[3]}`.trim()
  return amount
}

function formatDate(yyyymmdd: string | undefined): string {
  if (!yyyymmdd || yyyymmdd.length < 8) return yyyymmdd ?? ''
  return `${yyyymmdd.slice(0, 4)}-${yyyymmdd.slice(4, 6)}-${yyyymmdd.slice(6, 8)}`
}

function cleanIngrCode(text: string): string {
  return text.replace(/\[[A-Z0-9]+\]/g, '').trim()
}

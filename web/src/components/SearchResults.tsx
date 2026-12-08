import { ChevronRight, CircleAlert, Info, TriangleAlert } from 'lucide-react'
import { splitMedName } from '../lib/med-name'
import { cancelledOn, type SearchResultWithRaw } from '../lib/search-results'
import { IngredientCard } from './IngredientCard'
import { Disclaimer } from './Disclaimer'
import type { DetailTarget } from './DetailModal'

interface Props {
  results: SearchResultWithRaw[]
  /** 마지막으로 검색한 말 */
  searchedTerm: string
  /** 의약품 결과는 보였고 영양제를 아직 받는 중 */
  hfPending: boolean
  drugFailed: boolean
  hfFailed: boolean
  /** 종류별 10건까지만 받아 전체보다 적게 왔다 */
  truncated: boolean
  /** 이미 내 약에 있는 품목코드 */
  registeredIds: Set<string>
  /** 이 줄의 작업이 0.3초 넘게 걸리는 중 (스피너) */
  showPending: string | null
  onOpenDetail?: (target: DetailTarget) => void
  onCheck: (item: SearchResultWithRaw) => void
  onRegister: (item: SearchResultWithRaw) => void
}

/** 검색 결과 (plan.md 89, SearchScreen.tsx에서 옮김): 성분 설명 카드, 의약품·영양제 구역, 일부만 보임 안내 */
export function SearchResults({
  results,
  searchedTerm,
  hfPending,
  drugFailed,
  hfFailed,
  truncated,
  registeredIds,
  showPending,
  onOpenDetail,
  onCheck,
  onRegister,
}: Props) {
  /** 검색 결과 한 줄: 이름(크게) / 용량 / 성분, 영양제는 이름 / 제조. 누르면 상세, 아래 버튼 둘 */
  function renderResult(item: SearchResultWithRaw) {
    const isPending = showPending === item.id
    const isRegistered = registeredIds.has(item.id)
    // 상세 아래 버튼: 상세를 닫고 이 줄의 버튼과 같은 동작
    const actions = {
      onCheck: () => onCheck(item),
      onRegister: isRegistered ? undefined : () => onRegister(item),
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
            {cancelledOn(item) && <span className="med-badge med-badge--warn">시판 중단</span>}
            {isRegistered && <span className="med-badge med-badge--mine">이미 내 약</span>}
          </span>
          <ChevronRight className="row__chev" aria-hidden="true" />
        </button>
        <div className="result-item__actions">
          <button
            type="button"
            className="btn btn--primary btn--small"
            onClick={() => onCheck(item)}
            disabled={isPending}
          >
            {isPending ? (
              <>
                <span className="spinner" aria-hidden="true" /> 확인 중
              </>
            ) : (
              '약\u00A0궁합 보기'
            )}
          </button>
          {!isRegistered && (
            <button
              type="button"
              className="btn btn--secondary btn--small"
              onClick={() => onRegister(item)}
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
      {/* 약 궁합 대조는 10초 넘게 걸리기도 한다: 화면 읽기 사용자에게도 기다리는 중임을 알린다 (plan.md 96) */}
      <p className="sr-only" role="status">
        {showPending ? '약 궁합을 확인하고 있어요' : ''}
      </p>
      {searchedTerm && <IngredientCard term={searchedTerm} />}

      {results.length === 0 && !hfPending && drugFailed ? null : results.length === 0 &&
        !hfPending &&
        !hfFailed ? (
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
              <h2 className="group-label" tabIndex={-1} data-results-head={kind}>
                {label}{' '}
                {(kind === 'healthfood' && hfPending) || (kind === 'drug' ? drugFailed : hfFailed)
                  ? ''
                  : `${items.length}개`}
              </h2>
              {kind === 'healthfood' && hfPending ? (
                <p className="loading-line" role="status">
                  <span className="spinner" aria-hidden="true" /> 영양제도 찾고 있어요
                </p>
              ) : (kind === 'drug' ? drugFailed : hfFailed) ? (
                <p className="group-note group-note--empty">
                  {label} 정보를 불러오지 못했어요. 위 안내를 보고 다시 찾아&nbsp;주세요.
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
  )
}

interface NoticeProps {
  error: string | null
  info: string | null
  warn: string | null
  drugFailed: boolean
  hfFailed: boolean
  searchedTerm: string
  loading: boolean
  /** 마지막 검색어로 다시 찾기 */
  onRetry: () => void
}

/** 검색 위 안내 띠: 의약품 실패는 오류, 영양제만 실패는 경고. 요청이 실패했으면 "다시 찾기" (plan.md 79) */
export function SearchNotices({ error, info, warn, drugFailed, hfFailed, searchedTerm, loading, onRetry }: NoticeProps) {
  return (
    <>
      {error && (
        <div className="notice notice--error" role="alert">
          <CircleAlert aria-hidden="true" />
          <span>
            {error}
            {drugFailed && searchedTerm && (
              <button
                type="button"
                className="btn btn--secondary btn--small notice__retry"
                onClick={onRetry}
                disabled={loading}
              >
                다시 찾기
              </button>
            )}
          </span>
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
          <span>
            {warn}
            {hfFailed && searchedTerm && (
              <button
                type="button"
                className="btn btn--secondary btn--small notice__retry"
                onClick={onRetry}
                disabled={loading}
              >
                다시 찾기
              </button>
            )}
          </span>
        </div>
      )}
    </>
  )
}

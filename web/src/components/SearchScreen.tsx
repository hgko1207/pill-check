import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, CircleAlert, ScanBarcode, Search, Sparkles, X } from 'lucide-react'
import { searchDrugByBarcode } from '../lib/nedrug-api'
import { adaptDrug, type DrugWithRaw, type SearchResultWithRaw } from '../lib/search-results'
import { useSearch } from '../lib/use-search'
import { addMedication, listMedications } from '../lib/db'
import { extraIngredientOf } from '../lib/show-meds'
import { checkInteraction, type AmongResult } from '../lib/dur'
import { isSameProduct } from '../lib/med-rules'
import { friendlyError } from '../lib/errors'
import { useDialog } from '../lib/dialog'
import type { InteractionResult, UnifiedSearchResult } from '../lib/types'
import type { RegisteredMedication } from '../lib/db'
import type { ScanOutcome } from './ScanSheet'
import { TvIngredientSheet } from './TvIngredientSheet'
import { ResultSheet } from './ResultSheet'
import { Disclaimer } from './Disclaimer'
import { ErrorBoundary } from './ErrorBoundary'
import { HomeMedsCard } from './HomeMedsCard'
import { SearchNotices, SearchResults } from './SearchResults'
import { useConflictWarning } from './ConflictWarning'
import type { DetailTarget } from './DetailModal'

// 바코드 화면은 버튼을 누를 때 받는다: 바코드 라이브러리(약 375kB)가 첫 화면을 늦췄다 (plan.md 84, Lighthouse LCP 4.4초)
const loadScanSheet = () => import('./ScanSheet')
// lazy는 한 번 실패하면 그 실패를 계속 돌려주므로, 다시 시도할 때는 새로 만든다 (plan.md 93)
const makeScanSheet = () => lazy(() => loadScanSheet().then((m) => ({ default: m.ScanSheet })))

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
  /** 내 약 탭이 계산한 내 약끼리 대조 결과 (없으면 아직 모름 → 요약은 개수만) */
  among?: AmongResult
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

export function SearchScreen({ onMedicationsChanged, refreshSignal, onOpenDetail, onShowMeds, rootSignal, active = true, among }: Props) {
  const {
    query,
    setQuery,
    searchedTerm,
    loading,
    hfPending,
    results,
    truncated,
    error,
    setError,
    drugFailed,
    hfFailed,
    warn,
    search: handleSearch,
    showScanResults,
    clear,
  } = useSearch()
  const [scannerOpen, setScannerOpen] = useState(false)
  // 바코드로 찾으면 바코드 화면과 그 화면을 연 버튼이 함께 사라진다: 초점을 결과 제목으로 (plan.md 96)
  const [scanFocus, setScanFocus] = useState(0)
  useEffect(() => {
    if (scanFocus) document.querySelector<HTMLElement>('[data-results-head="drug"]')?.focus()
  }, [scanFocus])
  const [ScanSheet, setScanSheet] = useState(makeScanSheet)
  const [tvOpen, setTvOpen] = useState(false)
  const [interactionContext, setInteractionContext] = useState<{
    result: InteractionResult
    product: UnifiedSearchResult
    registered: RegisteredMedication[]
  } | null>(null)
  const [actionPending, setActionPending] = useState<string | null>(null)
  // 금방 끝나는 작업(저장된 DUR 결과 등)에서 스피너가 번쩍이지 않게, 0.3초가 넘을 때만 보여 준다
  const showPending = useDelayed(actionPending, 300)
  // 아직 못 읽었으면 undefined. 빈 목록과 섞으면 "등록한 약이 없어요"로 잘못 말한다 (plan.md 103)
  const [registered, setRegistered] = useState<RegisteredMedication[]>()
  const [medsFailed, setMedsFailed] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const { toast } = useDialog()
  const warnConflictsWith = useConflictWarning(onShowMeds)

  useEffect(() => {
    let cancelled = false
    listMedications()
      .then((list) => {
        if (cancelled) return
        setRegistered(list)
        setMedsFailed(false)
      })
      .catch(() => {
        if (!cancelled) setMedsFailed(true)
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

  // 이미 내 약에 있는 제품인가: 등록·약 궁합과 같은 규칙 (plan.md 99)
  const isRegistered = (item: UnifiedSearchResult) =>
    !!registered?.some((m) => isSameProduct({ kind: m.kind, id: m.itemSeq, name: m.itemName }, item))

  // 상자 바코드는 의약품만 찾을 수 있다. 영양제 바코드는 식품안전나라 바코드 서비스 활용신청 승인 뒤에 연결한다.
  // 못 찾았거나 실패하면 바코드 화면이 그 자리에서 안내하고, 찾았을 때만 화면을 닫고 결과를 보여 준다
  const handleScan = useCallback(async (text: string): Promise<ScanOutcome> => {
    const code = text.trim()
    if (!/^\d{8,14}$/.test(code)) return { kind: 'invalid' }
    try {
      const drugs = (await searchDrugByBarcode(code)).map(adaptDrug).filter((d): d is DrugWithRaw => d !== null)
      if (drugs.length === 0) return { kind: 'not-found' }
      setScannerOpen(false)
      showScanResults(drugs)
      setScanFocus((n) => n + 1)
      return { kind: 'found' }
    } catch (e) {
      return { kind: 'error', message: friendlyError(e) }
    }
  }, [showScanResults])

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
    clear()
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
        extraIngredient: item.kind === 'healthfood' ? extraIngredientOf(item.raw) : undefined,
      })
      const list = await listMedications()
      setRegistered(list)
      setMedsFailed(false)
      toast(`${item.name} 내\u00A0약에 등록했어요.`, 'success')
      onMedicationsChanged?.()
      void warnConflictsWith(item, list)
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setActionPending(null)
    }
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

  // 첫 화면이 다 뜬 뒤(load + 2초, 그 뒤 한가할 때) 바코드 화면을 미리 받아 둔다: 처음 누를 때 기다림을 줄인다.
  // 한가할 때만 기다리면 첫 화면 전에 돌아 101kB가 첫 화면 경로에 끼었다 (plan.md 90, Lighthouse 휴대폰)
  useEffect(() => {
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number }
    const prefetch = () => void loadScanSheet().catch(() => {})
    let timer = 0
    const schedule = () => {
      timer = window.setTimeout(() => (w.requestIdleCallback ? w.requestIdleCallback(prefetch) : prefetch()), 2000)
    }
    if (document.readyState === 'complete') schedule()
    else window.addEventListener('load', schedule, { once: true })
    return () => {
      window.removeEventListener('load', schedule)
      window.clearTimeout(timer)
    }
  }, [])

  return (
    <>
      <form
        className="search-form"
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          void handleSearch()
        }}
      >
        {/* 시안 E: 라벨을 칸 밖에 보이게 (안내 글자가 칸 안에만 있으면 쓰기 시작하면 사라진다) */}
        <label className="field-label" htmlFor="search-input">
          약 이름으로 찾기
        </label>
        <label className="field">
          <Search aria-hidden="true" />
          <input
            id="search-input"
            ref={inputRef}
            className="field__input"
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="예: 타이레놀, 오메가3"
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

      <SearchNotices
        error={error}
        warn={warn}
        drugFailed={drugFailed}
        hfFailed={hfFailed}
        searchedTerm={searchedTerm}
        loading={loading}
        onRetry={() => void handleSearch(searchedTerm)}
      />

      {showHome && (
        <>
          <div className="block-actions">
            <button
              type="button"
              className="btn btn--secondary btn--outline"
              aria-haspopup="dialog"
              onClick={() => setScannerOpen(true)}
            >
              <ScanBarcode aria-hidden="true" />
              상자 바코드 찍기
            </button>
          </div>

          <HomeMedsCard
            registered={registered}
            failed={medsFailed}
            among={among}
            onShowMeds={onShowMeds}
            onReload={onMedicationsChanged}
          />

          <div className="group home-tv">
            <button type="button" className="row" aria-haspopup="dialog" onClick={() => setTvOpen(true)}>
              <Sparkles className="home-tv__icon" aria-hidden="true" />
              <span className="row__body row__title">TV에서 들은 성분 확인</span>
              <ChevronRight className="row__chev" aria-hidden="true" />
            </button>
          </div>
          <Disclaimer />
        </>
      )}

      {loading && results === null && (
        <p className="loading-line">
          <span className="spinner" aria-hidden="true" /> 식약처 자료에서 찾고 있어요
        </p>
      )}

      {results !== null && (
        <SearchResults
          results={results}
          searchedTerm={searchedTerm}
          hfPending={hfPending}
          drugFailed={drugFailed}
          hfFailed={hfFailed}
          truncated={truncated}
          isRegistered={isRegistered}
          showPending={showPending}
          onOpenDetail={onOpenDetail}
          onCheck={(item) => void handleCheck(item)}
          onRegister={(item) => void handleRegister(item)}
        />
      )}

      {scannerOpen && (
        // 바코드 화면 조각을 못 받으면(첫 열기에 연결 끊김) 앱 전체 대신 이 자리만 안내한다. 검색어와 결과는 남는다
        <ErrorBoundary
          fallback={(reset) => (
            <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="scan-load-title">
              <div className="sheet__body">
                <div className="topbar">
                  <button type="button" className="topbar__back" onClick={() => setScannerOpen(false)}>
                    <ChevronLeft aria-hidden="true" />
                    뒤로
                  </button>
                </div>
                <header className="detail-head">
                  <h1 id="scan-load-title" className="detail-head__title">
                    바코드 화면을 열지 못했어요
                  </h1>
                </header>
                <div className="notice notice--error" role="alert">
                  <CircleAlert aria-hidden="true" />
                  <span>인터넷 연결을 확인한 뒤 다시 시도해 주세요. 약 이름으로 찾을 수도&nbsp;있어요.</span>
                </div>
                <div className="scan-sheet__actions">
                  <button
                    type="button"
                    className="btn btn--primary"
                    onClick={() => {
                      setScanSheet(makeScanSheet)
                      reset()
                    }}
                  >
                    다시 시도
                  </button>
                  <button type="button" className="btn btn--plain" onClick={searchByNameFromScan}>
                    약 이름으로 찾기
                  </button>
                </div>
              </div>
            </div>
          )}
        >
          <Suspense
            fallback={
              <div className="sheet" role="dialog" aria-modal="true" aria-label="바코드로 찾기">
                <div className="sheet__body">
                  <p className="loading-line" role="status">
                    <span className="spinner" aria-hidden="true" /> 카메라를 준비하고 있어요
                  </p>
                </div>
              </div>
            }
          >
            <ScanSheet onClose={() => setScannerOpen(false)} onScan={handleScan} onSearchByName={searchByNameFromScan} />
          </Suspense>
        </ErrorBoundary>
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

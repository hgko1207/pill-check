import { useCallback, useRef, useState } from 'react'
import { searchDrug } from './nedrug-api'
import { searchHealthFood } from './healthfood-api'
import { adaptDrug, healthFoodResults, type DrugWithRaw, type HealthFoodWithRaw, type SearchResultWithRaw } from './search-results'
import { friendlyError } from './errors'

/**
 * 확인 탭의 이름 검색 상태 (plan.md 89, SearchScreen.tsx에서 옮김). 의약품을 먼저 보이고 영양제는 따로 받으며,
 * 늦게 온 이전 검색의 응답은 버린다. 바코드로 찾은 결과도 같은 자리에 보인다(`showScanResults`).
 */
export function useSearch() {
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
  // 마지막 검색에서 의약품·영양제 요청이 실패했나. 실패를 "결과 없음"으로 말하지 않으려고 따로 든다 (plan.md 79)
  const [drugFailed, setDrugFailed] = useState(false)
  const [hfFailed, setHfFailed] = useState(false)
  const [warn, setWarn] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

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
      setDrugFailed(false)
      setHfFailed(false)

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
      setDrugFailed(drugError !== null)
      setHfFailed(hf.error !== null)
      setHfPending(false)
      setLoading(false)
    },
    [query],
  )

  /** 바코드로 찾은 의약품을 검색 결과처럼 보인다. 검색칸에는 첫 제품 이름 */
  const showScanResults = useCallback((drugs: DrugWithRaw[]) => {
    // 받는 중인 이름 검색의 늦은 응답이 바코드 결과를 덮지 않게 한다
    searchSeq.current++
    setHfPending(false)
    setLoading(false)
    setError(null)
    setWarn(null)
    setInfo(null)
    setDrugFailed(false)
    setHfFailed(false)
    setQuery(drugs[0].name)
    setSearchedTerm(drugs[0].name)
    setResults(drugs)
    setTruncated(false)
  }, [])

  /** 검색어와 결과, 안내를 모두 지운다 (홈으로) */
  function clear() {
    setQuery('')
    setResults(null)
    setTruncated(false)
    setSearchedTerm('')
    setError(null)
    setWarn(null)
    setInfo(null)
    setDrugFailed(false)
    setHfFailed(false)
  }

  return {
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
    info,
    search: handleSearch,
    showScanResults,
    clear,
  }
}

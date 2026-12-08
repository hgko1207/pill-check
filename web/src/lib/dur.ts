import type { InteractionResult, UnifiedSearchResult } from './types'
import { db, type RegisteredMedication } from './db'
import { fetchWithTimeout } from './fetch-timeout'
import { parseDurPage, type DurRow, type DurSide, type EfcyRow } from './dur-match'
import { judgeBeforeFetch, judgeWithMeds, pairsAmong, querySeqsFor, type AmongResult } from './dur-judge'

// dev는 Vite 프록시, 배포본은 Cloudflare Pages Function(functions/api/nedrug)이 같은 경로를 받아 키를 붙인다
const DUR_BASE = '/api/nedrug/1471000/DURPrdlstInfoService03'

const DUR_PAGE_SIZE = 500 // 한 약의 행이 200을 넘는다(노비르정 427). 1000은 빈 응답 (2026-11-12 확인)
const DUR_CACHE_TTL_MS = 24 * 60 * 60 * 1000 // 24h — DUR 데이터는 자주 안 바뀜

/**
 * 받는 DUR 자료 종류 (같은 서비스 DURPrdlstInfoService03, 품목코드로 거른다)
 * - taboo: 병용금기. 한 행이 "제품 A × 제품 B" 짝
 * - efcy: 효능군중복. 약 하나에 효능군·계열이 붙는다 (plan.md 64)
 * - odsn: 노인주의. 약 하나에 65세 이상 주의 내용이 붙는다 (약 궁합 결과, plan.md 65)
 */
type DurSet = 'taboo' | 'efcy' | 'odsn'
const OPERATION: Record<DurSet, string> = {
  taboo: 'getUsjntTabooInfoList03',
  efcy: 'getEfcyDplctInfoList03',
  odsn: 'getOdsnAtentInfoList03', // 노인주의: 약 하나의 속성 (plan.md 65)
}

/** 노인주의 행 (2026-11-21 실제 응답 확인: 문구 PROHBT_CONTENT는 표본 1,244행 중 58행만 있음) */
interface OdsnRow {
  ITEM_SEQ?: string
  INGR_NAME?: string
  PROHBT_CONTENT?: string | null
}

/** in-memory cache: 캐시 키 → 행 */
const memCache = new Map<string, { data: unknown[]; loadedAt: number }>()
/** 받는 중인 자료: 캐시 키 → 진행 중 요청 */
const inflight = new Map<string, Promise<unknown[]>>()

/** 병용금기 v2: 모든 쪽을 받고 매칭 칸만 남긴 형식. 예전 'itemSeq:' 캐시는 1쪽만 받아 잘려 있어 쓰지 않는다 */
function cacheKey(set: DurSet, itemSeq: string): string {
  return set === 'taboo' ? `itemSeq-v2:${itemSeq}` : `${set}-v1:${itemSeq}`
}

async function loadFromIDB(key: string): Promise<unknown[] | null> {
  try {
    const row = await db.durCache.get(key)
    if (!row) return null
    if (Date.now() - row.fetchedAt > DUR_CACHE_TTL_MS) return null
    return row.data as unknown[]
  } catch {
    return null
  }
}

async function saveToIDB(key: string, data: unknown[]): Promise<void> {
  try {
    await db.durCache.put({ id: key, data, fetchedAt: Date.now() })
  } catch {
    /* IDB 실패는 치명적 아님 */
  }
}

/** 매칭과 화면에 쓰는 칸만 남긴다 (캐시 크기 줄이기) */
function pick(r: DurRow): DurRow {
  return {
    DUR_SEQ: r.DUR_SEQ,
    TYPE_NAME: r.TYPE_NAME,
    ITEM_SEQ: r.ITEM_SEQ,
    INGR_KOR_NAME: r.INGR_KOR_NAME,
    MIXTURE_ITEM_SEQ: r.MIXTURE_ITEM_SEQ,
    MIXTURE_INGR_KOR_NAME: r.MIXTURE_INGR_KOR_NAME,
    MIXTURE_MAIN_INGR: r.MIXTURE_MAIN_INGR,
    PROHBT_CONTENT: r.PROHBT_CONTENT,
  }
}

function pickEfcy(r: EfcyRow): EfcyRow {
  return {
    ITEM_SEQ: r.ITEM_SEQ,
    EFFECT_NAME: r.EFFECT_NAME,
    SERS_NAME: r.SERS_NAME,
    INGR_NAME: r.INGR_NAME,
    PROHBT_CONTENT: r.PROHBT_CONTENT,
  }
}

function pickOdsn(r: OdsnRow): OdsnRow {
  return { ITEM_SEQ: r.ITEM_SEQ, INGR_NAME: r.INGR_NAME, PROHBT_CONTENT: r.PROHBT_CONTENT }
}

function pickRow(set: DurSet, r: unknown): unknown {
  if (set === 'taboo') return pick(r as DurRow)
  return set === 'efcy' ? pickEfcy(r as EfcyRow) : pickOdsn(r as OdsnRow)
}

/**
 * 식약처 DUR에 한꺼번에 보내는 요청 수 (plan.md 70). 내 약 20개면 금기·효능군 40건인데, 운영 중계로 동시 40건은
 * 7~10건이 시간 초과(504), 6건씩은 0건이고 전체 시간은 1초쯤만 늘었다 (2026-12-04 22시 측정 3회)
 */
const DUR_MAX_CONCURRENT = 6
let durActive = 0
const durQueue: (() => void)[] = []

/** 자리가 날 때까지 기다렸다 부른다. 끝나면 자리를 기다리던 요청에 바로 넘겨 6건을 넘지 않는다 */
async function withDurSlot<T>(fn: () => Promise<T>): Promise<T> {
  if (durActive < DUR_MAX_CONCURRENT) durActive++
  else await new Promise<void>((resolve) => durQueue.push(resolve))
  try {
    return await fn()
  } finally {
    const next = durQueue.shift()
    if (next) next()
    else durActive--
  }
}

async function fetchDurPage(set: DurSet, itemSeq: string, pageNo: number): Promise<{ items: unknown[]; total: number }> {
  const url =
    `${DUR_BASE}/${OPERATION[set]}` +
    `?type=json` +
    `&itemSeq=${encodeURIComponent(itemSeq)}` +
    `&numOfRows=${DUR_PAGE_SIZE}` +
    `&pageNo=${pageNo}`

  // 시간 제한은 자리를 얻은 뒤부터 센다: 차례를 기다리다 시간 초과가 되지 않게
  const json = await withDurSlot(async () => {
    // 시간 초과도 그대로 실패로 둔다: checkInteraction이 그 품목을 "확인 못 함"으로 보여 준다
    const res = await fetchWithTimeout(url)
    if (!res.ok) throw new Error(`DUR API 응답 오류 (${res.status})`)
    return res.json()
  })
  // 결과 코드가 정상이 아니면 던진다: 실패한 품목은 캐시에 남지 않고 "확인 못 함"이 된다 (plan.md 60)
  return parseDurPage<unknown>(json)
}

/** 모든 쪽을 받는다: 첫 쪽의 totalCount로 나머지 쪽을 병렬로 */
async function fetchDurFromApi(set: DurSet, itemSeq: string): Promise<unknown[]> {
  const first = await fetchDurPage(set, itemSeq, 1)
  const rest: Promise<{ items: unknown[] }>[] = []
  for (let n = 2; (n - 1) * DUR_PAGE_SIZE < first.total; n++) rest.push(fetchDurPage(set, itemSeq, n))
  const pages = await Promise.all(rest)
  return [first, ...pages].flatMap((p) => p.items).map((r) => pickRow(set, r))
}

/**
 * 특정 약의 DUR 자료 가져오기 (memory → IDB → API)
 * - 빈 결과도 24h 캐싱 (재호출 절감). 실패는 캐싱하지 않는다
 */
async function fetchDurSet(set: DurSet, itemSeq: string): Promise<unknown[]> {
  if (!itemSeq) return []
  const key = cacheKey(set, itemSeq)

  // 1단계: in-memory
  const mem = memCache.get(key)
  if (mem && Date.now() - mem.loadedAt < DUR_CACHE_TTL_MS) {
    return mem.data
  }

  // 같은 자료를 이미 받는 중이면 그 결과를 같이 기다린다 (가족 탭에서 여러 분이 같은 약을 드실 때, plan.md 56)
  const running = inflight.get(key)
  if (running) return running
  const task = (async () => {
    // 2단계: IndexedDB
    const fromIDB = await loadFromIDB(key)
    if (fromIDB) {
      memCache.set(key, { data: fromIDB, loadedAt: Date.now() })
      return fromIDB
    }

    // 3단계: API
    const fresh = await fetchDurFromApi(set, itemSeq)
    memCache.set(key, { data: fresh, loadedAt: Date.now() })
    void saveToIDB(key, fresh)
    return fresh
  })()
  inflight.set(key, task)
  try {
    return await task
  } finally {
    inflight.delete(key)
  }
}

function fetchDurForItemSeq(itemSeq: string): Promise<DurRow[]> {
  return fetchDurSet('taboo', itemSeq) as Promise<DurRow[]>
}

function fetchEfcyForItemSeq(itemSeq: string): Promise<EfcyRow[]> {
  return fetchDurSet('efcy', itemSeq) as Promise<EfcyRow[]>
}

/** 확인한 의약품의 노인주의 정보. 대상이 아니거나(0행) 자료를 못 받으면 undefined */
async function elderlyInfo(product: UnifiedSearchResult): Promise<InteractionResult['elderly']> {
  if (product.kind !== 'drug' || !product.id) return undefined
  let rows: OdsnRow[]
  try {
    rows = (await fetchDurSet('odsn', product.id)) as OdsnRow[]
  } catch {
    return undefined
  }
  if (rows.length === 0) return undefined
  const uniq = (xs: (string | null | undefined)[]) => [...new Set(xs.map((x) => (x ?? '').trim()).filter(Boolean))]
  return { ingredients: uniq(rows.map((r) => r.INGR_NAME)), contents: uniq(rows.map((r) => r.PROHBT_CONTENT)) }
}

/**
 * 품목코드들의 병용금기와 효능군 자료를 함께 받는다.
 * - receivedTaboo: 병용금기를 받은 품목 (의약품과 영양제 비교에 필요한 것은 이것뿐)
 * - receivedBoth: 둘 다 받은 품목 (의약품끼리 비교에 필요). withEfcy가 아니면 receivedTaboo와 같다
 */
async function fetchDurAll(seqs: string[], withEfcy: boolean) {
  const [taboo, efcy] = await Promise.all([
    Promise.allSettled(seqs.map((seq) => fetchDurForItemSeq(seq))),
    withEfcy ? Promise.allSettled(seqs.map((seq) => fetchEfcyForItemSeq(seq))) : Promise.resolve([]),
  ])
  const receivedTaboo = new Set(seqs.filter((_, i) => taboo[i].status === 'fulfilled'))
  const receivedBoth = withEfcy
    ? new Set(seqs.filter((_, i) => taboo[i].status === 'fulfilled' && efcy[i]?.status === 'fulfilled'))
    : receivedTaboo
  const rows = new Map<string, DurRow>()
  for (const r of taboo) {
    if (r.status === 'fulfilled') for (const row of r.value) rows.set(durDedupKey(row), row)
  }
  const efcyRows: EfcyRow[] = []
  for (const r of efcy) if (r.status === 'fulfilled') efcyRows.push(...r.value)
  return { receivedTaboo, receivedBoth, rows: [...rows.values()], efcyRows }
}

/** DUR row 중복 제거용 키 */
function durDedupKey(d: DurRow): string {
  return d.DUR_SEQ ?? `${d.ITEM_SEQ ?? ''}|${d.MIXTURE_ITEM_SEQ ?? ''}|${d.TYPE_NAME ?? ''}`
}

/**
 * 확인 제품과 내 약의 DUR 병용금기 충돌과 효능군중복을 찾는다.
 * - 등록된 의약품 + 확인 제품(의약품이면) 각각의 itemSeq로 DUR 행을 모두 받는다.
 * - 확인 제품이 의약품이면 효능군 자료도 받는다: 같은 효능군·계열인 내 의약품은 노랑 (plan.md 64).
 * - itemSeq별 IDB 캐시 24h — 두 번째부터 즉시.
 * - 매칭은 dur-match.ts: 행의 상대 칸(MIXTURE_*)으로 맞추고, 확인 제품과 같은 내 약은 빼고 비교한다.
 *
 * 한계:
 * - 영양제는 DUR 품목코드가 없어 그쪽 조회는 건너뛴다. 등록된 약의 행에서 상대 성분 이름이
 *   영양제 원료 글에 있는지만 본다.
 * - 병용주의(노랑) 자료는 이 서비스에 없다. 노랑은 효능군중복과 영양제 같은 성분 겹침에서 나온다.
 * - 매칭 미발견 → 회색, 초록으로 단정 안 함.
 */
export async function checkInteraction(
  product: UnifiedSearchResult,
  registered: RegisteredMedication[],
): Promise<InteractionResult> {
  // 노인주의는 약 하나의 속성이라 내 약이 없어도 함께 싣는다 (plan.md 65)
  const [result, elderly] = await Promise.all([compareWithMeds(product, registered), elderlyInfo(product)])
  return elderly ? { ...result, elderly } : result
}

async function compareWithMeds(
  product: UnifiedSearchResult,
  registered: RegisteredMedication[],
): Promise<InteractionResult> {
  const early = judgeBeforeFetch(product, registered)
  if (early) return early
  // 병렬로 DUR row fetch (캐시 히트 시 즉시). 효능군은 의약품끼리만 비교하므로 확인 제품이 의약품일 때만
  const got = await fetchDurAll(querySeqsFor(product, registered), product.kind === 'drug')
  // 판정은 dur-judge.ts (자기 자신은 dur-match.ts에서 뺀다). 병용금기(빨강) 다음에 효능군중복(노랑)
  return judgeWithMeds(product, registered, got)
}

export type { AmongResult, PairConflict } from './dur-judge'
export { conflictsOf } from './dur-judge'

/**
 * 한 사람의 약 목록 안에서 서로 부딪치는 짝을 찾는다 (가족 탭 plan.md 56, 내 약 탭 plan.md 61).
 * `checkInteraction`과 같은 자료(품목코드별 24시간 캐시)와 같은 매칭(`findDurConflicts`, `findEfficacyDuplicates`)을 쓴다.
 * 같은 짝이 병용금기이면서 효능군중복이면 둘 다 넣는다(화면이 빨강과 노랑을 따로 보여 준다).
 * 짝마다 한 번씩만 대조한다 — `findDurConflicts`는 행의 A·B 양쪽 방향을 모두 본다.
 * 영양제끼리는 병용금기 자료가 없어 대조하지 않는다(괜찮다는 뜻이 아님).
 */
export async function findConflictsAmong(
  meds: { kind: RegisteredMedication['kind']; itemSeq: string; itemName: string; mainIngredient?: string }[],
): Promise<AmongResult> {
  const sides: DurSide[] = meds.map((m) => ({ kind: m.kind, id: m.itemSeq, name: m.itemName, ingredient: m.mainIngredient }))
  if (sides.length < 2) return { conflicts: [], unchecked: 0 }

  const seqs = [...new Set(sides.filter((s) => s.kind === 'drug' && s.id).map((s) => s.id))]
  if (seqs.length === 0) return { conflicts: [], unchecked: 0 }
  // 효능군은 의약품이 둘 이상일 때만 의미가 있다
  const got = await fetchDurAll(seqs, seqs.length >= 2)
  return pairsAmong(sides, got)
}

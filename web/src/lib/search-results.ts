import type { NedrugItem, UnifiedSearchResult } from './types'
import type { HealthFoodItem } from './healthfood-api'
// 확장자를 붙여 둔다: scripts/gate-search/check-search-results.mjs가 Node로 이 파일을 바로 읽는다
import { normName } from './med-rules.ts'

/**
 * 검색 응답을 화면 결과로 바꾸는 순수 함수 (plan.md 89, SearchScreen.tsx에서 옮김).
 * fetch 없이 두어 Node 검사가 영양제 묶기·옛 이름 뒤로 보내기를 확인한다.
 */

export interface DrugWithRaw extends UnifiedSearchResult {
  kind: 'drug'
  raw: NedrugItem
}

export interface HealthFoodWithRaw extends UnifiedSearchResult {
  kind: 'healthfood'
  raw: HealthFoodItem
  /** 같은 제품명으로 묶인 신고 건수 (제조 공장만 다름) */
  sameNameCount: number
}

export type SearchResultWithRaw = DrugWithRaw | HealthFoodWithRaw

/**
 * 시판 중단(취하) 날짜 "YYYYMMDD". 의약품만, 아니면 undefined (plan.md 95).
 * 취하 품목은 식약처 병용금기 자료에 행이 거의 없어(유한심바스타틴정20 0건) 목록에서부터 알린다
 */
export function cancelledOn(item: SearchResultWithRaw): string | undefined {
  return (item.kind === 'drug' && item.raw.CANCEL_DATE) || undefined
}

export function adaptDrug(item: NedrugItem): DrugWithRaw | null {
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

export function adaptHealthFood(item: HealthFoodItem, sameNameCount: number): HealthFoodWithRaw | null {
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

export function healthFoodResults(items: HealthFoodItem[]): HealthFoodWithRaw[] {
  // 이름이 "(구)"로 시작하는 옛 신고는 뒤로 (빼지는 않는다). sort는 안정 정렬이라 나머지 순서는 그대로
  const groups = groupSameName(items).sort((a, b) => Number(isOldName(a.item)) - Number(isOldName(b.item)))
  const out: HealthFoodWithRaw[] = []
  for (const { item, count } of groups) {
    const adapted = adaptHealthFood(item, count)
    if (adapted) out.push(adapted)
  }
  return out
}

/**
 * 같은 제품명(띄어쓰기·"(주)"만 다름)을 하나로 묶는다. 제조 공장만 다른 신고가 여러 건이기 때문.
 * 대표는 최종 수정일이 가장 최근인 것, 순서는 처음 나온 순서.
 */
export function groupSameName(items: HealthFoodItem[]): { item: HealthFoodItem; count: number }[] {
  const groups = new Map<string, { item: HealthFoodItem; count: number }>()
  for (const item of items) {
    const key = normName(item.PRDLST_NM)
    const g = groups.get(key)
    if (!g) {
      groups.set(key, { item, count: 1 })
      continue
    }
    g.count++
    if ((item.LAST_UPDT_DTM ?? '') > (g.item.LAST_UPDT_DTM ?? '')) g.item = item
  }
  return [...groups.values()]
}

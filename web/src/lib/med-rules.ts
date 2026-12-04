/**
 * 약 등록·바코드 조회에서 쓰는 작은 규칙 (plan.md 87). fetch·DB 없이 두어
 * `scripts/gate-search/check-judge.mjs`가 Node로 바로 읽는다(그래서 다른 파일을 import하지 않는다).
 */

/** 영양제 이름·회사 이름 비교용: 띄어쓰기와 회사 표기((주), 주식회사, ㈜)를 뺀다 */
export const normName = (s: string | undefined) => (s ?? '').replace(/\s|\(주\)|주식회사|㈜/g, '')

/**
 * 바코드 조회 결과에서 찍은 번호가 그대로 있는 것만 남긴다. 식약처 bar_code는 일부만 같아도 걸리고
 * (2026-11-12 호출 확인: 12자리로도 13자리 제품이 나옴), 한 제품에 바코드가 쉼표로 여럿 붙어 온다.
 */
export function matchBarcode<T extends { BAR_CODE?: string }>(items: T[], code: string): T[] {
  return items.filter((item) => (item.BAR_CODE ?? '').split(',').some((c) => c.trim() === code))
}

/**
 * 이미 내 약에 있는 제품인가. 품목코드가 같으면 같은 제품이고, 영양제는 같은 제품명(공장만 다른 신고)도
 * 같은 제품으로 본다 — 옛 등록분은 itemSeq가 허가일자라 품목코드로는 못 잡는다.
 */
export function isDuplicateMed(
  list: { kind: string; itemSeq: string; itemName: string }[],
  med: { kind: string; itemSeq: string; itemName: string },
): boolean {
  if (list.some((m) => m.itemSeq === med.itemSeq)) return true
  if (med.kind !== 'healthfood') return false
  const name = normName(med.itemName)
  return list.some((m) => m.kind === 'healthfood' && normName(m.itemName) === name)
}

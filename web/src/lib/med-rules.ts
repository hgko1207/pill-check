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
 * 같은 제품인가 (plan.md 99). 이미 내 약에 있는지, 약 궁합에서 자기 자신과 비교하지 않을지 모두 이 규칙을 쓴다.
 * 종류가 같고 품목코드가 같으면 같은 제품이고, 영양제는 같은 제품명(공장만 다른 신고)도 같은 제품으로 본다 —
 * 2026-11-11 전 등록분은 번호가 허가일자이고, 대표 신고번호가 바뀌기도 해서 번호로는 못 잡는다.
 */
export function isSameProduct(
  a: { kind: string; id: string; name: string },
  b: { kind: string; id: string; name: string },
): boolean {
  if (a.kind !== b.kind) return false
  if (a.id !== '' && a.id === b.id) return true
  if (a.kind !== 'healthfood') return false
  const name = normName(a.name)
  return name !== '' && name === normName(b.name)
}

/** 저장돼 있던 약 가운데 이 기기에 없는 것만 (폰을 바꿔 다시 이었을 때, plan.md 103). 저장된 목록 안의 겹침도 한 번만 */
export function missingMeds<T extends { kind: string; itemSeq: string; itemName: string }>(
  list: { kind: string; itemSeq: string; itemName: string }[],
  backup: T[],
): T[] {
  const missing: T[] = []
  for (const med of backup) {
    if (!isDuplicateMed([...list, ...missing], med)) missing.push(med)
  }
  return missing
}

/** 이미 내 약에 있는 제품인가 (등록 전에 막는다) */
export function isDuplicateMed(
  list: { kind: string; itemSeq: string; itemName: string }[],
  med: { kind: string; itemSeq: string; itemName: string },
): boolean {
  const side = (m: typeof med) => ({ kind: m.kind, id: m.itemSeq, name: m.itemName })
  return list.some((m) => isSameProduct(side(m), side(med)))
}

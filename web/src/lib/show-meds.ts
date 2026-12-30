/**
 * 진료실·약국에서 보여 주기 화면(plan.md 101)에 적는 글. 의사·약사가 읽으므로 저장된 글자를 빼거나 줄이지 않는다.
 * scripts/gate-search/check-show-meds.mjs가 Node로 바로 읽으므로 fetch·DB를 쓰지 않는다.
 */
import type { RegisteredMedication } from './db'
import { splitMedName } from './med-name.ts'

const clean = (s: string | undefined) => (s ?? '').replace(/\s+/g, ' ').trim()

/**
 * 등록할 때 함께 저장할 주원료 밖의 신고 원료(개별·기타·캡슐). 개별 원료 칸에는 주원료가 신고 이름으로 다시 적혀 있다
 * (예: 주원료 "비타민 E", 개별 "D-알파-토코페롤(고시형)"). 없으면 빈 글 — "확인했는데 없음"
 */
export function extraIngredientOf(raw: {
  INDIV_RAWMTRL_NM?: string
  ETC_RAWMTRL_NM?: string
  CAP_RAWMTRL_NM?: string
}): string {
  return [raw.INDIV_RAWMTRL_NM, raw.ETC_RAWMTRL_NM, raw.CAP_RAWMTRL_NM].map(clean).filter(Boolean).join(', ')
}

export interface ShowMed {
  name: string
  /** 의약품 이름에 적힌 용량 */
  dose?: string
  /** "수출용" 같은 이름 뒤 표시 */
  notes: string[]
  /** 없으면 "성분 정보 없음" */
  ingredient?: string
  /** 영양제의 주원료 밖 원료. 부형제까지 섞여 길어서 성분과 나눠 작게 보인다 (plan.md 106) */
  other?: string
  /** extraIngredient 칸이 생기기 전에 등록했거나 가족 서버에서 불러온 영양제 */
  mainOnly: boolean
  maker?: string
}

export function toShowMed(
  med: Pick<RegisteredMedication, 'kind' | 'itemName' | 'manufacturer' | 'mainIngredient' | 'extraIngredient'>,
): ShowMed {
  const maker = clean(med.manufacturer) || undefined
  if (med.kind === 'healthfood') {
    const main = clean(med.mainIngredient)
    const extra = clean(med.extraIngredient)
    // 주원료가 비어 있으면 나머지라도 성분 자리에 둔다
    const ingredient = main || extra
    return {
      name: med.itemName,
      notes: [],
      ingredient: ingredient || undefined,
      other: (main && extra) || undefined,
      mainOnly: med.extraIngredient === undefined && ingredient !== '',
      maker,
    }
  }
  const p = splitMedName(med.itemName)
  // 식약처 주성분 칸은 "[M081434]와파린나트륨|[M…]…" 모양. 이름의 괄호보다 빠짐이 적어 먼저 쓴다
  const stored = (med.mainIngredient ?? '')
    .replace(/\[[A-Z0-9]+\]/g, '')
    .split('|')
    .map(clean)
    .filter(Boolean)
  const storedText = [...new Set(stored)].join(', ')
  // 이름 끝 괄호는 대개 성분이지만 "(1회용)"·"(5000단위)"일 때도 있다. 저장 성분에 없는 글은 버리지 않고 남긴다
  const paren = p.ingredient
  const isLabel = !!paren && /^\d|회용/.test(paren)
  const covered = !!paren && paren.split(', ').every((part) => storedText.includes(part))
  const keepParen = !!paren && (isLabel || (storedText !== '' && !covered))
  return {
    name: p.name,
    dose: p.dose,
    notes: keepParen ? [paren, ...p.notes] : p.notes,
    ingredient: storedText || (isLabel ? undefined : paren),
    mainOnly: false,
    maker,
  }
}

/**
 * 의약품 허가 이름을 세 줄로 나눈다 (시안 E, plan.md 75).
 * "아모디핀에스정5/50밀리그램(암로디핀캄실산염,로사르탄칼륨)" → 이름 "아모디핀에스정" / 용량 "5/50밀리그램" / 성분 "암로디핀캄실산염, 로사르탄칼륨"
 * 한 덩어리로 보이면 큰 글씨에서 두세 줄로 꺾여 어디까지가 이름인지 알기 어려웠다.
 * 글자를 바꾸거나 빼지 않고 자리만 나눈다. 규칙에 안 맞으면 전체를 이름으로 둔다.
 */
export interface MedNameParts {
  name: string
  dose?: string
  /** 끝 괄호 안 성분 (쉼표 뒤 띄어 씀) */
  ingredient?: string
  /** "수출용", "수출명:돌로린정"처럼 성분이 아닌 끝 괄호 */
  notes: string[]
}

const UNIT = '(?:밀리그램|밀리그람|마이크로그램|밀리리터|그램|mg|㎎|mcg|μg|㎍|g|mL|ml|㎖|%|퍼센트|IU|국제단위|단위)'
const NUM = '\\d+(?:[.,]\\d+)?'
// 끝에 붙은 용량: "500밀리그람", "5/50밀리그램", "2.5mg", "100mg/2mL"
const DOSE_AT_END = new RegExp(`^(.*?\\D)\\s*(${NUM}(?:\\s*/\\s*${NUM})*\\s*${UNIT}(?:\\s*/\\s*(?:${NUM})?\\s*${UNIT})?)$`, 'i')
const TRAILING_PAREN = /^(.*\S)\s*[(（]([^()（）]*)[)）]\s*$/
const NOTE = /^(수출용|수출명\s*[:：].*)$/

export function splitMedName(full: string): MedNameParts {
  let rest = full.trim()
  const notes: string[] = []
  let ingredient: string | undefined

  // 끝 괄호를 뒤에서부터 벗긴다: 성분이 아닌 것은 notes, 성분은 하나만
  for (let i = 0; i < 4; i++) {
    const m = rest.match(TRAILING_PAREN)
    if (!m || !m[2].trim()) break
    const inner = m[2].trim()
    if (NOTE.test(inner) && !ingredient) {
      notes.unshift(inner)
    } else if (!ingredient) {
      ingredient = inner.split(/\s*,\s*/).join(', ')
    } else {
      break
    }
    rest = m[1]
  }

  let dose: string | undefined
  const d = rest.match(DOSE_AT_END)
  if (d && d[1].trim()) {
    rest = d[1].trim()
    dose = d[2].replace(/\s+/g, '')
  }

  return { name: rest || full.trim(), dose, ingredient, notes }
}

/**
 * 의약품 허가 이름을 세 줄로 나눈다 (시안 E, plan.md 75).
 * "아모디핀에스정5/50밀리그램(암로디핀캄실산염,로사르탄칼륨)" → 이름 "아모디핀에스정" / 용량 "5/50밀리그램" / 성분 "암로디핀캄실산염, 로사르탄칼륨"
 * 한 덩어리로 보이면 큰 글씨에서 두세 줄로 꺾여 어디까지가 이름인지 알기 어려웠다.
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
const NUM = '\\d+(?:,\\d{3})*(?:[.,]\\d+)?' // 천 단위 쉼표는 여러 번 ("1,000,000단위")
// 끝에 붙은 용량: "500밀리그람", "5/50밀리그램", "2.5mg", "100mg/2mL"
const DOSE_AT_END = new RegExp(`^(.*?\\D)\\s*(${NUM}(?:\\s*/\\s*${NUM})*\\s*${UNIT}(?:\\s*/\\s*(?:${NUM})?\\s*${UNIT})*)$`, 'i')
// 용량 앞이 이런 글자로 끝나면 숫자 중간을 자른 것이다 ("10~20밀리그램"에서 "10~", "5, 000단위"에서 "5,")
const CUT_IN_NUMBER = /[.,/~+×·:∼～–／ㆍ-]$/
const TRAILING_PAREN = /^(.*\S)\s*[(（]([^()（）]*)[)）]\s*$/
const NOTE = /^(수출용|수출명\s*[:：].*)$/

/**
 * 글자는 빼지 않고 자리만 나눈다. 띄어쓰기만 고친다: 용량 안 공백은 지우고("5 / 50 mg" → "5/50mg"),
 * 성분은 쉼표 뒤를 띄운다. 규칙에 안 맞으면 전체를 이름으로 둔다
 */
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
      ingredient = inner.split(/\s*,(?!\d{3}(?!\d))\s*/).join(', ') // "1:100,000"의 쉼표는 두고
    } else {
      break
    }
    rest = m[1]
  }

  let dose: string | undefined
  const d = rest.match(DOSE_AT_END)
  if (d && d[1].trim() && !CUT_IN_NUMBER.test(d[1].trim()) && !/^0\d/.test(d[2])) {
    rest = d[1].trim()
    dose = d[2].replace(/\s+/g, '')
  }

  return { name: rest || full.trim(), dose, ingredient, notes }
}

/** 짝 안내에 쓰는 짧은 이름: 성분 괄호를 빼고 이름과 용량 ("심바로드정20밀리그램(심바스타틴)" → "심바로드정 20밀리그램") */
export function shortMedName(full: string): string {
  const p = splitMedName(full)
  return p.dose ? `${p.name} ${p.dose}` : p.name
}

/** 이름 뒤 '와'/'과' (받침 있으면 '과'). 한글로 끝나지 않으면 ' +' */
export function andParticle(name: string): string {
  const code = name.charCodeAt(name.length - 1) - 0xac00
  if (code < 0 || code > 11171) return ' +'
  return code % 28 === 0 ? '와' : '과'
}

/** 짝 한 줄: "A와 B" (짧은 이름) */
export function pairLabel(aName: string, bName: string): string {
  const a = shortMedName(aName)
  return `${a}${andParticle(a)} ${shortMedName(bName)}`
}

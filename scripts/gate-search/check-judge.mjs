// 약 궁합 판정(web/src/lib/dur-judge.ts)과 등록·바코드 규칙(web/src/lib/med-rules.ts) 검증 (plan.md 87).
// 받은 DUR 자료를 손으로 만들어 판정 갈래를 하나씩 확인한다. 네트워크와 키가 필요 없다.
// 기대 문구는 화면에 나가는 문구 그대로다: 문구를 바꾸면 여기도 같이 바꾼다.
// Node 22.18+/24 (타입 제거로 .ts를 바로 import).
// 실행: node scripts/gate-search/check-judge.mjs   → 기대와 다르면 exit 1
import { conflictsOf, judgeBeforeFetch, judgeWithMeds, pairsAmong, querySeqsFor } from '../../web/src/lib/dur-judge.ts'
import { isDuplicateMed, isSameProduct, matchBarcode, missingMeds } from '../../web/src/lib/med-rules.ts'

let failed = 0
function expect(label, actual, want) {
  const ok = JSON.stringify(actual) === JSON.stringify(want)
  if (!ok) failed++
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${label}: ${JSON.stringify(actual)}${ok ? '' : ` (기대 ${JSON.stringify(want)})`}`)
}

// 등록약(RegisteredMedication 모양)과 확인 제품(UnifiedSearchResult 모양)
const med = (kind, itemSeq, itemName, mainIngredient) => ({ kind, itemSeq, itemName, mainIngredient })
const product = (m) => ({ kind: m.kind, id: m.itemSeq, name: m.itemName, ingredient: m.mainIngredient })

const norvir = med('drug', '201106064', '노비르정', '[M259362]리토나비르')
const simva = med('drug', '200200173', '심바로드정20밀리그램', '[M089710]심바스타틴')
const tylenol = med('drug', '202106092', '타이레놀정500밀리그람', '[M040353]아세트아미노펜')
const ibu = med('drug', '199000001', '부루펜정200밀리그램', '[M000001]이부프로펜')
const naprox = med('drug', '199000002', '낙센정250밀리그램', '[M000002]나프록센')
const luteinA = med('healthfood', '2004001', '루테인 플러스', '마리골드꽃추출물(루테인), 비타민A')
const luteinB = med('healthfood', '2004002', '눈건강 루테인', '마리골드꽃추출물(루테인)')
const vitd = med('healthfood', '2004003', '비타민D 1000', '비타민D3')
const ginseng = med('healthfood', '2004004', '홍삼 진액', '알수없는원료')

// 노비르정(A) - 심바스타틴(B) 병용금기 행 (실제 행에서 칸만 줄임)
const tabooRow = {
  DUR_SEQ: '1',
  TYPE_NAME: '병용금기',
  ITEM_SEQ: norvir.itemSeq,
  INGR_KOR_NAME: '리토나비르',
  MIXTURE_ITEM_SEQ: simva.itemSeq,
  MIXTURE_INGR_KOR_NAME: '심바스타틴',
  PROHBT_CONTENT: '횡문근융해증',
}
const NSAID = { EFFECT_NAME: '해열진통소염제', SERS_NAME: '비스테로이드성 소염제' }
const efcy = [
  { ITEM_SEQ: ibu.itemSeq, ...NSAID },
  { ITEM_SEQ: naprox.itemSeq, ...NSAID },
]
/** 받은 자료. both를 안 주면 taboo와 같다 */
const got = ({ taboo = [], both = taboo, rows = [], efcyRows = [] } = {}) => ({
  receivedTaboo: new Set(taboo.map((m) => m.itemSeq)),
  receivedBoth: new Set(both.map((m) => m.itemSeq)),
  rows,
  efcyRows,
})
const pick = (r) => ({ level: r.level, title: r.title, checked: r.checked })

// 1) 받기 전에 결론
expect('등록약 없음', pick(judgeBeforeFetch(product(simva), [])), { level: 'unknown', title: '등록된 약이 없어요' })
expect(
  '비교할 다른 내 약 없음 (확인 제품이 이미 내 약)',
  { ...pick(judgeBeforeFetch(product(norvir), [norvir])), already: judgeBeforeFetch(product(norvir), [norvir]).alreadyRegistered },
  { level: 'unknown', title: '비교할 다른 내 약이 없어요', already: true },
)
expect('비교할 내 약 있음 → 자료 받기로', judgeBeforeFetch(product(simva), [norvir]), null)

// 2) 조회할 품목코드: 내 의약품 + 확인 제품(의약품이면). 영양제는 빼고 겹치면 한 번
expect('조회 품목, 의약품 확인', querySeqsFor(product(simva), [norvir, luteinA, simva]), [norvir.itemSeq, simva.itemSeq])
expect('조회 품목, 영양제 확인', querySeqsFor(product(luteinB), [norvir, luteinA]), [norvir.itemSeq])

// 3) 빨강: 병용금기 짝
const red = judgeWithMeds(product(simva), [norvir, tylenol], got({ taboo: [simva, norvir, tylenol], rows: [tabooRow] }))
expect('빨강', pick(red), { level: 'danger', title: '함께 드시면 안 돼요', checked: true })
expect('빨강 상세', red.details.map((d) => [d.registeredMedName, d.conflictWith, d.severity]), [['노비르정', '심바스타틴', 'danger']])
expect('빨강 대조 상태', red.coverage, { 'drug:201106064': 'compared', 'drug:202106092': 'compared' })

// 4) 노랑: 같은 효능군·계열 (병용금기 아님) → 효능군 전용 문구
const yellow = judgeWithMeds(product(ibu), [naprox], got({ taboo: [ibu, naprox], efcyRows: efcy }))
expect('노랑 효능군', pick(yellow), { level: 'warn', title: '함께 드실 때 주의가 필요해요', checked: true })
expect('노랑 효능군 문구', yellow.message.startsWith('같은 종류의 약을 겹쳐 드시게 될 수 있어요'), true)
expect('노랑 효능군 상세', yellow.details.map((d) => [d.conflictWith, d.source]), [['해열진통소염제', '효능군중복']])

// 5) 노랑: 영양제끼리 같은 성분
const overlap = judgeWithMeds(product(luteinA), [luteinB, vitd], got())
expect('노랑 성분 겹침', pick(overlap), { level: 'warn', title: '같은 성분이 겹쳐요', checked: true })
expect('성분 겹침 내용', overlap.overlap, { 'healthfood:2004002': ['루테인'], 'healthfood:2004003': [] })

// 6) 자료를 하나도 못 받음 → 회색 "지금은 확인할 수 없어요", checked 없음
const none = judgeWithMeds(product(simva), [tylenol], got())
expect('전부 못 받음', pick(none), { level: 'unknown', title: '지금은 확인할 수 없어요' })

// 7) 일부만 받음 → "일부 내 약은 확인하지 못했어요". 받은 자료에 빨강이 있으면 빨강 그대로
const partial = judgeWithMeds(product(simva), [tylenol, ibu], got({ taboo: [simva, tylenol] }))
expect('일부 못 받음', pick(partial), { level: 'unknown', title: '일부 내 약은 확인하지 못했어요', checked: true })
expect('일부 못 받음 대조 상태', partial.coverage, { 'drug:202106092': 'compared', 'drug:199000001': 'unchecked' })
const partialRed = judgeWithMeds(product(simva), [norvir, ibu], got({ taboo: [simva, norvir], rows: [tabooRow] }))
expect('일부 못 받아도 빨강 유지', pick(partialRed), { level: 'danger', title: '함께 드시면 안 돼요', checked: true })

// 8) 의약품끼리는 효능군 자료까지 받아야 대조한 것이다 (병용금기만 받음 → 일부 못 받음)
const tabooOnly = judgeWithMeds(product(simva), [tylenol], got({ taboo: [simva, tylenol], both: [] }))
expect('의약품끼리 효능군 못 받음', pick(tabooOnly), { level: 'unknown', title: '지금은 확인할 수 없어요' })

// 9) 영양제끼리: 별칭표 성분으로 찾아봤지만 겹침 없음 / 찾아볼 성분도 없음
const noOverlap = judgeWithMeds(product(luteinA), [vitd], got())
expect('영양제끼리 성분 대조만', pick(noOverlap), { level: 'unknown', title: '같은 성분은 못 찾았어요', checked: true })
const hfOnly = judgeWithMeds(product(ginseng), [vitd], got())
expect('영양제끼리 자료 없음', pick(hfOnly), { level: 'unknown', title: '식약처 자료로는 비교할 수 없어요' })

// 10) 다 대조했는데 못 찾음 → "문제를 못 찾았어요" (초록 아님)
const clean = judgeWithMeds(product(tylenol), [norvir], got({ taboo: [tylenol, norvir], rows: [tabooRow] }))
expect('못 찾음', pick(clean), { level: 'unknown', title: '식약처 자료에서는 문제를 못 찾았어요', checked: true })

// 11) 영양제 확인 + 의약품 내 약: 의약품 쪽 병용금기 행의 상대 성분이 영양제 원료에 있으면 충돌
const hfRow = { ...tabooRow, MIXTURE_ITEM_SEQ: '', MIXTURE_INGR_KOR_NAME: '루테인' }
const hfRed = judgeWithMeds(product(luteinB), [norvir], got({ taboo: [norvir], rows: [hfRow] }))
expect('영양제 확인, 의약품 내 약과 금기', pick(hfRed), { level: 'danger', title: '함께 드시면 안 돼요', checked: true })

// 12) 내 약끼리 짝 찾기
const side = (m) => ({ kind: m.kind, id: m.itemSeq, name: m.itemName, ingredient: m.mainIngredient })
const nsaidAlso = [...efcy, { ITEM_SEQ: norvir.itemSeq, ...NSAID }, { ITEM_SEQ: simva.itemSeq, ...NSAID }]
const among = pairsAmong(
  [norvir, simva, ibu, luteinA].map(side),
  got({ taboo: [norvir, simva, ibu], rows: [tabooRow], efcyRows: nsaidAlso }),
)
expect(
  '내 약끼리: 같은 짝이 빨강이면서 노랑이면 둘 다',
  among.conflicts.map((c) => [c.aName, c.bName, c.severity, c.group ?? '']),
  [
    ['노비르정', '심바로드정20밀리그램', 'danger', ''],
    ['노비르정', '심바로드정20밀리그램', 'warn', '해열진통소염제'],
    ['노비르정', '부루펜정200밀리그램', 'warn', '해열진통소염제'],
    ['심바로드정20밀리그램', '부루펜정200밀리그램', 'warn', '해열진통소염제'],
  ],
)
expect('내 약끼리: 다 받음 → 못 받은 약 0', among.unchecked, 0)
expect(
  '내 약끼리: 같은 제품끼리는 짝으로 보지 않음',
  pairsAmong([norvir, norvir].map(side), got({ taboo: [norvir], efcyRows: nsaidAlso })).conflicts,
  [],
)
const amongPartial = pairsAmong([norvir, simva, tylenol].map(side), got({ taboo: [norvir, simva], rows: [tabooRow] }))
expect('내 약끼리: 못 받은 약 수', amongPartial.unchecked, 1)
expect('내 약끼리: 받은 짝의 빨강은 그대로', amongPartial.conflicts.map((c) => c.severity), ['danger'])
expect(
  '이 약이 걸린 짝만 (부루펜)',
  conflictsOf(among.conflicts, side(ibu)).map((c) => [c.aName, c.bName]),
  [['노비르정', '부루펜정200밀리그램'], ['심바로드정20밀리그램', '부루펜정200밀리그램']],
)
expect('걸린 짝 없음', conflictsOf(among.conflicts, side(luteinA)), [])
expect('대조 전이면 빈 목록', conflictsOf(undefined, side(ibu)), [])

// 13) 바코드: 찍은 번호가 그대로 있는 것만 (식약처는 일부만 같아도 돌려준다)
const items = [
  { ITEM_SEQ: 'a', BAR_CODE: '8806469007015,8806469007022' },
  { ITEM_SEQ: 'b', BAR_CODE: '880646900701' },
  { ITEM_SEQ: 'c' },
]
expect('바코드 여러 개 중 하나', matchBarcode(items, '8806469007022').map((i) => i.ITEM_SEQ), ['a'])
expect('바코드 12자리는 12자리만', matchBarcode(items, '880646900701').map((i) => i.ITEM_SEQ), ['b'])
expect('바코드 없음', matchBarcode(items, '8800000000000'), [])

// 14) 같은 제품 등록 막기
expect('같은 품목코드', isDuplicateMed([norvir], { ...norvir, itemName: '다른 이름' }), true)
expect('영양제 같은 이름(띄어쓰기·회사 표기 다름)', isDuplicateMed([med('healthfood', '1', '(주)눈건강 루테인')], med('healthfood', '2', '눈건강루테인')), true)
expect('의약품 같은 이름 다른 품목코드는 막지 않음', isDuplicateMed([med('drug', '1', '타이레놀정')], med('drug', '2', '타이레놀정')), false)
expect('다른 제품', isDuplicateMed([norvir, luteinA], luteinB), false)
expect('되찾기: 기기에 없는 약만', missingMeds([norvir], [norvir, luteinA]).map((m) => m.itemSeq), [luteinA.itemSeq])
expect('되찾기: 모두 있으면 없음', missingMeds([luteinA, norvir], [norvir, luteinA]), [])
expect('되찾기: 저장된 목록 안의 같은 약은 한 번', missingMeds([], [norvir, norvir]).length, 1)
expect('종류가 다르면 번호가 같아도 막지 않음', isDuplicateMed([med('drug', '1', '가')], med('healthfood', '1', '나')), false)

// 15) 같은 제품 판단 하나로 (plan.md 99): 목록 "이미 내 약", 약 궁합의 자기 자신 빼기도 같은 규칙
const side15 = (m) => ({ kind: m.kind, id: m.itemSeq, name: m.itemName })
const oldLutein = med('healthfood', '20040115', '눈건강 루테인', '마리골드꽃추출물(루테인)') // 2026-11-11 전 등록분: 번호가 허가일자
expect('영양제 같은 이름 다른 번호 → 같은 제품', isSameProduct(side15(oldLutein), side15(luteinB)), true)
expect('의약품 같은 이름 다른 번호 → 다른 제품', isSameProduct(side15(med('drug', '1', '타이레놀정')), side15(med('drug', '2', '타이레놀정'))), false)
expect('종류 다르고 번호 같음 → 다른 제품', isSameProduct(side15(med('drug', '1', '가')), side15(med('healthfood', '1', '가'))), false)
expect('빈 번호끼리 → 다른 제품', isSameProduct(side15(med('drug', '', '가')), side15(med('drug', '', '나'))), false)
expect('빈 이름 영양제끼리 → 다른 제품', isSameProduct(side15(med('healthfood', '1', '')), side15(med('healthfood', '2', ''))), false)
expect(
  '옛 등록 영양제를 다시 확인 → 이미 내 약, 비교할 다른 내 약 없음',
  { ...pick(judgeBeforeFetch(product(luteinB), [oldLutein])), already: judgeBeforeFetch(product(luteinB), [oldLutein]).alreadyRegistered },
  { level: 'unknown', title: '비교할 다른 내 약이 없어요', already: true },
)
const selfOverlap = judgeWithMeds(product(luteinB), [oldLutein, vitd], got())
expect('옛 등록 영양제와 자기 자신을 겹친다고 하지 않음', [selfOverlap.title, selfOverlap.overlap], [noOverlap.title, { 'healthfood:2004003': [] }])

console.log(failed === 0 ? '\n모두 통과' : `\n실패 ${failed}건`)
process.exit(failed === 0 ? 0 : 1)

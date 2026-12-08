// 검색 응답 → 화면 결과 변환(web/src/lib/search-results.ts) 검증 (plan.md 89). 네트워크와 키가 필요 없다.
// Node 22.18+/24 (타입 제거로 .ts를 바로 import).
// 실행: node scripts/gate-search/check-search-results.mjs   → 기대와 다르면 exit 1
import { adaptDrug, cancelledOn, groupSameName, healthFoodResults } from '../../web/src/lib/search-results.ts'

let failed = 0
function expect(label, actual, want) {
  const ok = JSON.stringify(actual) === JSON.stringify(want)
  if (!ok) failed++
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${label}: ${JSON.stringify(actual)}${ok ? '' : ` (기대 ${JSON.stringify(want)})`}`)
}

// 1) 영양제: 같은 제품명(띄어쓰기·회사 표기만 다름)은 하나로, 대표는 최종 수정일이 가장 최근인 것
const hf = [
  { PRDLST_REPORT_NO: '1', PRDLST_NM: '(구)눈건강 루테인', BSSH_NM: '가', LAST_UPDT_DTM: '20200101' },
  { PRDLST_REPORT_NO: '2', PRDLST_NM: '루테인 플러스', BSSH_NM: '나(주)', LAST_UPDT_DTM: '20210101' },
  { PRDLST_REPORT_NO: '3', PRDLST_NM: '루테인플러스', BSSH_NM: '나', LAST_UPDT_DTM: '20240101' },
  { PRDLST_REPORT_NO: '4', PRDLST_NM: '오메가3 골드', BSSH_NM: '다', LAST_UPDT_DTM: '20220101' },
  { PRDLST_REPORT_NO: '5', PRDLST_NM: '' },
]
expect('같은 이름 묶기', groupSameName(hf).map((g) => [g.item.PRDLST_REPORT_NO, g.count]), [['1', 1], ['3', 2], ['4', 1], ['5', 1]])

// 2) 화면 결과: "(구)" 옛 신고는 뒤로(빼지 않음), 나머지 순서 그대로, 이름 없는 것은 뺀다
expect(
  '영양제 결과 순서와 건수',
  healthFoodResults(hf).map((r) => [r.id, r.name, r.sameNameCount]),
  [['3', '루테인플러스', 2], ['4', '오메가3 골드', 1], ['1', '(구)눈건강 루테인', 1]],
)
expect('신고번호가 없으면 이름을 id로', healthFoodResults([{ PRDLST_NM: '홍삼정' }]).map((r) => r.id), ['홍삼정'])
expect('영양제 결과 칸', healthFoodResults([{ PRDLST_REPORT_NO: '9', PRDLST_NM: '비타민D', BSSH_NM: '라', RAWMTRL_NM: '비타민D3' }]).map(({ raw, ...r }) => r), [
  { kind: 'healthfood', id: '9', name: '비타민D', manufacturer: '라', ingredient: '비타민D3', sameNameCount: 1 },
])

// 3) 의약품: 품목코드·이름이 없으면 뺀다, 성분은 MAIN_ITEM_INGR 먼저
expect('의약품 칸', (({ raw, ...r }) => r)(adaptDrug({ ITEM_SEQ: '1', ITEM_NAME: '타이레놀정', ENTP_NAME: '가', MAIN_ITEM_INGR: '[M1]아세트아미노펜', MAIN_INGR: 'x' })), {
  kind: 'drug', id: '1', name: '타이레놀정', manufacturer: '가', ingredient: '[M1]아세트아미노펜',
})
expect('의약품 성분 대체', adaptDrug({ ITEM_SEQ: '1', ITEM_NAME: '가', MAIN_INGR: '아세트아미노펜' }).ingredient, '아세트아미노펜')
expect('의약품 품목코드 없음', adaptDrug({ ITEM_NAME: '가' }), null)

// 시판 중단 (plan.md 95): 운영 응답 2026-12-08 유한심바스타틴정20밀리그람 CANCEL_DATE 20250327
expect('시판 중단 날짜', cancelledOn(adaptDrug({ ITEM_SEQ: '200200478', ITEM_NAME: '유한심바스타틴정20밀리그람', CANCEL_DATE: '20250327', CANCEL_NAME: '취하' })), '20250327')
expect('시판 중인 약', cancelledOn(adaptDrug({ ITEM_SEQ: '1', ITEM_NAME: '타이레놀정' })), undefined)
expect('빈 칸이면 시판 중', cancelledOn(adaptDrug({ ITEM_SEQ: '1', ITEM_NAME: '타이레놀정', CANCEL_DATE: '' })), undefined)
expect('영양제는 없음', cancelledOn(healthFoodResults([{ PRDLST_REPORT_NO: '9', PRDLST_NM: '비타민D' }])[0]), undefined)

console.log(failed === 0 ? '\n모두 통과' : `\n실패 ${failed}건`)
process.exit(failed === 0 ? 0 : 1)

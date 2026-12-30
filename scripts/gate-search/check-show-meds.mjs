// 진료실에서 보여 주기 화면의 글(web/src/lib/show-meds.ts) 검증 (plan.md 101). 네트워크와 키가 필요 없다.
// 실행: node scripts/gate-search/check-show-meds.mjs   → 기대와 다르면 exit 1
import { extraIngredientOf, toShowMed } from '../../web/src/lib/show-meds.ts'

let failed = 0
function expect(label, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  if (!ok) failed++
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${label}${ok ? '' : `\n     → ${JSON.stringify(got)}\n     기대 ${JSON.stringify(want)}`}`)
}
const drug = (itemName, mainIngredient) => toShowMed({ kind: 'drug', itemName, mainIngredient })
const food = (mainIngredient, extraIngredient) =>
  toShowMed({ kind: 'healthfood', itemName: '영양제', mainIngredient, extraIngredient })

expect('주성분 코드 떼고 쉼표로', drug('아모잘탄정5/50밀리그램', '[M1]암로디핀캄실산염|[M2]로사르탄칼륨').ingredient, '암로디핀캄실산염, 로사르탄칼륨')
expect('같은 성분은 한 번', drug('가정', '[M1]가|[M1]가').ingredient, '가')
expect('주성분이 없으면 이름 괄호', drug('타이레놀정500밀리그람(아세트아미노펜)').ingredient, '아세트아미노펜')
expect('용량 나누기', drug('타이레놀정500밀리그람(아세트아미노펜)').dose, '500밀리그람')
expect('둘 다 없으면 없음', drug('판콜에이내복액').ingredient, undefined)
expect('영양제는 주원료와 그 밖의 원료를 나눈다', [food('비타민C, 아연', '홍삼, 결정셀룰로스').ingredient, food('비타민C, 아연', '홍삼, 결정셀룰로스').other], ['비타민C, 아연', '홍삼, 결정셀룰로스'])
// 식약처 I0030의 실제 값 (2026-12-30): 개별 원료 칸에 주원료가 신고 이름으로 다시 온다
const omega = { RAWMTRL_NM: '비타민E, EPA 및 DHA 함유 유지', INDIV_RAWMTRL_NM: 'D-알파-토코페롤(고시형), EPA및DHA함유유지(고시형)', ETC_RAWMTRL_NM: '포도씨앗유', CAP_RAWMTRL_NM: '에틸바닐린, D-소비톨액, 글리세린, 젤라틴' }
const omegaShown = food(omega.RAWMTRL_NM, extraIngredientOf(omega))
expect('실제 오메가3: 성분에는 주원료만', omegaShown.ingredient, omega.RAWMTRL_NM)
expect('실제 오메가3: 나머지는 빠짐없이', omegaShown.other, [omega.INDIV_RAWMTRL_NM, omega.ETC_RAWMTRL_NM, omega.CAP_RAWMTRL_NM].join(', '))
expect('그 밖의 원료가 없으면 줄도 없음', [food('아연', '').other ?? null, food('아연').other ?? null], [null, null])
expect('새로 등록한 영양제는 주원료만 아님', food('아연', '').mainOnly, false)
expect('예전 등록분은 주원료만', food('아연').mainOnly, true)
expect('원료가 아예 없으면 성분 정보 없음만', [food().ingredient ?? null, food().mainOnly], [null, false])
expect('주원료 없이 기타만', [food(undefined, '홍삼').ingredient, food(undefined, '홍삼').other ?? null], ['홍삼', null])
expect('저장할 원료: 개별인정 먼저, 줄바꿈 정리', extraIngredientOf({ INDIV_RAWMTRL_NM: ' 가\n나 ', ETC_RAWMTRL_NM: '다' }), '가 나, 다')
expect('저장할 원료 없음은 빈 글', extraIngredientOf({}), '')
expect('성분이 아닌 끝 괄호는 남긴다', drug('가나점안액0.3%(1회용)', '[M1]히알루론산나트륨').notes, ['1회용'])
expect('저장 성분이 없어도 1회용은 성분이 아니다', [drug('가나점안액0.3%(1회용)').ingredient ?? null, drug('가나점안액0.3%(1회용)').notes], [null, ['1회용']])
expect('저장 성분과 같은 괄호는 한 번만', drug('제일와파린정(와파린나트륨)', '[M1]와파린나트륨').notes, [])
expect('천 단위 쉼표 여러 번', [drug('가나주1,000,000단위').name, drug('가나주1,000,000단위').dose], ['가나주', '1,000,000단위'])
expect('용량 셋', [drug('가나정5밀리그램/160밀리그램/12.5밀리그램').name, drug('가나정5밀리그램/160밀리그램/12.5밀리그램').dose], ['가나정', '5밀리그램/160밀리그램/12.5밀리그램'])

console.log(failed ?`\n${failed}개 실패` : '\n모두 통과')
process.exit(failed ? 1 : 0)

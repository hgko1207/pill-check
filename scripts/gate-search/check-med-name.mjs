// 의약품 이름 세 줄 나누기(web/src/lib/med-name.ts) 검증 (plan.md 75). 네트워크와 키가 필요 없다.
// 이름은 2026-11-29 운영 중계로 받은 실제 허가 이름. Node 22.18+ (타입 제거로 .ts를 바로 import).
// 실행: node scripts/gate-search/check-med-name.mjs   → 기대와 다르면 exit 1
import { pairLabel, shortMedName, splitMedName } from '../../web/src/lib/med-name.ts'

let failed = 0
function expect(full, want) {
  const got = splitMedName(full)
  const norm = (p) => [p.name, p.dose ?? '', p.ingredient ?? '', (p.notes ?? []).join('|')].join(' / ')
  const ok = norm(got) === norm({ notes: [], ...want })
  if (!ok) failed++
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${full}\n     → ${norm(got)}${ok ? '' : `\n     기대 ${norm({ notes: [], ...want })}`}`)
}

expect('타이레놀정500밀리그람(아세트아미노펜)', { name: '타이레놀정', dose: '500밀리그람', ingredient: '아세트아미노펜' })
expect('아모디핀에스정5/50밀리그램(암로디핀캄실산염,로사르탄칼륨)', { name: '아모디핀에스정', dose: '5/50밀리그램', ingredient: '암로디핀캄실산염, 로사르탄칼륨' })
expect('노바스크정2.5밀리그램(암로디핀베실산염)', { name: '노바스크정', dose: '2.5밀리그램', ingredient: '암로디핀베실산염' })
expect('글루코파지엑스알서방정500mg(메트포르민염산염)', { name: '글루코파지엑스알서방정', dose: '500mg', ingredient: '메트포르민염산염' })
expect('타이레놀8시간이알서방정(아세트아미노펜)', { name: '타이레놀8시간이알서방정', ingredient: '아세트아미노펜' })
expect('낙센에스정500/20밀리그램', { name: '낙센에스정', dose: '500/20밀리그램' })
expect('아스피린프로텍트정100밀리그람', { name: '아스피린프로텍트정', dose: '100밀리그람' })
expect('제일와파린정(와파린나트륨)', { name: '제일와파린정', ingredient: '와파린나트륨' })
expect('타이레놀콜드-에스정', { name: '타이레놀콜드-에스정' })
expect('판콜에이내복액', { name: '판콜에이내복액' })
expect('게보린정(수출명:돌로린정)', { name: '게보린정', notes: ['수출명:돌로린정'] })
expect('무코스타정100밀리그램(레바미피드)(수출용)', { name: '무코스타정', dose: '100밀리그램', ingredient: '레바미피드', notes: ['수출용'] })
expect('소아용게보린-아이츄정(아세트아미노펜제피세립)(수출용)', { name: '소아용게보린-아이츄정', ingredient: '아세트아미노펜제피세립', notes: ['수출용'] })
expect('이가탄캡슐(수출명:명인이가탄캡슐,리카타스캡슐)(수출용)', { name: '이가탄캡슐', notes: ['수출명:명인이가탄캡슐,리카타스캡슐', '수출용'] })
expect('디낙스정50밀리그램 (디클로페낙나트륨)', { name: '디낙스정', dose: '50밀리그램', ingredient: '디클로페낙나트륨' })
expect('피알황산마그네슘수화물주100mg(황산마그네슘수화물)', { name: '피알황산마그네슘수화물주', dose: '100mg', ingredient: '황산마그네슘수화물' })
expect('자누비아정100밀리그램(시타글립틴인산염수화물)', { name: '자누비아정', dose: '100밀리그램', ingredient: '시타글립틴인산염수화물' })
expect('판콜아이시럽(덱시부프로펜)', { name: '판콜아이시럽', ingredient: '덱시부프로펜' })

// 큰 숫자와 이어진 숫자를 중간에서 자르지 않는다 (plan.md 103). 아래는 모양을 보려고 지어낸 이름
expect('페니실린주5,000,000단위', { name: '페니실린주', dose: '5,000,000단위' })
expect('가나주1,000,000,000단위(가나)', { name: '가나주', dose: '1,000,000,000단위', ingredient: '가나' })
expect('가나주1,500.5mg', { name: '가나주', dose: '1,500.5mg' })
expect('가나주100,000IU/2mL', { name: '가나주', dose: '100,000IU/2mL' })
expect('가나정1,000밀리그램/50밀리그램', { name: '가나정', dose: '1,000밀리그램/50밀리그램' })
expect('가나정10~20밀리그램', { name: '가나정10~20밀리그램' })
expect('가나주5, 000, 000단위', { name: '가나주5, 000, 000단위' })
expect('가나정5밀리그램+10밀리그램', { name: '가나정5밀리그램+10밀리그램' })
expect('가나정10～20밀리그램', { name: '가나정10～20밀리그램' })
expect('가나주1 000 000단위', { name: '가나주1 000 000단위' })
expect('비타민B12 500mg', { name: '비타민B12', dose: '500mg' })
expect('가나주사액2%(1:100,000에피네프린,리도카인)', { name: '가나주사액', dose: '2%', ingredient: '1:100,000에피네프린, 리도카인' })

// 짝 안내 이름 (plan.md 94): 여러 화면이 같은 모양으로
function expectText(label, got, want) {
  const ok = got === want
  if (!ok) failed++
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${label} → ${got}${ok ? '' : `
     기대 ${want}`}`)
}
expectText('짧은 이름', shortMedName('심바로드정20밀리그램(심바스타틴)'), '심바로드정 20밀리그램')
expectText('용량 없으면 이름만', shortMedName('노비르정(리토나비르)'), '노비르정')
expectText('짝: 받침 있으면 과', pairLabel('심바로드정20밀리그램(심바스타틴)', '노비르정(리토나비르)'), '심바로드정 20밀리그램과 노비르정')
expectText('짝: 괄호 성분 빼기', pairLabel('노비르정', '제일와파린정(와파린나트륨)'), '노비르정과 제일와파린정')
expectText('짝: 시럽', pairLabel('판콜아이시럽', '게보린정'), '판콜아이시럽과 게보린정')
expectText('짝: 한글로 안 끝나면 +', pairLabel('비타민D', '루테인'), '비타민D + 루테인')
expectText('짝: 받침 없으면 와', pairLabel('홍삼 진액 스틱 라이프', '루테인'), '홍삼 진액 스틱 라이프와 루테인')

console.log(failed === 0 ? '\n모두 통과' : `\n실패 ${failed}건`)
process.exit(failed === 0 ? 0 : 1)

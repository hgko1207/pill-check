// 네트워크 없이 도는 검사를 차례로 돌린다 (plan.md 87). 하나라도 실패하면 exit 1.
// 실행: npm --prefix web run check  (또는 node scripts/gate-search/run-checks.mjs). Node 22.18 이상.
// 뺀 것: check-ingredients·check-overlap(git에 없는 data/ 폴더 필요), check-dur(식약처 키와 네트워크 필요)
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const CHECKS = [
  'check-search-query.mjs',
  'check-med-name.mjs',
  'check-glance.mjs',
  'check-dur-response.mjs',
  'check-dur-coverage.mjs',
  'check-efficacy.mjs',
  'check-judge.mjs',
  'check-search-results.mjs',
  'check-show-meds.mjs',
]

const here = dirname(fileURLToPath(import.meta.url))
const failed = []
for (const name of CHECKS) {
  const r = spawnSync(process.execPath, [join(here, name)], { encoding: 'utf8' })
  const ok = r.status === 0
  if (!ok) failed.push(name)
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}`)
  // 실패한 검사만 출력을 보여 준다 (통과한 것은 줄 수가 많다)
  if (!ok) console.log((r.stdout ?? '') + (r.stderr ?? ''))
}
console.log(failed.length === 0 ? `\n검사 ${CHECKS.length}개 모두 통과` : `\n실패: ${failed.join(', ')}`)
process.exit(failed.length === 0 ? 0 : 1)

import { ChevronRight } from 'lucide-react'
import type { RegisteredMedication } from '../lib/db'
import type { AmongResult } from '../lib/dur'
import { shortMedName, splitMedName } from '../lib/med-name'

/**
 * 홈 내 약 요약 (시안 E ①): 누르면 내 약 탭. 내 약 탭이 이미 계산한 대조 결과가 있을 때만 짝을 보인다 —
 * 홈에서 따로 식약처에 묻지 않는다(첫 화면 요청을 늘리지 않으려고, plan.md 78 멈춤 조건).
 * 짝이 없거나 아직 모르면 개수와 이름만. "괜찮다"고 단정하지 않는다
 */
export function HomeMedsCard({
  registered,
  failed = false,
  among,
  onShowMeds,
  onReload,
}: {
  /** 아직 읽는 중이면 undefined */
  registered: RegisteredMedication[] | undefined
  /** 저장된 목록을 읽지 못함 */
  failed?: boolean
  among?: AmongResult
  onShowMeds?: () => void
  onReload?: () => void
}) {
  if (failed) {
    return (
      <div className="group home-empty" role="alert">
        <p className="home-empty__title">내 약을 불러오지 못했어요</p>
        <p className="home-empty__sub">약이 없다는 뜻이 아니에요. 계속 안 되면 앱을 껐다 켜 주세요.</p>
        <button type="button" className="btn btn--secondary btn--small family-dur__retry" onClick={() => onReload?.()}>
          다시 불러오기
        </button>
      </div>
    )
  }
  if (!registered) {
    return (
      <div className="group home-empty">
        <p className="home-empty__title">내 약을 불러오고 있어요</p>
      </div>
    )
  }
  if (registered.length === 0) {
    return (
      <div className="group home-empty">
        <p className="home-empty__title">아직 등록한 약이 없어요</p>
        <p className="home-empty__sub">드시는 약을 위에서 찾아 "내 약에 등록"을 누르면 돼요.</p>
      </div>
    )
  }
  const danger = among?.conflicts.filter((c) => c.severity === 'danger') ?? []
  const warn = among?.conflicts.filter((c) => c.severity === 'warn') ?? []
  const shown = danger[0] ?? warn[0]
  const tone = danger.length > 0 ? 'danger' : warn.length > 0 ? 'warn' : 'plain'
  const pairCount = danger.length > 0 ? danger.length : warn.length
  const names = registered.slice(0, 2).map((m) => (m.kind === 'drug' ? splitMedName(m.itemName).name : m.itemName))
  return (
    <button type="button" className={`care-card care-card--${tone} home-meds`} onClick={() => onShowMeds?.()}>
      <span className="home-meds__title">
        {tone === 'danger'
          ? `내 약 ${registered.length}개 중 함께 드시면 안 되는 짝 ${pairCount}개`
          : tone === 'warn'
            ? `내 약 ${registered.length}개 중 같은 종류 겹침 ${pairCount}개`
            : `내 약 ${registered.length}개`}
      </span>
      {shown ? (
        <span className="home-meds__pair">
          {shortMedName(shown.aName)} + {shortMedName(shown.bName)}
          {pairCount > 1 && ` 외 ${pairCount - 1}개`}
        </span>
      ) : (
        <span className="home-meds__names">
          {names.join(', ')}
          {registered.length > 2 && ` 외 ${registered.length - 2}개`}
        </span>
      )}
      <span className="home-meds__link">
        내 약에서 보기
        <ChevronRight aria-hidden="true" />
      </span>
    </button>
  )
}

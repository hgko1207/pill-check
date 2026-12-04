import { findConflictsAmong } from '../lib/dur'
import { useDialog } from '../lib/dialog'
import type { RegisteredMedication } from '../lib/db'
import type { UnifiedSearchResult } from '../lib/types'
import { pairLabel } from './MedsDurNotice'

/** 등록 뒤 충돌 경고 (plan.md 89, SearchScreen.tsx에서 옮김). 돌려주는 함수를 등록이 끝난 뒤 부른다 */
export function useConflictWarning(onShowMeds?: () => void) {
  const { confirm } = useDialog()

  /**
   * 방금 등록한 약이 다른 내 약과 병용금기면 알린다 (plan.md 61). 등록은 막지 않는다 — "이미 먹고 있다"는 뜻이라서.
   * 효능군중복(노랑)은 대화상자로 띄우지 않고 내 약 탭 안내로만 보여 준다 (알림 피로를 줄이려고, plan.md 64).
   * 대조가 실패하면 조용히 넘어간다: 내 약 탭이 "확인하지 못했어요"로 알린다.
   */
  async function warnConflictsWith(item: UnifiedSearchResult, list: RegisteredMedication[]) {
    if (list.length < 2) return
    const key = `${item.kind}:${item.id}`
    let pairs: string[]
    try {
      const { conflicts } = await findConflictsAmong(list)
      pairs = conflicts
        .filter((c) => c.severity === 'danger' && (c.aKey === key || c.bKey === key))
        .map((c) => pairLabel(c.aName, c.bName))
    } catch {
      return
    }
    if (pairs.length === 0) return
    const ok = await confirm({
      title: '함께 드시면 안 되는 약이 있어요',
      message: (
        <>
          {pairs.map((p) => (
            <span key={p}>
              <b>{p}</b>
              <br />
            </span>
          ))}
          식약처 자료 기준 참고용이에요. 드시기 전에 약사에게 물어봐&nbsp;주세요.
        </>
      ),
      confirmLabel: '내 약 보기',
      cancelLabel: '닫기',
      variant: 'danger',
    })
    if (ok) onShowMeds?.()
  }

  return warnConflictsWith
}

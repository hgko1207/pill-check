import { useEffect, type RefObject } from 'react'

/**
 * 마지막으로 초점을 받은 요소. "약 궁합 보기"처럼 누르면 잠기는 버튼은 화면이 열릴 때 이미 초점을 잃어
 * (activeElement가 body) 이것으로 연 버튼을 찾는다
 */
let lastFocused: HTMLElement | null = null
let tracking = false
function trackFocus() {
  if (tracking) return
  tracking = true
  document.addEventListener('focusin', (e) => {
    if (e.target instanceof HTMLElement) lastFocused = e.target
  })
}

/**
 * 이 화면이 맨 위 덮는 화면인가. Esc는 화면마다 window에서 받으므로, 위에 다른 화면(원문 전체, 확인 창)이
 * 떠 있으면 아래 화면은 Esc로 닫히지 않게 이것으로 거른다
 */
export function isTopModal(sheet: HTMLElement | null): boolean {
  const all = document.querySelectorAll('[aria-modal="true"]')
  return !!sheet && all[all.length - 1] === sheet
}

/** 알림(토스트)은 덮는 화면이 열려 있어도 읽혀야 한다 */
const isLiveRegion = (el: Element) => el.hasAttribute('aria-live') || ['status', 'alert'].includes(el.getAttribute('role') ?? '')

/**
 * 덮는 화면·확인 창의 초점 (plan.md 88).
 * - 열 때: 연 요소를 기억하고, 초점이 화면 밖이면 화면 안 첫 버튼(보통 "뒤로")으로 옮긴다.
 *   확인 창처럼 스스로 초점을 정하는 곳은 autoFocus=false로 부르고, 이 훅보다 뒤의 effect에서 옮긴다.
 * - 화면에서 body까지 올라가며 형제 요소에 `inert`를 붙인다: Tab·읽어 주기가 보이지 않는 뒤 화면으로 가지 않는다
 *   (보이고 눌리는 아래 탭 막대는 빼고).
 *   화면이 `.app__main` 안에 있어도(약 궁합 결과 등) 자기 줄기는 막지 않는다. 이미 `inert`인 것은 건드리지 않고,
 *   내가 붙인 것만 기억해 닫을 때 뗀다 — 화면 위에 화면이 열렸다 닫혀도 아래 화면이 다시 움직인다.
 * - 닫을 때: 연 요소가 아직 화면에 있으면 거기로 초점을 돌려준다.
 * 초점 테두리는 브라우저가 정한다: 손가락으로 열면 안 보이고, 키보드로 열면 보인다.
 */
export function useModalFocus(ref: RefObject<HTMLElement | null>, open = true, autoFocus = true) {
  trackFocus()
  useEffect(() => {
    const sheet = ref.current
    if (!open || !sheet) return
    const active = document.activeElement
    const opener = active instanceof HTMLElement && active !== document.body ? active : lastFocused

    // 덮는 화면(.sheet)은 아래 탭 막대 위에서 끝나고(App.css `.sheet` bottom), 탭을 누르면 화면을 닫고 옮겨 간다.
    // 그래서 탭 막대는 막지 않는다. 화면 전체를 가리는 확인 창은 탭 막대도 막는다
    const keepTabbar = sheet.classList.contains('sheet')
    const inerted: Element[] = []
    for (let node: Element = sheet; node.parentElement && node !== document.body; node = node.parentElement) {
      for (const sib of node.parentElement.children) {
        if (sib === node || sib.hasAttribute('inert') || isLiveRegion(sib) || sib instanceof HTMLScriptElement) continue
        if (keepTabbar && sib.classList.contains('tabbar')) continue
        sib.setAttribute('inert', '')
        inerted.push(sib)
      }
    }

    if (autoFocus && !sheet.contains(document.activeElement)) sheet.querySelector<HTMLElement>('button, [href], [tabindex]')?.focus()

    return () => {
      for (const el of inerted) el.removeAttribute('inert')
      if (opener?.isConnected && !opener.closest('[inert]')) opener.focus()
    }
  }, [ref, open, autoFocus])
}

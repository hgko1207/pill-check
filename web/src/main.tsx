import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
// 글꼴: 화면에 쓰인 글자 묶음만 내려받는 Pretendard (앱 안에 포함, 외부 CDN 없음)
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import './App.css'

// 새 버전이 배포되면 받는 즉시 한 번 새로고침해 새 화면을 보여 준다 (autoUpdate 모드의 registerSW가 새로고침).
// 앱을 오래 켜 두는 경우를 위해, 앱으로 돌아올 때마다 새 버전이 있는지 확인한다.
registerSW({
  immediate: true,
  onRegisteredSW(_url, registration) {
    if (!registration) return
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void registration.update()
    })
  },
})

const rootEl = document.getElementById('root')
if (!rootEl) throw new Error('#root 엘리먼트를 찾을 수 없습니다')

/**
 * 글꼴 (plan.md 91): Pretendard 조각(첫 화면에 약 260kB)을 받느라 처음 방문의 첫 화면이 늦었다.
 * 처음 방문이면 시스템 글꼴로 첫 화면을 그리고, 첫 화면이 그려진 뒤 Pretendard로 바꾼다(App.css `html[data-font]`).
 * 한 번 받은 글꼴은 서비스 워커가 보관하므로(vite.config.ts runtimeCaching) 그 뒤로는 처음부터 Pretendard로 그린다
 */
const FONT_SEEN = 'pillcheck.fontSeen'
function applyPretendard() {
  if (document.documentElement.dataset.font === 'pretendard') return
  document.documentElement.dataset.font = 'pretendard'
  void document.fonts.ready.then(() => {
    try {
      localStorage.setItem(FONT_SEEN, '1')
    } catch {
      /* 저장소를 못 쓰면 다음에도 시스템 글꼴로 먼저 그린다 */
    }
  })
}
let fontSeen = false
try {
  fontSeen = localStorage.getItem(FONT_SEEN) === '1'
} catch {
  /* 저장소를 못 쓰면 처음 방문처럼 */
}
if (fontSeen) {
  applyPretendard()
} else {
  // 첫 화면이 그려지면 바꾼다. 화면이 숨겨져 첫 그리기가 안 오는 경우를 위해 3초 뒤에도 바꾼다
  window.setTimeout(applyPretendard, 3000)
  if ('PerformanceObserver' in window) {
    new PerformanceObserver((list, observer) => {
      if (list.getEntriesByName('first-contentful-paint').length === 0) return
      observer.disconnect()
      applyPretendard()
    }).observe({ type: 'paint', buffered: true })
  }
}

createRoot(rootEl).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)

import { useEffect, useRef } from 'react'
import { ChevronLeft } from 'lucide-react'
import type { RegisteredMedication } from '../lib/db'
import { useBackClose } from '../lib/back-close'
import { isTopModal, useModalFocus } from '../lib/modal-focus'
import { toShowMed } from '../lib/show-meds'

/** 열려 있는 동안 화면이 꺼지지 않게 한다. 지원하지 않거나 거절되면(절전 모드 등) 그냥 둔다 */
function useWakeLock() {
  useEffect(() => {
    if (!('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | undefined
    let closed = false
    const acquire = () => {
      if (document.visibilityState !== 'visible') return
      navigator.wakeLock
        .request('screen')
        .then((l) => {
          if (closed) void l.release()
          else lock = l
        })
        .catch(() => {})
    }
    acquire()
    // 다른 앱에 갔다 오면 브라우저가 풀어 버려 다시 건다
    document.addEventListener('visibilitychange', acquire)
    return () => {
      closed = true
      document.removeEventListener('visibilitychange', acquire)
      void lock?.release()
    }
  }, [])
}

/**
 * 진료실·약국에서 의사·약사에게 보여 주는 화면 (plan.md 101, DESIGN.md "보여 주기 화면").
 * 저장된 내용만 써서 인터넷이 없어도 내용이 보인다. 테마와 상관없이 밝게, 늘 큰 글씨
 */
export function ShowMedsSheet({ meds, onClose }: { meds: RegisteredMedication[]; onClose: () => void }) {
  useBackClose(true, onClose)
  useWakeLock()
  const sheetRef = useRef<HTMLDivElement>(null)
  useModalFocus(sheetRef)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isTopModal(sheetRef.current)) onClose()
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])

  const sections = [
    { title: '약', items: meds.filter((m) => m.kind === 'drug') },
    { title: '영양제', items: meds.filter((m) => m.kind === 'healthfood') },
  ].filter((s) => s.items.length > 0)

  return (
    <div className="sheet show-meds" role="dialog" aria-modal="true" aria-labelledby="show-meds-title" ref={sheetRef}>
      <div className="sheet__body">
        <div className="topbar">
          <button type="button" className="topbar__back" onClick={onClose}>
            <ChevronLeft aria-hidden="true" />
            뒤로
          </button>
          {/* 밀어 내려도 몇 개인지 보이게 상단 바에 (plan.md 101) */}
          <p className="topbar__title show-meds__count">
            모두 <span className="num">{meds.length}</span>개
          </p>
        </div>
        <header className="show-meds__head">
          <h1 id="show-meds-title" className="show-meds__title">
            지금 먹는 약과&nbsp;영양제
          </h1>
          <p className="show-meds__note">
            앱에 직접 등록한 목록이라 빠진 것이 있을 수 있어요. 먹는 횟수와 영양제 함량은 적혀 있지&nbsp;않아요.
          </p>
        </header>

        {sections.map((s) => (
          <section key={s.title}>
            <h2 className="show-meds__section">
              {s.title} <span className="num">{s.items.length}</span>개
            </h2>
            <ol className="show-meds__list">
              {s.items.map((m, i) => {
                const v = toShowMed(m)
                return (
                  <li key={m.id} className="show-meds__item">
                    <span className="show-meds__no num" aria-hidden="true">
                      {i + 1}
                    </span>
                    <div className="show-meds__body">
                      <p className="show-meds__name">{v.name}</p>
                      {v.dose && <p className="show-meds__dose">{v.dose}</p>}
                      <p className="show-meds__ingredient">
                        {v.ingredient ? `성분: ${v.ingredient}` : '성분 정보 없음'}
                      </p>
                      {v.mainOnly && <p className="show-meds__sub">주원료만 적혀 있어요</p>}
                      {(v.maker || v.notes.length > 0) && (
                        <p className="show-meds__sub">{[v.maker, ...v.notes].filter(Boolean).join(' · ')}</p>
                      )}
                      {v.other && <p className="show-meds__other">그 밖의 원료: {v.other}</p>}
                    </div>
                  </li>
                )
              })}
            </ol>
          </section>
        ))}
      </div>
    </div>
  )
}

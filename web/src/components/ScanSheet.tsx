import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ChevronLeft, CircleAlert, Flashlight, FlashlightOff, Hash, ScanBarcode, Search } from 'lucide-react'
import { BarcodeScanner, type TorchToggle } from './BarcodeScanner'
import { useBackClose } from '../lib/back-close'
import { isTopModal, useModalFocus } from '../lib/modal-focus'

/** 바코드 조회 결과. 찾았으면 부르는 쪽이 이 화면을 닫고 결과를 보여 준다 */
export type ScanOutcome =
  | { kind: 'found' }
  | { kind: 'not-found' }
  | { kind: 'invalid' }
  | { kind: 'error'; message: string }

interface Props {
  onClose: () => void
  onScan: (text: string) => Promise<ScanOutcome>
  /** "제품 이름으로 찾기": 이 화면을 닫고 이름 검색칸으로 */
  onSearchByName: () => void
}

type View =
  | { kind: 'camera' }
  | { kind: 'manual' }
  | { kind: 'looking' }
  | { kind: 'not-found'; code: string }
  | { kind: 'invalid' }
  | { kind: 'error'; code: string; message: string }

/** 바코드로 찾기: 화면 전체를 덮는 화면. 홈 안에서 펼치면 아래 내용이 크게 밀려서 덮는 화면으로 띄운다 */
export function ScanSheet({ onClose, onScan, onSearchByName }: Props) {
  const [view, setView] = useState<View>({ kind: 'camera' })
  const [cameraFailed, setCameraFailed] = useState(false)
  // 다시 켜기를 누를 때마다 바꿔 BarcodeScanner를 새로 붙인다
  const [attempt, setAttempt] = useState(0)
  // 손전등: 폰이 지원할 때만 버튼을 보인다
  const [torch, setTorch] = useState<TorchToggle>(null)
  const [torchOn, setTorchOn] = useState(false)
  const [manualCode, setManualCode] = useState('')
  const [manualError, setManualError] = useState(false)
  const headingRef = useRef<HTMLHeadingElement>(null)
  useBackClose(true, onClose)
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

  // 못 찾음·오류 안내로 바뀌면 제목으로 초점을 옮겨 화면 읽기 프로그램이 새 안내를 읽게 한다 (숫자 넣기는 입력칸이 초점)
  useEffect(() => {
    if (view.kind === 'not-found' || view.kind === 'invalid' || view.kind === 'error') headingRef.current?.focus()
  }, [view.kind])

  function handleTorchReady(toggle: TorchToggle) {
    setTorch(() => toggle)
    setTorchOn(false)
  }

  async function toggleTorch() {
    if (!torch) return
    const next = !torchOn
    try {
      await torch(next)
      setTorchOn(next)
    } catch {
      // 켜지지 않으면 버튼을 숨긴다 (지원한다고 했지만 실제로 안 되는 폰)
      setTorch(null)
    }
  }

  function backToCamera() {
    setCameraFailed(false)
    setTorch(null)
    setAttempt((n) => n + 1)
    setView({ kind: 'camera' })
  }

  async function lookUp(text: string) {
    const code = text.trim()
    setView({ kind: 'looking' })
    const outcome = await onScan(code)
    if (outcome.kind === 'not-found') setView({ kind: 'not-found', code })
    else if (outcome.kind === 'invalid') setView({ kind: 'invalid' })
    else if (outcome.kind === 'error') setView({ kind: 'error', code, message: outcome.message })
    // 찾았으면 부르는 쪽이 이 화면을 닫는다
  }

  function submitManual(e: FormEvent) {
    e.preventDefault()
    // 붙여 넣은 번호의 띄어쓰기·줄표는 빼고 찾는다
    const code = manualCode.replace(/[\s-]/g, '')
    // 손으로 넣은 번호가 짧거나 글자가 섞였으면 "QR 코드" 안내 대신 그 자리에서 알려 준다
    if (!/^\d{8,14}$/.test(code)) {
      setManualError(true)
      return
    }
    setManualError(false)
    void lookUp(code)
  }

  const head = (() => {
    switch (view.kind) {
      case 'manual':
        return { title: '바코드 숫자 넣기', sub: '바코드 아래 적힌 숫자 13자리를 넣어 주세요.' }
      case 'not-found':
        return {
          title: '이 바코드는 식약처 자료에 없어요',
          sub: '영양제나 해외 직구 제품은 자료에 없을 수 있어요. 상자 뒷면 한글 표시의 제품 이름으로 찾아 주세요.',
        }
      case 'invalid':
        return {
          title: '약 상자의 바코드가 아니에요',
          sub: 'QR 코드처럼 다른 표시가 찍혔어요. 상자에 있는 세로 막대 바코드를 비춰 주세요.',
        }
      case 'error':
        return { title: '바코드를 찾지 못했어요', sub: null }
      default:
        return { title: '바코드로 찾기', sub: '상자의 바코드를 화면에 크게 비춰 주세요. 흐리면 조금 떨어뜨려 보세요.' }
    }
  })()

  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="scan-title" ref={sheetRef}>
      <div className="sheet__body">
        <div className="topbar">
          <button type="button" className="topbar__back" onClick={onClose}>
            <ChevronLeft aria-hidden="true" />
            뒤로
          </button>
        </div>
        <header className="detail-head">
          <h1 id="scan-title" className="detail-head__title" ref={headingRef} tabIndex={-1}>
            {head.title}
          </h1>
          {head.sub && <p className="detail-head__sub">{head.sub}</p>}
        </header>

        {view.kind === 'camera' &&
          (cameraFailed ? (
            <>
              <div className="notice notice--error" role="alert">
                <CircleAlert aria-hidden="true" />
                <span>카메라를 켜지 못했어요. 카메라 사용을 허용한 뒤 다시 켜기를 눌러&nbsp;주세요.</span>
              </div>
              <div className="scan-sheet__actions">
                <button type="button" className="btn btn--secondary" onClick={backToCamera}>
                  다시 켜기
                </button>
                <button type="button" className="btn btn--plain" onClick={() => setView({ kind: 'manual' })}>
                  <Hash aria-hidden="true" />
                  바코드 숫자 넣기
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="group scan-sheet__camera">
                <BarcodeScanner
                  key={attempt}
                  onScan={(text) => void lookUp(text)}
                  onError={() => setCameraFailed(true)}
                  onTorchReady={handleTorchReady}
                />
              </div>
              <div className="scan-sheet__actions">
                {torch && (
                  <button type="button" className="btn btn--plain" onClick={() => void toggleTorch()}>
                    {torchOn ? <FlashlightOff aria-hidden="true" /> : <Flashlight aria-hidden="true" />}
                    {torchOn ? '손전등 끄기' : '손전등 켜기'}
                  </button>
                )}
                <button type="button" className="btn btn--plain" onClick={() => setView({ kind: 'manual' })}>
                  <Hash aria-hidden="true" />
                  안 읽히면 숫자 넣기
                </button>
              </div>
            </>
          ))}

        {view.kind === 'manual' && (
          <form className="scan-sheet__actions" onSubmit={submitManual}>
            <label className="field">
              <span className="sr-only">바코드 숫자</span>
              <input
                className="field__input"
                inputMode="numeric"
                autoComplete="off"
                placeholder="예: 8806…"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                aria-invalid={manualError}
                aria-describedby={manualError ? 'manual-code-error' : undefined}
                autoFocus
              />
            </label>
            {manualError && (
              <p id="manual-code-error" className="scan-sheet__error" role="alert">
                숫자만 8~14자리로 넣어&nbsp;주세요. 상자 바코드는 보통 13자리예요.
              </p>
            )}
            <button type="submit" className="btn btn--primary" disabled={!manualCode.trim()}>
              <Search aria-hidden="true" />
              이 숫자로 찾기
            </button>
            <button type="button" className="btn btn--plain" onClick={backToCamera}>
              <ScanBarcode aria-hidden="true" />
              카메라로 찍기
            </button>
          </form>
        )}

        {view.kind === 'looking' && (
          <p className="scan-sheet__looking" role="status">
            식약처 자료에서 찾고 있어요…
          </p>
        )}

        {view.kind === 'not-found' && (
          <div className="scan-sheet__actions">
            <p className="scan-sheet__code">찍은 번호: {view.code}</p>
            <button type="button" className="btn btn--primary" onClick={onSearchByName}>
              <Search aria-hidden="true" />
              제품 이름으로 찾기
            </button>
            <div className="scan-sheet__pair">
              <button type="button" className="btn btn--plain" onClick={backToCamera}>
                다시 찍기
              </button>
              <button type="button" className="btn btn--plain" onClick={() => setView({ kind: 'manual' })}>
                숫자 넣기
              </button>
            </div>
          </div>
        )}

        {view.kind === 'invalid' && (
          <div className="scan-sheet__actions">
            <button type="button" className="btn btn--primary" onClick={backToCamera}>
              <ScanBarcode aria-hidden="true" />
              다시 찍기
            </button>
            <button type="button" className="btn btn--plain" onClick={() => setView({ kind: 'manual' })}>
              <Hash aria-hidden="true" />
              바코드 숫자 넣기
            </button>
          </div>
        )}

        {view.kind === 'error' && (
          <>
            <div className="notice notice--error" role="alert">
              <CircleAlert aria-hidden="true" />
              <span>{view.message}</span>
            </div>
            <div className="scan-sheet__actions">
              <button type="button" className="btn btn--primary" onClick={() => void lookUp(view.code)}>
                다시 찾기
              </button>
              <button type="button" className="btn btn--plain" onClick={backToCamera}>
                다시 찍기
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

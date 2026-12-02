import { useEffect, useRef } from 'react'
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode'

/** 손전등 켜고 끄기. 폰이 지원하지 않으면 null */
export type TorchToggle = ((on: boolean) => Promise<void>) | null

interface Props {
  onScan: (text: string) => void
  onError?: (msg: string) => void
  /** 카메라가 켜진 뒤 한 번 부른다 */
  onTorchReady?: (toggle: TorchToggle) => void
}

const ELEMENT_ID = 'pillcheck-barcode-reader'

// 약·영양제 상자는 EAN-13이 대부분. 17개 형식을 다 시도하면 프레임마다 느려진다
const FORMATS = [
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.CODE_128,
]

/**
 * html5-qrcode는 카메라 칸의 배치 폭(폰에선 400px 안팎)으로 줄인 그림에서 바코드를 읽는다. 그러면 1280px 영상이
 * 3분의 1로 줄어 멀리서 찍은 작은 바코드는 막대가 뭉개져 못 읽는다(2026-11-28 가짜 카메라로 확인: 영상 폭의
 * 37%인 바코드를 15초 안에 못 읽음). 칸을 3배 폭으로 배치하고 화면에는 3분의 1로 줄여 보여 주면 거의 원본
 * 해상도로 읽는다. 안드로이드 크롬은 라이브러리가 이 그림을 폰 내장 인식기(BarcodeDetector)로 넘긴다.
 */
const LAYOUT_SCALE = 3

export function BarcodeScanner({ onScan, onError, onTorchReady }: Props) {
  const onScanRef = useRef(onScan)
  const onErrorRef = useRef(onError)
  const onTorchReadyRef = useRef(onTorchReady)
  const frameRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    onScanRef.current = onScan
    onErrorRef.current = onError
    onTorchReadyRef.current = onTorchReady
  }, [onScan, onError, onTorchReady])

  useEffect(() => {
    let active = true
    // 같은 바코드가 연달아 읽혀도 처음 한 번만 넘긴다
    let fired = false
    const scanner = new Html5Qrcode(ELEMENT_ID, { formatsToSupport: FORMATS, verbose: false })

    const report = (text: string) => {
      if (!active || fired) return
      fired = true
      onScanRef.current(text)
    }

    // 시작 결과를 기억해 둔다: 닫을 때 시작이 끝나기를 기다려야 한다. 실패해도 이 Promise는 거부되지 않는다
    const started = scanner
      .start(
        { facingMode: 'environment' },
        {
          fps: 10,
          // qrbox를 주지 않으면 화면 전체에서 찾는다 (가운데 칸만 잘라 읽으면 조금만 비켜도 못 읽었다)
          videoConstraints: {
            facingMode: 'environment',
            width: { ideal: 1920 },
            height: { ideal: 1080 },
            // 연속 초점. 타입 정의에 없는 값이라 넓혀 둔다. 지원하지 않는 폰은 무시한다
            advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet],
          },
        },
        (decodedText) => report(decodedText),
        () => {
          // 매 프레임 인식 실패 콜백 — 무시
        },
      )
      .then(() => {
        if (!active) return
        let torch: TorchToggle = null
        try {
          const feature = scanner.getRunningTrackCameraCapabilities().torchFeature()
          if (feature.isSupported()) torch = (on: boolean) => feature.apply(on)
        } catch {
          /* 지원 여부를 못 읽으면 손전등 버튼을 안 보인다 */
        }
        onTorchReadyRef.current?.(torch)

        // 줄여 보인 영상의 실제 높이에 칸을 맞춘다 (배치 높이는 3배라 그대로 두면 아래가 비어 보인다)
        const video = document.querySelector<HTMLVideoElement>(`#${ELEMENT_ID} video`)
        const frame = frameRef.current
        if (video && frame) frame.style.height = `${video.getBoundingClientRect().height}px`
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : String(err)
        if (active) onErrorRef.current?.(msg)
      })

    return () => {
      active = false
      // html5-qrcode의 stop()은 스캔 중이 아니면 Promise 거부가 아니라 그 자리에서 throw한다.
      // 카메라를 못 켰거나 켜지는 중에 닫으면 그 throw가 앱 전체를 내렸다 (2026-11-13 운영에서 재현).
      // 시작이 끝난 뒤, 스캔 중일 때만 멈춘다.
      void started.then(async () => {
        try {
          if (scanner.isScanning) await scanner.stop()
        } catch {
          /* 이미 멈춘 상태 */
        }
        try {
          scanner.clear()
        } catch {
          /* noop */
        }
      })
    }
  }, [])

  return (
    <div ref={frameRef} className="barcode-frame">
      <div
        id={ELEMENT_ID}
        style={{ width: `${LAYOUT_SCALE * 100}%`, transform: `scale(${1 / LAYOUT_SCALE})`, transformOrigin: '0 0' }}
      />
    </div>
  )
}

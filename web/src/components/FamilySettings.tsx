import { useEffect, useState } from 'react'
import { ChevronRight, Eye, Unlink, Users } from 'lucide-react'
import { useDialog, type ConfirmOptions } from '../lib/dialog'
import { friendlyError } from '../lib/errors'
import { MedicationLimitError } from '../lib/db'
import {
  FamilyRequestError,
  getMemberLink,
  getMyFamily,
  joinFamily,
  leaveFamily,
  previewInvite,
  resumeRestore,
  settleAfterJoin,
  type InvitePreview,
  type JoinResult,
  type MemberLink,
  type RestoreDialogs,
} from '../lib/family'

type Confirm = (options: ConfirmOptions) => Promise<boolean>
type ShowToast = (message: string, type?: 'success' | 'info' | 'error') => void

function restoreDialogs(confirm: Confirm): RestoreDialogs {
  return {
    ask: (count, hasOwnMeds) =>
      confirm({
        title: '저장돼 있던 약을 불러올까요?',
        message: hasOwnMeds ? (
          <>
            전에 등록한 약 가운데 이 휴대폰에 없는 약이 <b>{count}개</b> 있어요. 내 약에 더할까요? 지금 있는 약은
            그대로&nbsp;있어요.
          </>
        ) : (
          <>
            전에 쓰던 휴대폰에서 등록한 약 <b>{count}개</b>가 저장돼 있어요. 이 휴대폰의 내 약에 넣을까요?
          </>
        ),
        confirmLabel: '불러오기',
        cancelLabel: '안 불러오기',
      }),
    askDiscard: (count, hasOwnMeds) =>
      confirm({
        title: '저장돼 있던 약을 지울까요?',
        message: (
          <>
            지우면 전에 등록한 약 <b>{count}개</b>를 다시 불러올 수 없어요. 가족이 보는 목록에서도&nbsp;사라져요.
            {hasOwnMeds && ' 지금 이 휴대폰에 있는 약은 그대로 있어요.'}
          </>
        ),
        confirmLabel: '지우기',
        cancelLabel: '남겨 두기',
        variant: 'danger',
      }),
    askRetry: (error) =>
      confirm({
        title: '약을 불러오지 못했어요',
        message: (
          <>
            {error instanceof MedicationLimitError ? `${friendlyError(error)} ` : ''}저장돼 있던 약은 지워지지 않았어요. 지금 안
            되면 다음에 앱을 열 때 다시 여쭤&nbsp;볼게요.
          </>
        ),
        confirmLabel: '다시 해 보기',
        cancelLabel: '나중에',
      }),
  }
}

function announceRestored(restored: number, toast: ShowToast, onMedicationsChanged?: () => void) {
  if (restored === 0) return
  onMedicationsChanged?.()
  toast(`약 ${restored}개를 내 약에 넣었어요.`, 'success')
}

/** 앱을 열 때: 지난번에 다 넣지 못한 약이 있으면 이어서 묻는다 (plan.md 103) */
export async function resumeFamilyRestore(
  confirm: Confirm,
  toast: ShowToast,
  onMedicationsChanged?: () => void,
): Promise<void> {
  announceRestored(await resumeRestore(restoreDialogs(confirm)), toast, onMedicationsChanged)
}

/**
 * 연결 직후 마무리: 폰을 바꿔 다시 이은 경우 저장돼 있던 약을 불러올지 묻고, 결과를 알린다 (plan.md 44).
 * App(초대 링크)과 설정(코드 입력)이 같이 쓴다.
 */
export async function finishFamilyJoin(
  res: JoinResult,
  confirm: Confirm,
  toast: ShowToast,
  onMedicationsChanged?: () => void,
): Promise<void> {
  toast(
    res.role === 'member' ? `${res.groupName}에 연결됐어요.` : `${res.groupName}의 약을 볼 수 있게 됐어요.`,
    'success',
  )
  announceRestored(await settleAfterJoin(res, restoreDialogs(confirm)), toast, onMedicationsChanged)
}

interface JoinDeps {
  confirm: (options: ConfirmOptions) => Promise<boolean>
  toast: (message: string, type?: 'success' | 'info' | 'error') => void
  onMedicationsChanged?: () => void
  onNeedLogin?: (code: string) => void
}

/**
 * 초대 코드로 연결하는 전체 흐름 (plan.md 47). App(초대 링크)과 설정(코드 입력)이 같이 쓴다.
 * 1) 코드를 쓰지 않고 어떤 초대인지 본다
 * 2) 구성원(부모님) 초대면 무엇이·누구에게·어디에 저장되는지 보여 주고 동의를 받는다 — 취소하면 코드는 그대로
 * 3) 연결한다. 보는 사람 초대인데 로그인 전이면 onNeedLogin으로 넘긴다
 * 돌려주는 값: 'joined' | 'cancelled' | 'need_login'. 그 밖의 실패는 던진다.
 * `preview`를 넘기면 미리보기를 다시 부르지 않는다(하루 연결 시도 횟수에 들어가므로).
 */
export async function joinWithConsent(
  code: string,
  deps: JoinDeps,
  preview?: InvitePreview,
): Promise<'joined' | 'cancelled' | 'need_login'> {
  const info = preview ?? (await previewInvite(code))
  if (info.role === 'member') {
    const ok = await deps.confirm({
      title: `'${info.displayName}' 이름으로 ${info.groupName}에 연결할까요?`,
      message: (
        <>
          연결하면 아래 내용이 가족에게 보여요.
          <ul className="consent-list">
            <li>
              <b>보이는 것</b>: 내 약에 등록한 약과 영양제의 이름, 성분, 제조사, 마지막으로 앱을 쓴&nbsp;때
            </li>
            <li>
              <b>볼 수 있는 사람</b>: 이 그룹을 함께 보는 가족(그룹 관리자&nbsp;포함)
            </li>
            <li>
              <b>저장하는 곳</b>: 해외에 있는 클라우드 서버(Cloudflare)
            </li>
            <li>
              <b>그만두려면</b>: 설정 → 가족 연결 끊기. 누르면 서버에서&nbsp;지워져요
            </li>
          </ul>
        </>
      ),
      confirmLabel: '동의하고 연결',
      cancelLabel: '취소',
    })
    if (!ok) return 'cancelled'
  }
  try {
    const res = await joinFamily(code)
    await finishFamilyJoin(res, deps.confirm, deps.toast, deps.onMedicationsChanged)
    return 'joined'
  } catch (e) {
    if (e instanceof FamilyRequestError && e.code === 'login_required' && deps.onNeedLogin) {
      deps.onNeedLogin(code)
      return 'need_login'
    }
    throw e
  }
}

interface Props {
  onMedicationsChanged?: () => void
  /** 보는 사람 초대인데 로그인 전일 때: 코드를 넘겨 가족 탭 로그인 화면으로 */
  onNeedLogin?: (code: string) => void
  /** "가족 약 함께 보기": 가족 탭(로그인 화면)으로 들어가는 입구 */
  onOpenFamily?: () => void
}

/** 설정 안 "가족 연결" 묶음 (plan.md 42, 52) */
export function FamilySettings({ onMedicationsChanged, onNeedLogin, onOpenFamily }: Props) {
  const { confirm, toast } = useDialog()

  // 자녀 기기에서 가족 탭으로 들어가는 입구 (부모님은 쓰지 않아도 되는 줄)
  const familyEntry = onOpenFamily && (
    <div className="group family-entry">
      <button type="button" className="row" onClick={onOpenFamily}>
        <span className="row__icon" aria-hidden="true">
          <Eye />
        </span>
        <span className="row__body">
          <span className="row__title">가족 약 함께 보기</span>
          <span className="row__sub">가족 그룹을 만들거나 가족의 약을 볼 때 써요. Google&nbsp;로그인이&nbsp;필요해요.</span>
        </span>
        <ChevronRight className="row__chev" aria-hidden="true" />
      </button>
    </div>
  )
  const [member, setMember] = useState<MemberLink | null>(() => getMemberLink())
  const [viewers, setViewers] = useState<string[] | null>(null)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)

  // 연결돼 있으면 볼 수 있는 사람을 서버에서 받아 온다
  useEffect(() => {
    if (!member) return
    let cancelled = false
    getMyFamily()
      .then((info) => {
        if (cancelled) return
        if (!info) setMember(null)
        else setViewers(info.viewers)
      })
      .catch(() => {
        // 토큰이 무효면 family.ts가 연결 정보를 지웠다
        if (!cancelled) setMember(getMemberLink())
      })
    return () => {
      cancelled = true
    }
  }, [member])

  async function handleJoin() {
    const trimmed = code.trim()
    if (!trimmed) return
    setBusy(true)
    try {
      const result = await joinWithConsent(trimmed, { confirm, toast, onMedicationsChanged, onNeedLogin })
      if (result !== 'cancelled') setCode('')
      setMember(getMemberLink())
    } catch (e) {
      toast(friendlyError(e), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function handleLeave() {
    const ok = await confirm({
      title: '가족 연결을 끊을까요?',
      message: (
        <>
          가족이 더 이상 내 약 목록을 볼 수 없고, 서버에 저장된 내 약 목록도 지워져요. 이 휴대폰의
          내 약은 그대로&nbsp;있어요.
        </>
      ),
      confirmLabel: '연결 끊기',
      cancelLabel: '취소',
      variant: 'danger',
    })
    if (!ok) return
    setBusy(true)
    try {
      await leaveFamily()
      setMember(null)
      setViewers(null)
      toast('가족 연결을 끊었어요.', 'success')
    } catch (e) {
      toast(friendlyError(e), 'error')
    } finally {
      setBusy(false)
    }
  }

  if (member) {
    return (
      <>
        <h2 className="group-label">가족 연결</h2>
        <div className="group">
          <div className="row family-status">
            <span className="row__icon" aria-hidden="true">
              <Users />
            </span>
            <span className="row__body">
              <span className="row__title">{member.groupName}에 연결돼 있어요</span>
              <span className="row__sub row__sub--guide">
                내 약 목록이 가족에게 보여요.
                {viewers && viewers.length > 0 && (
                  <>
                    {' '}
                    볼&nbsp;수&nbsp;있는&nbsp;사람: <b>{viewers.join(', ')}</b>.
                  </>
                )}
              </span>
            </span>
          </div>
          <button
            type="button"
            className="row row--danger"
            onClick={() => void handleLeave()}
            disabled={busy}
          >
            <span className="row__icon row__icon--danger" aria-hidden="true">
              <Unlink />
            </span>
            <span className="row__body">
              <span className="row__title">{busy ? '끊는 중' : '가족 연결 끊기'}</span>
            </span>
          </button>
        </div>
        {familyEntry}
      </>
    )
  }

  return (
    <>
      <h2 className="group-label">가족 연결</h2>
      <div className="group">
        <div className="setting">
          <div className="setting__text">
            <div className="row__title">가족과 연결하기</div>
            <div className="row__sub row__sub--guide">
              자녀에게 받은 초대 코드 8자리를 넣으면 드시는 약 목록을 가족이 함께 볼 수&nbsp;있어요.
            </div>
          </div>
          <form
            className="family-form"
            onSubmit={(e) => {
              e.preventDefault()
              void handleJoin()
            }}
          >
            <label className="field field--flat">
              <span className="sr-only">초대 코드</span>
              <input
                className="field__input family-form__input"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="8자리 코드"
                maxLength={12}
                autoComplete="off"
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="done"
              />
            </label>
            <button type="submit" className="btn btn--primary btn--small" disabled={busy || !code.trim()}>
              {busy ? '연결 중' : '연결'}
            </button>
          </form>
        </div>
      </div>
      {familyEntry}
    </>
  )
}

// Ledger Suite destructive-action confirmation (never window.confirm).
// - InlineConfirm: a strip shown next to the action, so the context stays visible (Settings, forms).
// - ConfirmDialog: the same content in the app's modal sheet, for triggers with no room for a strip
//   (table rows, page-header buttons).
// Both focus the confirm button, cancel on Escape and return focus to the trigger.
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import { TriangleAlert } from 'lucide-react'
import { Modal } from './ui'
import { useT } from '../i18n'

export function InlineConfirm({
  message,
  confirmLabel,
  onConfirm,
  onCancel,
  busy,
  className = 'inline-confirm',
  confirmId,
  trigger,
}: {
  message: ReactNode
  confirmLabel: string
  onConfirm: () => void
  onCancel: () => void
  busy?: boolean
  /** Base class: "set-confirm" inside Settings (shared suite CSS), "inline-confirm" elsewhere. Extra classes may follow. */
  className?: string
  /** Element id of the confirm button. */
  confirmId?: string
  /** The button that opened the strip; gets focus back on cancel. Defaults to whatever had focus when it opened. */
  trigger?: RefObject<HTMLElement | null>
}) {
  const { t } = useT()
  const msgId = useId()
  const base = className.split(' ')[0]
  const confirmBtn = useRef<HTMLButtonElement>(null)
  const opener = useRef<HTMLElement | null>(null)

  useEffect(() => {
    opener.current = document.activeElement as HTMLElement | null
    confirmBtn.current?.focus()
  }, [])

  const cancel = () => {
    const el = trigger?.current ?? opener.current
    onCancel()
    requestAnimationFrame(() => el?.isConnected && el.focus())
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      // Keep an enclosing modal open: Escape only dismisses the strip.
      e.stopPropagation()
      if (!busy) cancel()
    }
  }

  return (
    <div className={className} role="alertdialog" aria-labelledby={msgId} onKeyDown={onKey}>
      <TriangleAlert aria-hidden="true" />
      <p id={msgId}>{message}</p>
      <div className={`${base}-actions`}>
        <button ref={confirmBtn} id={confirmId} type="button" className="btn danger sm" onClick={onConfirm} disabled={busy}>
          {confirmLabel}
        </button>
        <button type="button" className="btn ghost sm" onClick={cancel} disabled={busy}>
          {t('common.cancel')}
        </button>
      </div>
    </div>
  )
}

export interface ConfirmRequest {
  title: string
  message: ReactNode
  confirmLabel: string
  /** Runs the action. A rejection keeps the dialog open (the caller reports the error). */
  run: () => Promise<unknown>
}

export function ConfirmDialog({ request, onClose }: { request: ConfirmRequest; onClose: () => void }) {
  const { t } = useT()
  const [busy, setBusy] = useState(false)
  const msgId = useId()
  const confirmBtn = useRef<HTMLButtonElement>(null)

  // Runs after Modal's own effect (child effects run first), so Modal has already recorded the trigger
  // to return focus to; then move focus from the close button to the confirm button.
  useEffect(() => {
    confirmBtn.current?.focus()
  }, [])

  const confirm = async () => {
    setBusy(true)
    try {
      await request.run()
      onClose()
    } catch {
      setBusy(false)
    }
  }

  return (
    <Modal title={request.title} onClose={() => !busy && onClose()} role="alertdialog" describedBy={msgId}>
      <div className="confirm-body">
        <TriangleAlert aria-hidden="true" />
        <p id={msgId}>{request.message}</p>
      </div>
      <div className="form-actions">
        <button type="button" className="btn ghost" onClick={onClose} disabled={busy}>
          {t('common.cancel')}
        </button>
        <button type="button" className="btn danger" ref={confirmBtn} onClick={confirm} disabled={busy}>
          {request.confirmLabel}
        </button>
      </div>
    </Modal>
  )
}

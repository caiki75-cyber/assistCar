'use client'

import { useEffect, useRef } from 'react'

/**
 * Modal de confirmação baseado em <dialog>: o navegador já cuida do foco,
 * da tecla Esc e do bloqueio da página ao fundo.
 *
 * Renderize somente quando precisar exibir.
 */
export default function ConfirmModal({ title, message, confirmLabel, icon = '🗑️', cancelLabel = 'Cancelar', loadingLabel = 'Removendo…', loading, error, onConfirm, onCancel }: {
  icon?: string
  cancelLabel?: string
  loadingLabel?: string
  title: string
  message: React.ReactNode
  confirmLabel: string
  loading?: boolean
  error?: string
  onConfirm: () => void
  onCancel: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      className="confirm-modal"
      aria-labelledby="confirm-modal-title"
      // Esc
      onCancel={(e) => {
        e.preventDefault()
        if (!loading) onCancel()
      }}
      // Clique fora do conteúdo
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onCancel()
      }}
    >
      <div className="confirm-modal-body">
        <span className="confirm-modal-icon" aria-hidden="true">{icon}</span>
        <h2 id="confirm-modal-title">{title}</h2>
        <p>{message}</p>
        {error && <p className="confirm-modal-error" role="alert">{error}</p>}
        <div className="confirm-modal-actions">
          {/* Cancelar vem primeiro para receber o foco inicial */}
          <button type="button" className="confirm-modal-cancel" onClick={onCancel} disabled={loading}>{cancelLabel}</button>
          <button type="button" className="confirm-modal-confirm" onClick={onConfirm} disabled={loading}>
            {loading ? loadingLabel : confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  )
}

import { useEffect, useId, useRef, type ReactNode } from 'react'

interface Props {
  title: ReactNode
  /** The player backs out: a tap beside the window, Escape, or the phone's back button. */
  onClose: () => void
  children: ReactNode
}

/** A window over the game. Nothing behind it can be tapped while it is open. */
export function Dialog({ title, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    // Otherwise the first button gets the focus, and its ring looks like a choice already made
    element?.focus()
    return () => element?.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      className="dialog"
      tabIndex={-1}
      aria-labelledby={titleId}
      onCancel={onClose}
      onClick={(event) => {
        // The window's content fills it, so only the area around it counts as the dialog itself
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="dialog-content">
        <h2 id={titleId}>{title}</h2>
        {children}
      </div>
    </dialog>
  )
}

import { useEffect, useId, useRef, type ReactNode } from 'react'

type Props = {
  abierto: boolean
  onCerrar: () => void
  titulo: string
  children: ReactNode
  pie?: ReactNode
}

export function DrawerNavegacion({ abierto, onCerrar, titulo, children, pie }: Props) {
  const dialogoRef = useRef<HTMLDialogElement>(null)
  const cerrarRef = useRef<HTMLButtonElement>(null)
  const focoPrevioRef = useRef<HTMLElement | null>(null)
  const tituloId = useId()

  useEffect(() => {
    const dialogo = dialogoRef.current
    if (!dialogo) return
    if (abierto) {
      focoPrevioRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      if (!dialogo.open) {
        if (typeof dialogo.showModal === 'function') dialogo.showModal()
        else dialogo.setAttribute('open', '')
      }
      cerrarRef.current?.focus()
      return () => {
        if (dialogo.open) {
          if (typeof dialogo.close === 'function') dialogo.close()
          else dialogo.removeAttribute('open')
        }
        const previo = focoPrevioRef.current
        if (previo && previo.isConnected) previo.focus()
      }
    }
    if (dialogo.open) {
      if (typeof dialogo.close === 'function') dialogo.close()
      else dialogo.removeAttribute('open')
    }
    return undefined
  }, [abierto])

  if (!abierto) return null

  return (
    <dialog
      ref={dialogoRef}
      className="axDrawer"
      aria-labelledby={tituloId}
      onCancel={evento => {
        evento.preventDefault()
        onCerrar()
      }}
      onClick={evento => {
        if (evento.target === evento.currentTarget) onCerrar()
      }}
    >
      <div className="axDrawerCabecera">
        <h2 id={tituloId} className="axDrawerTitulo">{titulo}</h2>
        <button
          ref={cerrarRef}
          type="button"
          className="axModalCerrar"
          aria-label="Cerrar menú"
          onClick={onCerrar}
        >
          ×
        </button>
      </div>
      <div className="axDrawerCuerpo">{children}</div>
      {pie && <div className="axDrawerPie">{pie}</div>}
    </dialog>
  )
}

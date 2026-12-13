import { useEffect, useId, useRef, type ReactNode } from 'react'

type Props = {
  abierto: boolean
  onCerrar: () => void
  titulo?: string
  icono?: ReactNode
  descripcion?: string
  tamano?: 'compacto' | 'medio'
  variante?: 'estandar' | 'acceso' | 'demo'
  cerrarBloqueado?: boolean
  ocultarCabecera?: boolean
  ariaLabelledBy?: string
  ariaDescribedBy?: string
  labelCerrar?: string
  pie?: ReactNode
  children?: ReactNode
  claseAdicional?: string
}

function fueraDelRectangulo(evento: PointerEvent, elemento: HTMLElement) {
  const rect = elemento.getBoundingClientRect()
  if (rect.width === 0 && rect.height === 0) return false
  return evento.clientX < rect.left
    || evento.clientX > rect.right
    || evento.clientY < rect.top
    || evento.clientY > rect.bottom
}

export function ModalAccesible({
  abierto,
  onCerrar,
  titulo,
  icono,
  descripcion,
  tamano = 'medio',
  variante = 'estandar',
  cerrarBloqueado = false,
  ocultarCabecera = false,
  ariaLabelledBy,
  ariaDescribedBy,
  labelCerrar = 'Cerrar diálogo',
  pie,
  children,
  claseAdicional,
}: Props) {
  const dialogoRef = useRef<HTMLDialogElement>(null)
  const botonCerrarRef = useRef<HTMLButtonElement>(null)
  const focoPrevioRef = useRef<HTMLElement | null>(null)
  const presionoFueraRef = useRef(false)
  const idBase = useId()
  const tituloId = ariaLabelledBy ?? (titulo ? `${idBase}-titulo` : undefined)
  const descripcionId = ariaDescribedBy ?? (descripcion ? `${idBase}-desc` : undefined)

  useEffect(() => {
    const dialogo = dialogoRef.current
    if (!dialogo) return
    if (abierto) {
      focoPrevioRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      if (!dialogo.open) {
        if (typeof dialogo.showModal === 'function') {
          dialogo.showModal()
        } else {
          dialogo.setAttribute('open', '')
        }
      }
      if (variante === 'demo') dialogo.focus()
      else if (!dialogo.contains(document.activeElement)) botonCerrarRef.current?.focus()
      return () => {
        if (dialogo.open) {
          if (typeof dialogo.close === 'function') dialogo.close()
          else dialogo.removeAttribute('open')
        }
        const previo = focoPrevioRef.current
        if (previo && previo.isConnected) {
          previo.focus()
        }
      }
    }
    if (dialogo.open) {
      if (typeof dialogo.close === 'function') dialogo.close()
      else dialogo.removeAttribute('open')
    }
    return undefined
  }, [abierto, variante])

  if (!abierto) return null

  const clases = [
    'axModal',
    claseAdicional ?? '',
    tamano === 'compacto' ? 'compacto' : '',
    variante === 'acceso' ? 'acceso' : '',
    variante === 'demo' ? 'demo' : '',
  ].filter(Boolean).join(' ')

  return (
    <dialog
      ref={dialogoRef}
      tabIndex={-1}
      className={clases}
      aria-labelledby={tituloId}
      aria-describedby={descripcionId}
      onCancel={evento => {
        evento.preventDefault()
        if (!cerrarBloqueado) onCerrar()
      }}
      onPointerDown={evento => {
        const dialogo = dialogoRef.current
        presionoFueraRef.current = Boolean(dialogo && fueraDelRectangulo(evento.nativeEvent, dialogo))
      }}
      onPointerUp={evento => {
        const dialogo = dialogoRef.current
        if (!cerrarBloqueado && presionoFueraRef.current && dialogo && fueraDelRectangulo(evento.nativeEvent, dialogo)) {
          onCerrar()
        }
        presionoFueraRef.current = false
      }}
      onClick={evento => {
        if (!cerrarBloqueado && evento.target === evento.currentTarget) {
          onCerrar()
        }
      }}
    >
      {ocultarCabecera ? (
        <button
          ref={botonCerrarRef}
          type="button"
          className="axModalCerrar axModalCerrarFlotante"
          aria-label={labelCerrar}
          disabled={cerrarBloqueado}
          onClick={onCerrar}
        >
          ×
        </button>
      ) : (
        <div className="axModalCabecera">
          {titulo && <div className="axModalTituloConIcono">{icono && <span className="axModalIconoTitulo" aria-hidden="true">{icono}</span>}<h2 id={tituloId}>{titulo}</h2></div>}
          <button
            ref={botonCerrarRef}
            type="button"
            className="axModalCerrar"
            aria-label={labelCerrar}
            disabled={cerrarBloqueado}
            onClick={onCerrar}
          >
            ×
          </button>
        </div>
      )}
      {descripcion && <p id={descripcionId} className="axModalDescripcion">{descripcion}</p>}
      {children}
      {pie && <div className="axModalPie">{pie}</div>}
    </dialog>
  )
}

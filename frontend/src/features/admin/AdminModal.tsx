import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

export function AdminModal({
  titulo,
  subtitulo,
  tamano = 'normal',
  onCerrar,
  pie,
  children,
}: {
  titulo: string
  subtitulo?: string
  tamano?: 'compacto' | 'normal' | 'ancho'
  onCerrar: () => void
  pie?: ReactNode
  children: ReactNode
}) {
  useEffect(() => {
    const overflowPrevio = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const alTecla = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') onCerrar()
    }
    window.addEventListener('keydown', alTecla)
    return () => {
      document.body.style.overflow = overflowPrevio
      window.removeEventListener('keydown', alTecla)
    }
  }, [onCerrar])

  const claseTamano = tamano === 'ancho' ? ' ancho' : tamano === 'compacto' ? ' compacto' : ''

  return createPortal(
    <div
      className="adminModalCapa"
      role="presentation"
      onMouseDown={evento => {
        if (evento.target === evento.currentTarget) onCerrar()
      }}
    >
      <section className={`adminModal${claseTamano}`} role="dialog" aria-modal="true" aria-label={titulo}>
        <header className="adminModalCabecera">
          <div>
            <h2>{titulo}</h2>
            {subtitulo && <p>{subtitulo}</p>}
          </div>
          <button type="button" className="adminModalCerrar" aria-label="Cerrar modal" onClick={onCerrar}>
            ×
          </button>
        </header>
        <div className="adminModalCuerpo">{children}</div>
        {pie && <footer className="adminModalPie">{pie}</footer>}
      </section>
    </div>,
    document.body,
  )
}

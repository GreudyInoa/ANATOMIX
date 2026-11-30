import type { ReactNode } from 'react'

export function AdminProximamente({
  titulo,
  subtitulo,
  descripcion,
  icono,
  onVolverGeneral,
}: {
  titulo: string
  subtitulo: string
  descripcion: string
  icono: ReactNode
  onVolverGeneral?: () => void
}) {
  return <section className="adminSeccion" aria-label={titulo}>
    <header className="adminEncabezado">
      <div className="adminEncabezadoTexto">
        <span className="adminBarraAcento" aria-hidden="true" />
        <div>
          <h1>{titulo}</h1>
          <p>{subtitulo}</p>
        </div>
      </div>
    </header>

    <article className="adminProximamenteCard">
      <span className="adminProximamenteIcono" aria-hidden="true">{icono}</span>
      <span className="adminBadge violeta">Próximamente</span>
      <h2>Esta sección estará disponible próximamente.</h2>
      <p>
        Estamos preparando este módulo para una siguiente iteración. {descripcion}
      </p>
      {onVolverGeneral && (
        <div className="adminProximamenteAcciones">
          <button type="button" className="adminBtn secundario" onClick={onVolverGeneral}>
            ← Volver a Vista general
          </button>
        </div>
      )}
    </article>
  </section>
}

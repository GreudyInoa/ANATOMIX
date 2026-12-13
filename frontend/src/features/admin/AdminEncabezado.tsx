import type { ReactNode } from 'react'
import '../docente/encabezado-docente.css'

export function AdminEncabezado({
  titulo,
  descripcion,
  accion,
}: {
  titulo: string
  descripcion?: string
  accion?: ReactNode
}) {
  return (
    <header className="doc079Encabezado admin079Encabezado">
      <div className="doc079Titulo">
        <h1>{titulo}</h1>
        {descripcion && <p>{descripcion}</p>}
      </div>
      {accion && <div className="doc079Accion">{accion}</div>}
    </header>
  )
}

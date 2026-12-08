import type { ReactNode } from 'react'
import iconoCursos from '../../assets/docente/cursos.svg'
import './encabezado-docente.css'

export function EncabezadoDocente({ titulo, descripcion, accion }: { titulo: string; descripcion: string; accion?: ReactNode }) {
  return <header className="doc079Encabezado">
    <div className="doc079Titulo"><h1>{titulo}</h1><p>{descripcion}</p></div>
    {accion && <div className="doc079Accion">{accion}</div>}
  </header>
}

export function IconoCurso() {
  return <span className="doc079IconoCurso" aria-hidden="true"><img src={iconoCursos} alt="" /></span>
}

export function EstadoCurso({ estado }: { estado: 'BORRADOR' | 'PUBLICADO' | 'FINALIZADO' | 'ELIMINADO' }) {
  const etiqueta = estado === 'PUBLICADO'
    ? 'Publicado'
    : estado === 'FINALIZADO'
      ? 'Finalizado'
      : estado === 'ELIMINADO'
        ? 'Eliminado'
        : 'Borrador'
  return <span className={`doc079Estado ${estado.toLowerCase()}`}>{etiqueta}</span>
}

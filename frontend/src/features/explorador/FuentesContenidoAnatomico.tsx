import type { InfoEstructura } from './educacion'
import './fuentes-contenido.css'

export function FuentesContenidoAnatomico({ fuentes }: { fuentes?: InfoEstructura['fuentes'] }) {
  if (!fuentes?.length) return null
  return <details><summary>Fuentes</summary><small className="axFuentesContenido">{fuentes.map(fuente => <span key={fuente.url}><a href={fuente.url} target="_blank" rel="noopener noreferrer">{fuente.nombre}</a>{fuente.nombre.startsWith('Wikipedia') && <> · autores del artículo, <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a></>}</span>)}</small></details>
}

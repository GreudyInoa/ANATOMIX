import ojoImg from '../../assets/catalogo/ojo.webp'
import corazonImg from '../../assets/catalogo/corazon.webp'
import oidoImg from '../../assets/catalogo/oido.webp'
import pulmonesImg from '../../assets/catalogo/pulmones.webp'
import craneoImg from '../../assets/catalogo/craneo.webp'

export type InfoVisualAnatomia = {
  imagen: string
  sistema: string
  slugCanonico: string
  visor3dCompatible: boolean
}

function normalizar(valor: string): string {
  return valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
}

export function infoVisualAnatomia(slug: string, nombre: string): InfoVisualAnatomia {
  const texto = normalizar(`${slug} ${nombre}`)
  if (texto.includes('ojo')) {
    return { imagen: ojoImg, sistema: 'Sistema sensorial', slugCanonico: 'ojo', visor3dCompatible: true }
  }
  if (texto.includes('coraz')) {
    return { imagen: corazonImg, sistema: 'Sistema cardiovascular', slugCanonico: 'corazon', visor3dCompatible: false }
  }
  if (texto.includes('oido')) {
    return { imagen: oidoImg, sistema: 'Sistema sensorial', slugCanonico: 'oido', visor3dCompatible: false }
  }
  if (texto.includes('pulm') || texto.includes('respirat')) {
    return { imagen: pulmonesImg, sistema: 'Sistema respiratorio', slugCanonico: 'pulmones', visor3dCompatible: false }
  }
  if (texto.includes('cran') || texto.includes('oseo')) {
    return { imagen: craneoImg, sistema: 'Sistema óseo', slugCanonico: 'craneo', visor3dCompatible: false }
  }
  return { imagen: ojoImg, sistema: 'Anatomía general', slugCanonico: normalizar(slug || nombre), visor3dCompatible: false }
}

export type ContextoCursoExplorador = {
  cursoId: string
  cursoNombre: string
  estructuras: { id: string; nombre: string }[]
}

const CLAVE_CONTEXTO_CURSO = 'anatomix-curso-explorador'

export function guardarContextoCursoExplorador(contexto: ContextoCursoExplorador) {
  sessionStorage.setItem(CLAVE_CONTEXTO_CURSO, JSON.stringify(contexto))
}

export function leerContextoCursoExplorador(): ContextoCursoExplorador | null {
  try {
    const crudo = sessionStorage.getItem(CLAVE_CONTEXTO_CURSO)
    if (!crudo) return null
    const parsed = JSON.parse(crudo) as Partial<ContextoCursoExplorador>
    if (typeof parsed.cursoId !== 'string' || typeof parsed.cursoNombre !== 'string') return null
    return {
      cursoId: parsed.cursoId,
      cursoNombre: parsed.cursoNombre,
      estructuras: Array.isArray(parsed.estructuras) ? parsed.estructuras : [],
    }
  } catch {
    return null
  }
}

export function limpiarContextoCursoExplorador() {
  sessionStorage.removeItem(CLAVE_CONTEXTO_CURSO)
}

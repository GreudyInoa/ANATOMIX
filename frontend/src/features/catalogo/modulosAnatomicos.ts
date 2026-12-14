import ojo from '../../assets/catalogo/ojo.webp'
import corazon from '../../assets/catalogo/corazon.webp'
import oido from '../../assets/catalogo/oido.webp'
import pulmones from '../../assets/catalogo/pulmones.webp'
import craneo from '../../assets/catalogo/craneo.webp'
import type { AdminCatalogo, CatalogoAnatomia } from '../../lib/api'

export const modulosAnatomicos = [
  { organo: 'ojo', nombre: 'Ojo humano', modeloId: '00000000-0000-0000-0000-000000000101', sistema: 'Sistema sensorial', imagen: ojo, ancho: 800, alto: 789, detalle: 'Explora sus partes y funciones.', disponible: true },
  { organo: 'corazon', nombre: 'Corazón', sistema: 'Sistema cardiovascular', imagen: corazon, ancho: 640, alto: 640, disponible: false },
  { organo: 'oido', nombre: 'Oído humano', nombrePublico: 'Oído', sistema: 'Sistema sensorial', imagen: oido, ancho: 640, alto: 640, disponible: false },
  { organo: 'pulmones', nombre: 'Pulmones', nombrePublico: 'Sistema respiratorio', sistema: 'Sistema respiratorio', imagen: pulmones, ancho: 640, alto: 640, disponible: false },
  { organo: 'craneo', nombre: 'Cráneo', nombrePublico: 'Sistema óseo', sistema: 'Sistema óseo', imagen: craneo, ancho: 640, alto: 640, disponible: false },
] as const

export function moduloAnatomico(slug: string, nombre = '') {
  const normalizar = (valor: string) => valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const referencia = normalizar(`${slug} ${nombre}`)
  return modulosAnatomicos.find(item => referencia.includes(normalizar(item.organo)) || referencia.includes(normalizar(item.nombre)))
}

export const modeloAnatomicoUtilizable = (estado: string) => estado === 'DISPONIBLE' || estado === 'EN_REVISION'

export function catalogoDocenteDesdeAdmin(datos: AdminCatalogo): CatalogoAnatomia {
  return { unidades: datos.unidades.filter(unidad => unidad.estado === 'DISPONIBLE').map(unidad => ({
    id: unidad.id,
    nombre: unidad.nombre,
    slug: unidad.slug,
    modelos: unidad.modelos.map(modelo => ({ ...modelo, revision: modelo.versionActivo })),
  })) }
}

import ojo from '../../assets/catalogo/ojo.webp'
import corazon from '../../assets/catalogo/corazon.webp'
import oido from '../../assets/catalogo/oido.webp'
import pulmones from '../../assets/catalogo/pulmones.webp'
import craneo from '../../assets/catalogo/craneo.webp'

export const modulosAnatomicos = [
  { organo: 'ojo', nombre: 'Ojo humano', sistema: 'Sistema sensorial', imagen: ojo, ancho: 800, alto: 789, detalle: 'Explora sus partes y funciones.' },
  { organo: 'corazon', nombre: 'Corazón', sistema: 'Sistema cardiovascular', imagen: corazon, ancho: 640, alto: 640 },
  { organo: 'oido', nombre: 'Oído humano', sistema: 'Sistema sensorial', imagen: oido, ancho: 640, alto: 640 },
  { organo: 'pulmones', nombre: 'Pulmones', sistema: 'Sistema respiratorio', imagen: pulmones, ancho: 640, alto: 640 },
  { organo: 'craneo', nombre: 'Cráneo', sistema: 'Sistema óseo', imagen: craneo, ancho: 640, alto: 640 },
] as const

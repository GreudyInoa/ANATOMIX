import type { AdminAuditoriaItem } from '../../lib/api'
import { limpiarTextoAuditoria } from './formatoAdmin'

const ZONA_HORARIA = 'America/Santiago'

export const TIPOS_RECURSO_ADMIN_INICIO = [
  'SOLICITUD_DOCENTE',
  'ACTIVIDAD_GENERAL',
  'VIDEO_GENERAL',
  'CUENTA_ADMIN',
] as const

export const LIMITE_ACTIVIDAD_INICIO = 5

const TIPOS_RECURSO_PRIVADOS = new Set([
  'PAPELERA_CURSO',
  'CURSO',
  'CURSO_PRIVADO',
  'PRACTICA_CURSO',
  'EXAMEN_CURSO',
  'APUNTE_PERSONAL',
  'INTENTO_ACTIVIDAD',
  'FICHA_ASIGNADA',
])

const ORIGENES_PRIVADOS = new Set([
  'AUDITORIA_PAPELERA_CURSO',
])

const ACCIONES_PRIVADAS = new Set([
  'ENVIADO_PAPELERA',
  'RESTAURADO',
  'PURGADO_D18',
])

const TIPOS_RECURSO_ADMITIDOS = new Set<string>([
  ...TIPOS_RECURSO_ADMIN_INICIO,
  'CATALOGO_ANATOMICO',
  'ROL_USUARIO',
])

export type TipoIconoEventoAdmin =
  | 'solicitud'
  | 'publicacion'
  | 'video'
  | 'actividad'
  | 'restauracion'
  | 'eliminacion'
  | 'seguridad'

export type TonoEventoAdmin = 'verde' | 'cian' | 'violeta' | 'ambar' | 'rojo'

export type EventoAdministrativoVista = {
  clave: string
  descripcion: string
  contexto: string
  ocurridoEn: string
  claveFecha: string
  fechaEtiqueta: string
  horaEtiqueta: string
  icono: TipoIconoEventoAdmin
  tono: TonoEventoAdmin
}

export type GrupoTimelineAdmin = {
  claveFecha: string
  fechaEtiqueta: string
  eventos: EventoAdministrativoVista[]
}

const DESCRIPCION_OPERACION: Record<string, string> = {
  SOLICITUD_APROBADA: 'Solicitud docente aprobada',
  SOLICITUD_RECHAZADA: 'Solicitud docente rechazada',
  SOLICITUD_CORRECCION: 'Corrección documental solicitada',
  SOLICITUD_DECISION: 'Resolución de solicitud docente',
  ACTIVIDAD_CREADA: 'Actividad educativa creada',
  ACTIVIDAD_EDITADA: 'Actividad educativa actualizada',
  ACTIVIDAD_PUBLICADA: 'Actividad educativa publicada',
  ACTIVIDAD_BORRADOR: 'Actividad educativa pasada a borrador',
  ACTIVIDAD_ARCHIVADA: 'Actividad educativa archivada',
  ACTIVIDAD_RESTAURADA: 'Actividad educativa restaurada',
  ACTIVIDAD_ELIMINADA: 'Actividad educativa enviada a papelera',
  ACTIVIDAD_RECUPERADA: 'Actividad educativa recuperada de papelera',
  VIDEO_CREADO: 'Video educativo registrado',
  VIDEO_EDITADO: 'Video educativo actualizado',
  VIDEO_PUBLICADO: 'Video educativo publicado',
  VIDEO_BORRADOR: 'Video educativo pasado a borrador',
  VIDEO_ARCHIVADO: 'Video educativo archivado',
  VIDEO_RESTAURADO: 'Video educativo restaurado',
  VIDEO_ELIMINADO: 'Video educativo enviado a papelera',
  VIDEO_RECUPERADO: 'Video educativo recuperado de papelera',
  RECUPERACION_ADMIN: 'Recuperación de acceso administrativo',
}

export function esEventoAdministrativoRelevante(evento: AdminAuditoriaItem): boolean {
  const tipo = (evento.recursoTipo ?? '').trim().toUpperCase()
  const origen = (evento.origenRegistro ?? '').trim().toUpperCase()
  const accion = (evento.accion ?? '').trim().toUpperCase()

  if (TIPOS_RECURSO_PRIVADOS.has(tipo) || ORIGENES_PRIVADOS.has(origen)) {
    return false
  }
  if (ACCIONES_PRIVADAS.has(accion) && !TIPOS_RECURSO_ADMITIDOS.has(tipo)) {
    return false
  }
  return TIPOS_RECURSO_ADMITIDOS.has(tipo)
}

export function seleccionarActividadAdministrativa(
  eventos: AdminAuditoriaItem[],
  limite = LIMITE_ACTIVIDAD_INICIO,
): AdminAuditoriaItem[] {
  const unicos = new Map<string, AdminAuditoriaItem>()
  for (const evento of eventos) {
    if (!esEventoAdministrativoRelevante(evento)) continue
    const clave = `${evento.origenRegistro || 'ADMIN'}-${evento.id}`
    if (!unicos.has(clave)) {
      unicos.set(clave, evento)
    }
  }
  return Array.from(unicos.values())
    .sort((a, b) => {
      const tiempoA = Date.parse(a.ocurridoEn)
      const tiempoB = Date.parse(b.ocurridoEn)
      const diff = (Number.isNaN(tiempoB) ? 0 : tiempoB) - (Number.isNaN(tiempoA) ? 0 : tiempoA)
      if (diff !== 0) return diff
      return a.id.localeCompare(b.id)
    })
    .slice(0, limite)
}

function iconoYTonoDeEvento(evento: AdminAuditoriaItem): { icono: TipoIconoEventoAdmin; tono: TonoEventoAdmin } {
  const accion = (evento.accion ?? '').toUpperCase()
  const tipo = (evento.recursoTipo ?? '').toUpperCase()

  if (tipo === 'CUENTA_ADMIN' || accion === 'RECUPERACION_ADMIN') {
    return { icono: 'seguridad', tono: 'cian' }
  }
  if (accion === 'ACTIVIDAD_ELIMINADA' || accion === 'VIDEO_ELIMINADO') {
    return { icono: 'eliminacion', tono: 'rojo' }
  }
  if (
    accion === 'ACTIVIDAD_RECUPERADA'
    || accion === 'ACTIVIDAD_RESTAURADA'
    || accion === 'VIDEO_RECUPERADO'
    || accion === 'VIDEO_RESTAURADO'
  ) {
    return { icono: 'restauracion', tono: 'cian' }
  }
  if (tipo === 'SOLICITUD_DOCENTE' || accion.startsWith('SOLICITUD_')) {
    if (accion === 'SOLICITUD_RECHAZADA') return { icono: 'solicitud', tono: 'rojo' }
    if (accion === 'SOLICITUD_CORRECCION') return { icono: 'solicitud', tono: 'ambar' }
    return { icono: 'solicitud', tono: 'verde' }
  }
  if (accion === 'ACTIVIDAD_PUBLICADA' || accion === 'VIDEO_PUBLICADO') {
    return { icono: 'publicacion', tono: 'verde' }
  }
  if (tipo === 'VIDEO_GENERAL' || accion.startsWith('VIDEO_')) {
    return { icono: 'video', tono: accion === 'VIDEO_ARCHIVADO' ? 'ambar' : 'cian' }
  }
  return { icono: 'actividad', tono: accion === 'ACTIVIDAD_ARCHIVADA' ? 'ambar' : 'violeta' }
}

function contextoDeEvento(evento: AdminAuditoriaItem): string {
  const tipo = (evento.recursoTipo ?? '').toUpperCase()
  const nombre = limpiarTextoAuditoria(evento.recursoNombre)

  if (tipo === 'SOLICITUD_DOCENTE') {
    if (!nombre) return 'Verificación docente'
    const partes = nombre.split('·').map(p => p.trim()).filter(Boolean)
    return partes.length > 1 ? partes[partes.length - 1] : 'Verificación docente'
  }
  if (tipo === 'CUENTA_ADMIN') {
    return 'Seguridad y sesiones administrativas'
  }
  if (tipo === 'ACTIVIDAD_GENERAL') {
    return nombre || 'Catálogo de actividades generales'
  }
  if (tipo === 'VIDEO_GENERAL') {
    return nombre || 'Catálogo de videos educativos'
  }
  return nombre || 'Operación administrativa'
}

function partesFechaHoraChile(valor: string): { claveFecha: string; fechaEtiqueta: string; horaEtiqueta: string } {
  const fecha = new Date(valor)
  if (Number.isNaN(fecha.getTime())) {
    return { claveFecha: 'sin-fecha', fechaEtiqueta: 'Fecha no disponible', horaEtiqueta: '—' }
  }
  const partes = new Intl.DateTimeFormat('es-CL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: ZONA_HORARIA,
  }).formatToParts(fecha)
  const get = (tipo: string) => partes.find(p => p.type === tipo)?.value ?? ''
  const dia = get('day')
  const mes = get('month')
  const anio = get('year')
  const hora = get('hour').padStart(2, '0')
  const minuto = get('minute').padStart(2, '0')
  const periodo = get('dayPeriod').toLowerCase().includes('p') ? 'p. m.' : 'a. m.'

  return {
    claveFecha: `${anio}-${mes}-${dia}`,
    fechaEtiqueta: `${dia}/${mes}/${anio}`,
    horaEtiqueta: `${hora}:${minuto} ${periodo}`,
  }
}

export function formatearEventoAdministrativo(evento: AdminAuditoriaItem): EventoAdministrativoVista {
  const accion = (evento.accion ?? '').toUpperCase()
  const { icono, tono } = iconoYTonoDeEvento(evento)
  const { claveFecha, fechaEtiqueta, horaEtiqueta } = partesFechaHoraChile(evento.ocurridoEn)
  return {
    clave: `${evento.origenRegistro || 'ADMIN'}-${evento.id}`,
    descripcion: DESCRIPCION_OPERACION[accion] ?? 'Operación administrativa registrada',
    contexto: contextoDeEvento(evento),
    ocurridoEn: evento.ocurridoEn,
    claveFecha,
    fechaEtiqueta,
    horaEtiqueta,
    icono,
    tono,
  }
}

export function agruparEventosPorFecha(eventos: EventoAdministrativoVista[]): GrupoTimelineAdmin[] {
  const grupos: GrupoTimelineAdmin[] = []
  const porFecha = new Map<string, GrupoTimelineAdmin>()
  for (const evento of eventos) {
    let grupo = porFecha.get(evento.claveFecha)
    if (!grupo) {
      grupo = {
        claveFecha: evento.claveFecha,
        fechaEtiqueta: evento.fechaEtiqueta,
        eventos: [],
      }
      porFecha.set(evento.claveFecha, grupo)
      grupos.push(grupo)
    }
    grupo.eventos.push(evento)
  }
  return grupos
}

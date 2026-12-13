export { formatearFechaCorta, formatearFechaHora } from '../../lib/formato'

export function limpiarNombrePersona(nombre: string | null | undefined, fallback = 'Usuario registrado'): string {
  const base = (nombre ?? '').trim()
  return base || fallback
}

export function limpiarInstitucion(texto: string | null | undefined, fallback = 'Institución educativa'): string {
  const base = (texto ?? '').trim()
  return base || fallback
}

export function limpiarTextoAuditoria(texto: string | null | undefined): string {
  return (texto ?? '').trim()
}

export const ETIQUETA_ACCION: Record<string, string> = {
  SOLICITUD_APROBADA: 'Solicitud aprobada',
  SOLICITUD_RECHAZADA: 'Solicitud rechazada',
  SOLICITUD_CORRECCION: 'Corrección solicitada',
  SOLICITUD_DECISION: 'Decisión de solicitud',
  ACTIVIDAD_CREADA: 'Actividad creada',
  ACTIVIDAD_EDITADA: 'Actividad editada',
  ACTIVIDAD_PUBLICADA: 'Actividad publicada',
  ACTIVIDAD_BORRADOR: 'Actividad a borrador',
  ACTIVIDAD_ARCHIVADA: 'Actividad archivada',
  ACTIVIDAD_RESTAURADA: 'Actividad restaurada',
  ACTIVIDAD_ELIMINADA: 'Actividad enviada a papelera',
  ACTIVIDAD_RECUPERADA: 'Actividad recuperada',
  VIDEO_CREADO: 'Video creado',
  VIDEO_EDITADO: 'Video editado',
  VIDEO_PUBLICADO: 'Video publicado',
  VIDEO_BORRADOR: 'Video a borrador',
  VIDEO_ARCHIVADO: 'Video archivado',
  VIDEO_RESTAURADO: 'Video restaurado',
  VIDEO_ELIMINADO: 'Video enviado a papelera',
  VIDEO_RECUPERADO: 'Video recuperado',
  RECUPERACION_ADMIN: 'Recuperación de acceso admin',
  ENVIADO_PAPELERA: 'Curso enviado a papelera',
  RESTAURADO: 'Curso restaurado',
  PURGADO_D18: 'Eliminación automática de curso',
  ERROR_PURGA_D18: 'Error de mantenimiento de curso',
  VIDEO_PURGADO: 'Eliminación permanente de video',
  ACTIVIDAD_PURGADA: 'Eliminación permanente de actividad',
  CONTENIDO_ESTRUCTURA_EDITADO: 'Contenido anatómico actualizado',
}

export const ETIQUETA_RECURSO: Record<string, string> = {
  SOLICITUD_DOCENTE: 'Solicitud docente',
  ACTIVIDAD_GENERAL: 'Actividad educativa',
  VIDEO_GENERAL: 'Video educativo',
  CUENTA_ADMIN: 'Cuenta administrativa',
  PAPELERA_CURSO: 'Mantenimiento de cursos',
  ESTRUCTURA_ANATOMICA: 'Estructura anatómica',
}

export const ETIQUETA_ESTADO_GENERAL: Record<string, { texto: string; clase: string }> = {
  PENDIENTE: { texto: 'Pendiente', clase: 'pendiente' },
  BORRADOR: { texto: 'Borrador', clase: 'borrador' },
  APROBADA: { texto: 'Aprobada', clase: 'aprobada' },
  PUBLICADA: { texto: 'Publicada', clase: 'publicada' },
  DISPONIBLE: { texto: 'Disponible', clase: 'disponible' },
  ACTIVO: { texto: 'Activo', clase: 'activo' },
  CORRECCION_SOLICITADA: { texto: 'Corrección solicitada', clase: 'correccion' },
  ARCHIVADA: { texto: 'Archivada', clase: 'archivada' },
  EN_REVISION: { texto: 'En revisión técnica', clase: 'revision' },
  PROXIMAMENTE: { texto: 'Próximamente', clase: 'pendiente' },
  RECHAZADA: { texto: 'Rechazada', clase: 'rechazada' },
  ELIMINADA: { texto: 'En papelera', clase: 'eliminada' },
  BLOQUEADO: { texto: 'Bloqueado', clase: 'bloqueado' },
  ELIMINADO: { texto: 'Eliminado', clase: 'eliminada' },
  SESIONES_ROTADAS: { texto: 'Sesiones rotadas', clase: 'correccion' },
  ENVIADO_PAPELERA: { texto: 'En papelera', clase: 'eliminada' },
  RESTAURADO: { texto: 'Restaurado', clase: 'aprobada' },
  PURGADO_D18: { texto: 'Eliminado', clase: 'eliminada' },
  PURGADO: { texto: 'Eliminado', clase: 'eliminada' },
  ERROR_PURGA_D18: { texto: 'Error', clase: 'rechazada' },
}

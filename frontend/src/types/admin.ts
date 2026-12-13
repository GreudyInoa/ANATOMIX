export type AdminAuditoriaItem = {
  id: string
  ocurridoEn: string
  actorId: string | null
  actorNombre: string | null
  actorSistema: string | null
  accion: string
  recursoTipo: string
  recursoId: string | null
  recursoNombre: string | null
  estadoAnterior: string | null
  estadoNuevo: string | null
  observacion: string | null
  origenRegistro: string
}

export type AdminResumen = {
  usuariosRegistrados: number
  docentesVigentes: number
  solicitudesPendientes: number
  solicitudesAprobadas: number
  solicitudesCorreccion: number
  solicitudesRechazadas: number
  actividadesGeneralesPublicadas: number
  actividadesGeneralesTotal: number
  videosPublicados: number
  videosTotal: number
  enPapelera: number
  actividadReciente: AdminAuditoriaItem[]
}

export type AdminResumenSolicitudes = {
  total: number
  pendientes: number
  correccionSolicitada: number
  aprobadas: number
  rechazadas: number
}

export type AdminSolicitudHistorial = {
  id: string
  institucion: string
  estado: 'PENDIENTE' | 'APROBADA' | 'RECHAZADA' | 'CORRECCION_SOLICITADA'
  creadoEn: string
  decididoEn: string | null
  motivoDecision: string | null
}

export type AdminSolicitud = {
  id: string
  solicitanteId: string
  solicitanteNombre: string | null
  solicitanteEmail: string | null
  institucion: string
  motivo: string
  correoInstitucional: string
  estado: 'PENDIENTE' | 'APROBADA' | 'RECHAZADA' | 'CORRECCION_SOLICITADA'
  creadoEn: string
  decididoPor: string | null
  decididoPorNombre: string | null
  decididoEn: string | null
  motivoDecision: string | null
  historialPrevio?: AdminSolicitudHistorial[]
}

export type AdminUsuarioItem = {
  id: string
  nombre: string
  email: string
  roles: string[]
  estado: string
  creadoEn: string | null
  tieneSolicitudDocente: boolean
  estadoUltimaSolicitud: string | null
}

export type AdminUsuarioDetalle = {
  id: string
  nombre: string
  email: string
  roles: string[]
  estado: string
  creadoEn: string | null
  institucionDocente: string | null
  docenteAprobadoEn: string | null
  solicitudesDocente: {
    id: string
    institucion: string
    correoInstitucional: string
    estado: string
    creadoEn: string
    decididoEn: string | null
    motivoDecision: string | null
  }[]
}

export type AdminVideoIn = {
  titulo: string
  descripcion: string
  unidadId: string
  modeloId: string | null
  estructuraId: string | null
  urlExterna: string
  fuente: string
  licencia: string | null
  publicar: boolean
  version: number
}

export type AdminVideo = {
  id: string
  titulo: string
  descripcion: string
  estado: 'BORRADOR' | 'PUBLICADA' | 'ARCHIVADA' | 'ELIMINADA'
  unidadId: string
  unidadNombre: string
  unidadSlug: string
  modeloId: string | null
  modeloVersion: string | null
  estructuraId: string | null
  estructuraNombre: string | null
  urlExterna: string | null
  youtubeVideoId: string | null
  archivoLocal: boolean
  tamanoBytes: number | null
  fuente: string
  licencia: string | null
  version: number
  creadoEn: string
  actualizadoEn: string
}

export type AdminCatalogo = {
  unidades: {
    id: string
    nombre: string
    slug: string
    estado: string
    actividadesPublicadas: number
    videosPublicados: number
    modelos: {
      id: string
      versionActivo: string
      estado: string
      autor: string
      licencia: string
      estructuras: { id: string; meshKey: string; nombre: string; orden: number }[]
    }[]
  }[]
}

export type AdminPapeleraItem = {
  id: string
  tipo: 'ACTIVIDAD_GENERAL' | 'VIDEO_GENERAL'
  nombre: string
  estado: string
  unidadNombre: string
  eliminadoEn: string | null
  eliminadoPorNombre: string | null
  version: number
  expiraEn?: string | null
}

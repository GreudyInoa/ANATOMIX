export type SolicitudDocente = {
  id: string
  solicitanteId: string
  institucion: string
  motivo: string
  correoInstitucional: string
  estado: 'PENDIENTE' | 'APROBADA' | 'RECHAZADA' | 'CORRECCION_SOLICITADA'
  creadoEn: string
  decididoPor: string | null
  decididoEn: string | null
  motivoDecision: string | null
}

export type CatalogoAnatomia = {
  unidades: {
    id: string
    nombre: string
    slug: string
    modelos: {
      id: string
      versionActivo: string
      estado: string
      revision: string
      autor: string
      licencia: string
      estructuras: { id: string; meshKey: string; nombre: string; orden: number }[]
    }[]
  }[]
}

export type CatalogoAnatomiaDocente = {
  unidades: {
    id: string
    nombre: string
    slug: string
    modelos: {
      id: string
      versionActivo: string
      estado: string
      estructuras: { id: string; meshKey: string; nombre: string; orden: number }[]
    }[]
  }[]
}

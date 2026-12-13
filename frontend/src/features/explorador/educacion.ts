export type EnfermedadOcular = {
  id: string
  nombre: string
  subtitulo?: string
  resumen: string
  estructurasRelacionadas?: string[]
  queEs?: string
  sintomas?: string
  causasFrecuentes?: string
  atencionYCuidado?: string
  fuente?: string
  urlFuente?: string
  medlineplusId?: string
  wikipediaId?: string
}

export type InfoEstructura = {
  nombre: string
  capa: 'anterior' | 'media' | 'posterior' | 'interna'
  descripcion: string
  funcion: string
  datosClave: string[]
  informacionAmpliada: string
  relacionAnatomica: string
  enfermedadesIds: string[]
  fuentes?: { nombre: string; url: string; consultadoEn: string; revision: string; campos: string[]; adaptado: boolean }[]
}

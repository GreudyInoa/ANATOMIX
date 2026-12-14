export type Pagina<T> = {
  items: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export type CampoError = {
  field: string
  message: string
}

export type Problema = {
  type?: string
  title?: string
  status?: number
  detail?: string
  instance?: string
  code?: string
  traceId?: string
  fieldErrors?: CampoError[]
  comprobacionesPendientes?: number
  primerIndicePendiente?: number
}

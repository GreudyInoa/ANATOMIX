export type Apunte = {
  id: string
  titulo: string
  contenido: string
  categoriaAnatomica: string | null
  estructuraId: string | null
  estructuraNombre: string | null
  creadoEn: string
  actualizadoEn: string
  eliminadoEn: string | null
  version: number
}

export type ApunteIn = {
  titulo: string
  contenido: string
  categoriaAnatomica: string | null
  estructuraId?: string | null
  version?: number
}

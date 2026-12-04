export type CambioFicha = {
  id: string
  accion: string
  estadoAnterior: string | null
  estadoNuevo: string
  actorNombre: string
  detalleCambio: string
  ocurridoEn: string
}

export type FichaDocenteResumen = {
  id: string
  inscripcionId: string
  cursoId: string
  cursoNombre: string
  titularUsuarioId: string
  titularNombre: string
  docenteId: string
  titulo: string
  resumen: string
  estado: 'BORRADOR' | 'PUBLICADA' | 'ELIMINADA'
  unidadId: string | null
  unidadNombre: string | null
  estructuraId: string | null
  estructuraNombre: string | null
  version: number
  creadoEn: string
  actualizadoEn: string
  eliminadoEn: string | null
}

export type FichaDocenteDetalle = FichaDocenteResumen & {
  titularEmail: string
  docenteNombre: string
  contenido: string
  historial: CambioFicha[]
}

export type FichaEstudianteResumen = {
  id: string
  cursoId: string
  titulo: string
  resumen: string
  docenteNombre: string
  unidadId: string | null
  unidadNombre: string | null
  estructuraId: string | null
  estructuraNombre: string | null
  creadoEn: string
  actualizadoEn: string
}

export type FichaEstudianteDetalle = {
  id: string
  cursoId: string
  cursoNombre: string
  titulo: string
  contenido: string
  docenteNombre: string
  unidadId: string | null
  unidadNombre: string | null
  estructuraId: string | null
  estructuraNombre: string | null
  creadoEn: string
  actualizadoEn: string
}

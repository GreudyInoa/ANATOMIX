import type { TipoPractica } from './evaluaciones'

export type SeleccionAnatomica = {
  modeloId: string
  estructuraIds: string[]
}

export type EstadoCursoValor = 'BORRADOR' | 'PUBLICADO' | 'FINALIZADO' | 'ELIMINADO'

export type SolicitudAmpliacion = {
  id: string
  inscripcionId: string
  cursoId: string
  cursoNombre: string
  estudianteId: string
  estudianteNombre: string
  estudianteEmail: string
  motivo: string
  estado: 'PENDIENTE' | 'APROBADA' | 'RECHAZADA'
  fechaLimiteAnterior: string | null
  fechaLimiteActual: string | null
  fechaLimiteOtorgada: string | null
  comentarioDocente: string | null
  creadoEn: string
  resueltoEn: string | null
  version: number
}

export type Curso = {
  id: string
  nombre: string
  descripcion: string
  estado: EstadoCursoValor
  docenteId: string
  version: number
  versionReglaEducativa?: number
  creadoEn: string
  actualizadoEn: string
  eliminadoEn: string | null
  restauradoEn: string | null
  duracionSemanas: number | null
  seleccionesAnatomicas: SeleccionAnatomica[]
  cantidadInscritos?: number
  expiraEn?: string | null
  restauracionVencida?: boolean
  primeraPublicacionEn?: string | null
  fechaLimiteGeneral?: string | null
  finalizado?: boolean
  tieneHistorialAcademico?: boolean
  puedeVolverABorrador?: boolean
  protegidoAcademicamente?: boolean
}

export type CursoIn = {
  nombre: string
  descripcion: string
  duracionSemanas: number | null
  seleccionesAnatomicas: SeleccionAnatomica[]
  version: number
}

export type SubtipoRecursoCurso = 'ARCHIVO' | 'VIDEO_YOUTUBE'

export type RecursoCurso = {
  id: string
  cursoId: string
  subtipo: SubtipoRecursoCurso
  titulo: string
  descripcion: string
  estado: string
  version: number
  modeloId: string | null
  modeloNombre: string | null
  estructuraId: string | null
  estructuraNombre: string | null
  urlExterna: string | null
  youtubeVideoId: string | null
  nombreOriginal: string | null
  mimeType: string | null
  tamanoBytes: number | null
  creadoEn: string
  actualizadoEn: string
}

export type VideoCursoIn = {
  titulo: string
  descripcion: string
  urlYoutube: string
  modeloId: string | null
  estructuraId: string | null
  version: number
}

export type ArchivoCursoMetaIn = {
  titulo: string
  descripcion: string
  modeloId: string | null
  estructuraId: string | null
  version: number
}

export type ProgresoEstado = 'NO_DISPONIBLE' | 'SIN_ACTIVIDAD' | 'CON_PROGRESO'
export type ExamenFinalEstado = 'NO_DISPONIBLE' | 'PENDIENTE' | 'EN_CURSO' | 'APROBADO' | 'REPROBADO'

export type EstudianteDocente = {
  inscripcionId: string
  estudianteId: string
  nombre: string
  email: string
  cursoId: string
  cursoNombre: string
  cursoEstado: EstadoCursoValor
  estadoInscripcion: 'ACTIVA' | 'CANCELADA'
  inscritoEn: string
  version: number
  practicasTotal: number
  practicasCompletadas: number
  progresoPorcentaje: number | null
  progresoEstado: ProgresoEstado
  examenFinalEstado: ExamenFinalEstado
  examenFinalPorcentaje: number | null
  fechaLimiteGeneral?: string | null
  fechaLimiteIndividual?: string | null
  fechaLimiteEfectiva?: string | null
  tieneAmpliacionActiva?: boolean
  tieneSolicitudPendiente?: boolean
}

export type EstudiantesDocentePagina = {
  items: EstudianteDocente[]
  page: number
  size: number
  totalElements: number
  totalPages: number
  resumen: {
    estudiantesUnicos: number
    inscripcionesActivas: number
    cursosActivos: number
    cursosTotales: number
    aprobados: number
  }
  cursosDisponibles: { id: string; nombre: string; estado: string }[]
}

export type EstudianteDetalle = {
  inscripcionId: string
  estudianteId: string
  nombre: string
  email: string
  cursoId: string
  cursoNombre: string
  cursoEstado: EstadoCursoValor
  estadoInscripcion: 'ACTIVA' | 'CANCELADA'
  inscritoEn: string
  actualizadoEn: string
  version: number
  practicasTotal: number
  practicasCompletadas: number
  progresoPorcentaje: number | null
  progresoEstado: ProgresoEstado
  practicaUnificada: {
    disponible: boolean
    totalPreguntas: number
    cantidadIntentos: number
    estado: 'SIN_INTENTOS' | 'EN_CURSO' | 'COMPLETADA'
    mejorPuntaje: number | null
    puntajeMaximo: number | null
    mejorPorcentaje: number | null
    ultimoIntentoEn: string | null
  }
  practicas: {
    actividadId: string
    titulo: string
    tipoPractica: string
    cantidadPreguntas?: number
    modeloId?: string | null
    modeloNombre?: string | null
    unidadSlug?: string | null
    cantidadIntentos: number
    estado: 'SIN_INTENTOS' | 'EN_CURSO' | 'COMPLETADA'
    mejorPuntaje: number | null
    puntajeMaximo: number | null
    mejorPorcentaje?: number | null
    ultimoIntentoEn: string | null
  }[]
  examenFinal: {
    configurado: boolean
    titulo: string | null
    porcentajeAprobacion: number | null
    intentosPermitidos: number | null
    cantidadIntentos: number
    estado: ExamenFinalEstado
    mejorPuntaje: number | null
    puntajeMaximo: number | null
    mejorPorcentaje: number | null
    ultimoIntentoEn: string | null
  }
  fechaLimiteGeneral?: string | null
  fechaLimiteIndividual?: string | null
  fechaLimiteEfectiva?: string | null
  tieneAmpliacionActiva?: boolean
  ampliacionComentario?: string | null
  solicitudesAmpliacion?: SolicitudAmpliacion[]
}

export type InvitacionCurso = {
  cursoId: string
  cursoNombre: string
  cursoEstado: EstadoCursoValor
  invitacionId: string | null
  codigo: string | null
  enlace: string | null
  estado: 'ACTIVA' | 'REVOCADA' | 'INACTIVA'
  activa: boolean
  creadoEn: string | null
  expiraEn: string | null
  version: number
  cantidadInscritos: number
}

export type ParticipanteCurso = {
  inscripcionId: string
  estudianteId: string
  nombre: string
  email: string
  estado: string
  inscritoEn: string
}

export type ModeloBasicoCurso = {
  modeloId: string
  unidadNombre: string
  unidadSlug: string
}

export type PresentacionInvitacion = {
  cursoId: string
  cursoNombre: string
  cursoDescripcion: string
  duracionSemanas: number | null
  docenteNombre: string
  cantidadModelos: number
  cantidadMateriales: number
  cantidadPracticas: number
  tieneExamenFinal: boolean
  yaInscrito: boolean
  esDocentePropietario: boolean
  inscripcionId: string | null
  inscritoEn: string | null
  modelosAnatomicos: ModeloBasicoCurso[]
}

export type InscripcionCurso = {
  inscripcionId: string
  cursoId: string
  cursoNombre: string
  estado: string
  inscritoEn: string
  yaExistia: boolean
}

export type InscripcionResumen = {
  inscripcionId: string
  cursoId: string
  cursoNombre: string
  cursoDescripcion: string
  docenteNombre: string
  duracionSemanas: number | null
  estadoInscripcion: string
  inscritoEn: string
  modelosAnatomicos: ModeloBasicoCurso[]
  cantidadMateriales: number
  practicasTotal: number
  practicasCompletadas: number
  tieneExamenFinal: boolean
  progresoPorcentaje: number | null
  progresoEstado: ProgresoEstado
  examenFinalEstado: ExamenFinalEstado
  estadoEducativo?: 'VIGENTE' | 'AMPLIADO' | 'FINALIZADO' | string
  fechaLimiteGeneral?: string | null
  fechaLimiteIndividual?: string | null
  fechaLimiteEfectiva?: string | null
  tieneAmpliacionActiva?: boolean
  puedeIniciarEvaluaciones?: boolean
}

export type PlazoEducativoEstudiante = {
  estadoEducativo: 'VIGENTE' | 'AMPLIADO' | 'FINALIZADO' | string
  primeraPublicacionEn: string | null
  fechaLimiteGeneral: string | null
  fechaLimiteIndividual: string | null
  fechaLimiteEfectiva: string | null
  tieneAmpliacionActiva: boolean
  puedeIniciarEvaluaciones: boolean
  puedeSolicitarAmpliacion: boolean
  tieneSolicitudPendiente: boolean
  comentarioAmpliacion: string | null
}

export type CursoEstudiante = {
  cursoId: string
  nombre: string
  descripcion: string
  duracionSemanas: number | null
  docenteNombre: string
  inscripcionId: string
  estadoInscripcion: string
  inscritoEn: string
  progreso: {
    practicasTotal: number
    practicasCompletadas: number
    porcentaje: number | null
    estado: ProgresoEstado
    examenFinalEstado: ExamenFinalEstado
  }
  modelosAnatomicos: {
    modeloId: string
    unidadNombre: string
    unidadSlug: string
    versionActivo: string
    estructuras: { id: string; nombre: string }[]
  }[]
  materiales: {
    id: string
    subtipo: SubtipoRecursoCurso
    titulo: string
    descripcion: string
    urlExterna: string | null
    youtubeVideoId: string | null
    nombreOriginal: string | null
    mimeType: string | null
    tamanoBytes: number | null
    modeloNombre: string | null
    estructuraNombre: string | null
  }[]
  practicaCurso: {
    disponible: boolean
    totalPreguntas: number
    puntajeMaximo: number
    modalidades: string[]
    cantidadActividadesOrigen: number
    estado: 'SIN_INTENTOS' | 'EN_CURSO' | 'COMPLETADA'
    cantidadIntentos: number
    tieneIntentoActivo: boolean
    intentoActivoId: string | null
    ultimoIntentoEntregadoId: string | null
    mejorPuntaje: number | null
    puntajeMaximoMejor: number | null
    mejorPorcentaje: number | null
    tieneHistorialPrevio: boolean
  }
  practicas: {
    id: string
    titulo: string
    descripcion: string
    tipoPractica: TipoPractica
    cantidadPreguntas: number
    estadoRealizacion: 'SIN_INTENTOS' | 'EN_CURSO' | 'COMPLETADA'
    cantidadIntentos: number
    mejorPuntaje: number | null
    puntajeMaximo: number | null
    tieneIntentoActivo: boolean
    intentoActivoId: string | null
    ultimoIntentoEntregadoId: string | null
    intentosPermitidos: number | null
  }[]
  examenFinal: {
    configurado: boolean
    actividadId: string
    titulo: string
    instrucciones: string
    tiempoLimiteMinutos: number | null
    intentosPermitidos: number | null
    porcentajeAprobacion: number | null
    cantidadPreguntas: number
    puntajeMaximo: number | null
    estadoReal: 'PENDIENTE' | 'APROBADO' | 'REPROBADO'
    cantidadIntentos: number
    intentosRestantes: number
    mejorPorcentaje: number | null
    tieneIntentoActivo: boolean
    intentoActivoId: string | null
    ultimoIntentoEntregadoId: string | null
  } | null
  plazoEducativo?: PlazoEducativoEstudiante
  solicitudesAmpliacion?: SolicitudAmpliacion[]
}

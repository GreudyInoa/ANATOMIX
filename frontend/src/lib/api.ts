export type Sesion = { usuarioId: string; nombre: string; capacidades: string[] }
export type Opcion = { id: string; texto: string; orden: number; correcta: boolean | null }
export type Pregunta = { id: string; tipo?: TipoPreguntaFuncional; enunciado: string; explicacion: string | null; puntos: number; orden: number; seleccionMultiple?: boolean; opciones: Opcion[] }
export type ActividadEstructura = { id: string; nombre: string }
export type Actividad = {
  id: string
  titulo: string
  descripcion: string
  estado: string
  tipoPractica?: TipoPractica
  modo?: string
  unidadId: string
  modeloId?: string | null
  modeloNombre?: string | null
  modeloSlug?: string | null
  estructuras?: ActividadEstructura[]
  cantidadPreguntas?: number
  cantidadCursosVinculados?: number
  tieneIntentos?: boolean
  puedeEditar?: boolean
  puedeEliminar?: boolean
  docenteId: string
  version: number
  creadoEn?: string
  actualizadoEn?: string
  preguntas: Pregunta[]
}
export type Pagina<T> = { items: T[]; page: number; size: number; totalElements: number; totalPages: number }
export type OpcionIn = { texto: string; correcta: boolean }
export type PreguntaIn = { tipo?: TipoPreguntaFuncional; enunciado: string; explicacion: string; puntos: number; seleccionMultiple?: boolean; opciones: OpcionIn[] }
export type ActividadIn = { titulo: string; descripcion: string; tipoPractica?: TipoPractica; modeloId?: string | null; estructuraIds?: string[]; version: number; preguntas: PreguntaIn[] }
export type Resultado = { id: string; puntaje: number; maximo: number; respuestas: { preguntaId: string; correcta: boolean; puntos: number; opcionCorrectaId: string; explicacion: string }[] }
export type SeleccionAnatomica = { modeloId: string; estructuraIds: string[] }
export type Curso = { id: string; nombre: string; descripcion: string; estado: 'BORRADOR' | 'PUBLICADO' | 'ELIMINADO'; docenteId: string; version: number; creadoEn: string; actualizadoEn: string; eliminadoEn: string | null; restauradoEn: string | null; duracionSemanas: number | null; seleccionesAnatomicas: SeleccionAnatomica[]; cantidadInscritos?: number; expiraEn?: string | null; restauracionVencida?: boolean }
export type EstudianteDocente = {
  inscripcionId: string
  estudianteId: string
  nombre: string
  email: string
  cursoId: string
  cursoNombre: string
  cursoEstado: 'BORRADOR' | 'PUBLICADO' | 'ELIMINADO'
  estadoInscripcion: 'ACTIVA' | 'CANCELADA'
  inscritoEn: string
  version: number
  practicasTotal: number
  practicasCompletadas: number
  progresoPorcentaje: number | null
  progresoEstado: 'NO_DISPONIBLE' | 'SIN_ACTIVIDAD' | 'CON_PROGRESO'
  examenFinalEstado: 'NO_DISPONIBLE' | 'PENDIENTE' | 'APROBADO' | 'REPROBADO'
  examenFinalPorcentaje: number | null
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
  cursoEstado: 'BORRADOR' | 'PUBLICADO' | 'ELIMINADO'
  estadoInscripcion: 'ACTIVA' | 'CANCELADA'
  inscritoEn: string
  actualizadoEn: string
  version: number
  practicasTotal: number
  practicasCompletadas: number
  progresoPorcentaje: number | null
  progresoEstado: 'NO_DISPONIBLE' | 'SIN_ACTIVIDAD' | 'CON_PROGRESO'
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
    cantidadIntentos: number
    estado: 'SIN_INTENTOS' | 'EN_CURSO' | 'COMPLETADA'
    mejorPuntaje: number | null
    puntajeMaximo: number | null
    ultimoIntentoEn: string | null
  }[]
  examenFinal: {
    configurado: boolean
    titulo: string | null
    porcentajeAprobacion: number | null
    intentosPermitidos: number | null
    cantidadIntentos: number
    estado: 'NO_DISPONIBLE' | 'PENDIENTE' | 'APROBADO' | 'REPROBADO'
    mejorPuntaje: number | null
    puntajeMaximo: number | null
    mejorPorcentaje: number | null
    ultimoIntentoEn: string | null
  }
}
export type InvitacionCurso = { cursoId: string; cursoNombre: string; cursoEstado: 'BORRADOR' | 'PUBLICADO' | 'ELIMINADO'; invitacionId: string | null; codigo: string | null; enlace: string | null; estado: 'ACTIVA' | 'REVOCADA' | 'INACTIVA'; activa: boolean; creadoEn: string | null; expiraEn: string | null; version: number; cantidadInscritos: number }
export type ParticipanteCurso = { inscripcionId: string; estudianteId: string; nombre: string; email: string; estado: string; inscritoEn: string }
export type ModeloBasicoCurso = { modeloId: string; unidadNombre: string; unidadSlug: string }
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
export type InscripcionCurso = { inscripcionId: string; cursoId: string; cursoNombre: string; estado: string; inscritoEn: string; yaExistia: boolean }
export type ProgresoEstado = 'NO_DISPONIBLE' | 'SIN_ACTIVIDAD' | 'CON_PROGRESO'
export type ExamenFinalEstado = 'NO_DISPONIBLE' | 'PENDIENTE' | 'APROBADO' | 'REPROBADO'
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
  modelosAnatomicos: { modeloId: string; unidadNombre: string; unidadSlug: string; versionActivo: string; estructuras: { id: string; nombre: string }[] }[]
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
}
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
export type IntentoHistorialItem = {
  intentoId: string
  numeroIntento: number
  estado: 'INICIADO' | 'ENTREGADO'
  puntajeObtenido: number | null
  puntajeMaximo: number | null
  porcentajeObtenido: number | null
  aprobado: boolean | null
  iniciadoEn: string
  entregadoEn: string | null
}
export type EvaluacionResumenEstudiante = {
  actividadId: string
  cursoId: string | null
  cursoNombre: string | null
  titulo: string
  instrucciones: string
  modo: string
  tipoPractica: string
  cantidadPreguntas: number
  puntajeMaximo: number
  tiempoLimiteMinutos: number | null
  intentosPermitidos: number | null
  porcentajeAprobacion: number | null
  intentosUtilizados: number
  intentosRestantes: number | null
  tieneIntentoActivo: boolean
  intentoActivoId: string | null
  intentoActivoExpiraEn: string | null
  ahoraServidor: string
  estadoReal: string
  mejorPorcentaje: number | null
  puedeIniciar: boolean
  historial: IntentoHistorialItem[]
}
export type IntentoEvaluacionActivo = {
  intentoId: string
  actividadId: string
  cursoId: string | null
  titulo: string
  instrucciones: string
  modo: string
  numeroIntento: number
  intentosPermitidos: number | null
  tiempoLimiteMinutos: number | null
  iniciadoEn: string
  expiraEn: string | null
  ahoraServidor: string
  puntajeMaximo: number
  version: number
  preguntas: PreguntaMotorOut[]
  respuestasGuardadas: Record<string, string[]>
}
export type GuardarRespuestasOut = {
  intentoId: string
  version: number
  guardadoEn: string
  ahoraServidor: string
  preguntasRespondidas: number
}
export type IntentoEvaluacionResultado = {
  intentoId: string
  actividadId: string
  cursoId: string | null
  titulo: string
  modo: string
  numeroIntento: number
  intentosPermitidos: number | null
  intentosRestantes: number | null
  puntajeObtenido: number
  puntajeMaximo: number
  porcentajeObtenido: number
  porcentajeAprobacion: number | null
  aprobado: boolean | null
  mostrarSoluciones: boolean
  cerradoPorTiempo: boolean
  entregadoEn: string
  preguntas: {
    preguntaId: string
    enunciado: string
    correcta: boolean
    puntosObtenidos: number
    puntosMaximos: number
    opcionesSeleccionadasIds: string[]
    opcionesCorrectasIds: string[]
    opcionesSeleccionadasTextos?: string[]
    opcionesCorrectasTextos?: string[]
    explicacion: string | null
  }[]
}
export type PracticaUnificadaResumen = {
  cursoId: string
  cursoNombre: string
  totalPreguntas: number
  puntajeMaximo: number
  modalidades: string[]
  actividadesIncluidas: {
    actividadId: string
    titulo: string
    tipoPractica: string
    cantidadPreguntas: number
  }[]
  estado: 'SIN_INTENTOS' | 'EN_CURSO' | 'COMPLETADA'
  cantidadIntentos: number
  tieneIntentoActivo: boolean
  intentoActivoId: string | null
  preguntasRespondidasActivo: number
  ultimoIntentoEntregadoId: string | null
  mejorPuntaje: number | null
  puntajeMaximoMejor: number | null
  mejorPorcentaje: number | null
  puedeIniciar: boolean
  historial: {
    intentoId: string
    numeroIntento: number
    estado: 'INICIADO' | 'ENTREGADO'
    puntajeObtenido: number | null
    puntajeMaximo: number | null
    porcentajeObtenido: number | null
    totalPreguntas: number
    correctas: number
    iniciadoEn: string
    entregadoEn: string | null
  }[]
  historialPrevio: {
    actividadId: string
    actividadTitulo: string
    cantidadIntentos: number
    mejorPuntaje: number | null
    puntajeMaximo: number | null
    ultimoIntentoEn: string | null
  }[]
}
export type PracticaUnificadaActiva = {
  intentoId: string
  cursoId: string
  cursoNombre: string
  numeroIntento: number
  iniciadoEn: string
  puntajeMaximo: number
  totalPreguntas: number
  version: number
  preguntas: {
    preguntaId: string
    actividadId: string
    actividadTitulo: string
    ordenGlobal: number
    tipo: TipoPreguntaFuncional
    enunciado: string
    puntos: number
    seleccionMultiple: boolean
    opciones: PreguntaMotorOpcionOut[]
  }[]
  respuestasGuardadas: Record<string, string[]>
}
export type PracticaUnificadaResultado = {
  intentoId: string
  cursoId: string
  cursoNombre: string
  numeroIntento: number
  totalPreguntas: number
  correctas: number
  incorrectas: number
  puntajeObtenido: number
  puntajeMaximo: number
  porcentajeGlobal: number
  entregadoEn: string
  preguntas: {
    preguntaId: string
    actividadId: string
    actividadTitulo: string
    ordenGlobal: number
    enunciado: string
    correcta: boolean
    puntosObtenidos: number
    puntosMaximos: number
    opcionesSeleccionadasIds: string[]
    opcionesCorrectasIds: string[]
    opcionesSeleccionadasTextos?: string[]
    opcionesCorrectasTextos?: string[]
    explicacion: string | null
  }[]
}
export type CursoIn = { nombre: string; descripcion: string; duracionSemanas: number | null; seleccionesAnatomicas: SeleccionAnatomica[]; version: number }
export type SubtipoRecursoCurso = 'ARCHIVO' | 'VIDEO_YOUTUBE'
export type RecursoCurso = { id: string; cursoId: string; subtipo: SubtipoRecursoCurso; titulo: string; descripcion: string; estado: string; version: number; modeloId: string | null; modeloNombre: string | null; estructuraId: string | null; estructuraNombre: string | null; urlExterna: string | null; youtubeVideoId: string | null; nombreOriginal: string | null; mimeType: string | null; tamanoBytes: number | null; creadoEn: string; actualizadoEn: string }
export type VideoCursoIn = { titulo: string; descripcion: string; urlYoutube: string; modeloId: string | null; estructuraId: string | null; version: number }
export type ArchivoCursoMetaIn = { titulo: string; descripcion: string; modeloId: string | null; estructuraId: string | null; version: number }
export type TipoPractica = 'QUIZ' | 'VERDADERO_FALSO' | 'MIXTA'
export type TipoPreguntaFuncional = 'ALTERNATIVAS' | 'VERDADERO_FALSO'
export type PreguntaMotorOpcionIn = { texto: string; correcta: boolean }
export type PreguntaMotorIn = { tipo: TipoPreguntaFuncional; enunciado: string; explicacion: string; puntos: number; seleccionMultiple: boolean; opciones: PreguntaMotorOpcionIn[] }
export type PreguntaMotorOpcionOut = { id: string; texto: string; orden: number; correcta: boolean | null }
export type PreguntaMotorOut = { id: string; tipo: TipoPreguntaFuncional; enunciado: string; explicacion: string | null; puntos: number; orden: number; seleccionMultiple: boolean; opciones: PreguntaMotorOpcionOut[] }
export type ExamenConfigIn = { titulo: string; instrucciones: string; tiempoLimiteMinutos: number | null; intentosPermitidos: number; porcentajeAprobacion: number; version: number }
export type ExamenCurso = { id: string | null; cursoId: string; configurado: boolean; titulo: string; instrucciones: string; estado: string; tiempoLimiteMinutos: number | null; intentosPermitidos: number; porcentajeAprobacion: number; cantidadPreguntas: number; puntajeTotal: number; tieneIntentos: boolean; puedeEditar: boolean; version: number; creadoEn: string | null; actualizadoEn: string | null; preguntas: PreguntaMotorOut[] }
export type PracticaEstructura = { id: string; nombre: string }
export type PracticaOpcion = { id: string; texto: string; orden: number; correcta: boolean }
export type PracticaPregunta = { id: string; tipo: TipoPreguntaFuncional; enunciado: string; explicacion: string; puntos: number; orden: number; seleccionMultiple: boolean; opciones: PracticaOpcion[] }
export type PracticaCurso = { id: string; cursoId: string; titulo: string; descripcion: string; tipoPractica: TipoPractica; modo: string; estado: string; orden: number; version: number; modeloId: string | null; modeloNombre: string | null; modeloSlug: string | null; estructuras: PracticaEstructura[]; cantidadPreguntas: number; exclusivaDelCurso: boolean; compartida: boolean; cantidadCursosVinculados: number; tieneIntentos: boolean; puedeEditar: boolean; puedeEliminar: boolean; creadoEn: string; actualizadoEn: string; agregadoEn: string; preguntas: PracticaPregunta[] }
export type PracticaOpcionIn = { texto: string; correcta: boolean }
export type PracticaPreguntaIn = { tipo: TipoPreguntaFuncional; enunciado: string; explicacion: string; puntos: number; seleccionMultiple: boolean; opciones: PracticaOpcionIn[] }
export type PracticaCursoIn = { titulo: string; descripcion: string; tipoPractica: TipoPractica; modeloId: string | null; estructuraIds: string[]; orden: number | null; version: number; preguntas: PracticaPreguntaIn[] }
export type ActividadDisponible = { id: string; titulo: string; descripcion: string; tipoPractica: TipoPractica; modo: string; estado: string; modeloId: string | null; modeloNombre: string | null; modeloSlug: string | null; cantidadPreguntas: number; cantidadEstructuras: number; cantidadCursosVinculados: number; compatibleConCurso: boolean; motivoIncompatibilidad: string | null; actualizadoEn: string }
export type CatalogoAnatomia = { unidades: { id: string; nombre: string; slug: string; modelos: { id: string; versionActivo: string; estado: string; revision: string; autor: string; licencia: string; estructuras: { id: string; meshKey: string; nombre: string; orden: number }[] }[] }[] }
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
  urlExterna: string
  youtubeVideoId: string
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
}
export type Problema = { detail?: string; fieldErrors?: { field: string; message: string }[] }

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

export const EVENTO_SESION_EXPIRADA = 'anatomix:sesion-expirada'
let csrf: { headerName: string; token: string } | null = null

export class ApiError extends Error {
  constructor(public status: number, public problema: Problema) {
    super(problema.detail || `Error HTTP ${status}`)
  }
}

export async function api<T>(ruta: string, init: RequestInit = {}): Promise<T> {
  const metodo = init.method?.toUpperCase() || 'GET'
  if (!['GET', 'HEAD'].includes(metodo) && !csrf) {
    const res = await fetch('/api/auth/csrf', { credentials: 'same-origin' })
    if (!res.ok) throw new ApiError(res.status, { detail: 'No se pudo preparar la solicitud segura.' })
    csrf = await res.json() as { headerName: string; token: string }
  }
  const headers = new Headers(init.headers)
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json')
  if (csrf && !['GET', 'HEAD'].includes(metodo)) headers.set(csrf.headerName, csrf.token)
  const res = await fetch(ruta, { ...init, headers, credentials: 'same-origin' }).catch(() => {
    throw new ApiError(0, { detail: 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo nuevamente.' })
  })
  if (!res.ok) {
    const problema = await res.json().catch(() => ({})) as Problema
    // 401 real en una solicitud autenticada: la sesión ya no es válida. 403 conserva la sesión (operación prohibida).
    if (res.status === 401 && !['/api/auth/login', '/api/auth/registro', '/api/auth/csrf', '/api/auth/me'].includes(ruta)) {
      csrf = null
      dispatchEvent(new CustomEvent(EVENTO_SESION_EXPIRADA))
    }
    if (res.status === 403 && JSON.stringify(problema).includes('CSRF_INVALIDO')) csrf = null
    if (res.status >= 500 && location.pathname !== '/500') {
      history.pushState(null, '', '/500')
      dispatchEvent(new PopStateEvent('popstate'))
    }
    throw new ApiError(res.status, problema)
  }
  if (metodo === 'POST' && ['/api/auth/login', '/api/auth/logout'].includes(ruta)) csrf = null
  return res.status === 204 ? undefined as T : await res.json() as T
}

export function borrarCsrf() { csrf = null }

export type TipoPractica = 'QUIZ' | 'VERDADERO_FALSO' | 'MIXTA'
export type TipoPreguntaFuncional = 'ALTERNATIVAS' | 'VERDADERO_FALSO'

export type Opcion = {
  id: string
  texto: string
  orden: number
  correcta: boolean | null
}

export type Pregunta = {
  id: string
  tipo?: TipoPreguntaFuncional
  enunciado: string
  explicacion: string | null
  puntos: number
  orden: number
  seleccionMultiple?: boolean
  opciones: Opcion[]
}

export type ActividadEstructura = {
  id: string
  nombre: string
}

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

export type ActividadCursoAsociado = {
  id: string
  nombre: string
  estado: string
}

export type ActividadCursosAsociados = {
  totalCursos: number
  cursosNoVisibles: number
  conResultados: boolean
  cursos: ActividadCursoAsociado[]
}

export type OpcionIn = {
  texto: string
  correcta: boolean
}

export type PreguntaIn = {
  tipo?: TipoPreguntaFuncional
  enunciado: string
  explicacion: string
  puntos: number
  seleccionMultiple?: boolean
  opciones: OpcionIn[]
}

export type ActividadIn = {
  titulo: string
  descripcion: string
  tipoPractica?: TipoPractica
  modeloId?: string | null
  estructuraIds?: string[]
  version: number
  preguntas: PreguntaIn[]
}

export type Resultado = {
  id: string
  puntaje: number
  maximo: number
  respuestas: {
    preguntaId: string
    correcta: boolean
    puntos: number
    opcionCorrectaId: string
    explicacion: string
  }[]
}

export type PreguntaMotorOpcionIn = {
  texto: string
  correcta: boolean
}

export type PreguntaMotorIn = {
  tipo: TipoPreguntaFuncional
  enunciado: string
  explicacion: string
  puntos: number
  seleccionMultiple: boolean
  opciones: PreguntaMotorOpcionIn[]
}

export type PreguntaMotorOpcionOut = {
  id: string
  texto: string
  orden: number
  correcta: boolean | null
}

export type PreguntaMotorOut = {
  id: string
  tipo: TipoPreguntaFuncional
  enunciado: string
  explicacion: string | null
  puntos: number
  orden: number
  seleccionMultiple: boolean
  cantidadRespuestasCorrectas?: number
  opciones: PreguntaMotorOpcionOut[]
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

export type ComprobarPreguntaPracticaOut = {
  preguntaId: string
  correcta: boolean
  parcialmenteCorrecta: boolean
  puntosObtenidos: number
  puntosMaximos: number
  opcionesSeleccionadasIds: string[]
  opcionesCorrectasIds: string[]
  opcionesCorrectasTextos: string[]
  explicacion: string | null
  version: number
  guardadoEn: string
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
    cantidadRespuestasCorrectas?: number
    opciones: PreguntaMotorOpcionOut[]
  }[]
  respuestasGuardadas: Record<string, string[]>
  comprobadas?: Record<string, ComprobarPreguntaPracticaOut>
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

export type ExamenConfigIn = {
  titulo: string
  instrucciones: string
  tiempoLimiteMinutos: number | null
  intentosPermitidos: number
  porcentajeAprobacion: number
  version: number
}

export type ExamenCurso = {
  id: string | null
  cursoId: string
  configurado: boolean
  titulo: string
  instrucciones: string
  estado: string
  tiempoLimiteMinutos: number | null
  intentosPermitidos: number
  porcentajeAprobacion: number
  cantidadPreguntas: number
  puntajeTotal: number
  tieneIntentos: boolean
  puedeEditar: boolean
  version: number
  creadoEn: string | null
  actualizadoEn: string | null
  preguntas: PreguntaMotorOut[]
}

export type PracticaEstructura = {
  id: string
  nombre: string
}

export type PracticaOpcion = {
  id: string
  texto: string
  orden: number
  correcta: boolean
}

export type PracticaPregunta = {
  id: string
  tipo: TipoPreguntaFuncional
  enunciado: string
  explicacion: string
  puntos: number
  orden: number
  seleccionMultiple: boolean
  opciones: PracticaOpcion[]
}

export type PracticaCurso = {
  id: string
  cursoId: string
  titulo: string
  descripcion: string
  tipoPractica: TipoPractica
  modo: string
  estado: string
  orden: number
  version: number
  modeloId: string | null
  modeloNombre: string | null
  modeloSlug: string | null
  estructuras: PracticaEstructura[]
  cantidadPreguntas: number
  preguntasObjetivo?: number | null
  origenIncorporacion?: 'CREADA' | 'VINCULADA' | 'COPIA'
  disponibleBiblioteca?: boolean
  exclusivaDelCurso: boolean
  compartida: boolean
  cantidadCursosVinculados: number
  tieneIntentos: boolean
  puedeEditar: boolean
  puedeEliminar: boolean
  creadoEn: string
  actualizadoEn: string
  agregadoEn: string
  preguntas: PracticaPregunta[]
}

export type PracticaOpcionIn = {
  texto: string
  correcta: boolean
}

export type PracticaPreguntaIn = {
  tipo: TipoPreguntaFuncional
  enunciado: string
  explicacion: string
  puntos: number
  seleccionMultiple: boolean
  opciones: PracticaOpcionIn[]
}

export type PracticaCursoIn = {
  titulo: string
  descripcion: string
  tipoPractica: TipoPractica
  modeloId: string | null
  estructuraIds: string[]
  orden: number | null
  version: number
  preguntas: PracticaPreguntaIn[]
  preguntasObjetivo?: number
}

export type ActividadDisponible = {
  id: string
  titulo: string
  descripcion: string
  tipoPractica: TipoPractica
  modo: string
  estado: string
  modeloId: string | null
  modeloNombre: string | null
  modeloSlug: string | null
  cantidadPreguntas: number
  preguntasObjetivo?: number | null
  cantidadEstructuras: number
  cantidadCursosVinculados: number
  compatibleConCurso: boolean
  motivoIncompatibilidad: string | null
  actualizadoEn: string
}

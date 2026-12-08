import type {
  PracticaPregunta,
  PreguntaMotorIn,
  PreguntaMotorOut,
  TipoPractica,
  TipoPreguntaFuncional,
} from '../../../lib/api'

/** Registro extensible de las ocho modalidades del selector de ANATOMIX. */
export type ModalidadPreguntaId =
  | 'ALTERNATIVAS'
  | 'VERDADERO_FALSO'
  | 'COMPLETAR_ESPACIOS'
  | 'ORDENAR_SECUENCIA'
  | 'RELACIONAR_CONCEPTOS'
  | 'IDENTIFICACION_3D'
  | 'ETIQUETADO_ANATOMICO'
  | 'CLASIFICACION'

export type ModalidadPreguntaMeta = {
  id: ModalidadPreguntaId
  nombre: string
  descripcion: string
  tituloModal: string
  subtituloModal: string
  habilitada: boolean
  tono: 'violeta' | 'cian'
}

/** Orden exacto 4×2 según referencia visual; en EVA2 solo ALTERNATIVAS y VERDADERO_FALSO están habilitadas. */
export const MODALIDADES_PREGUNTA: readonly ModalidadPreguntaMeta[] = [
  {
    id: 'ALTERNATIVAS',
    nombre: 'Alternativas',
    descripcion: 'Una o varias respuestas.',
    tituloModal: 'Selección de alternativas',
    subtituloModal: 'Configura una pregunta de opción múltiple.',
    habilitada: true,
    tono: 'violeta',
  },
  {
    id: 'VERDADERO_FALSO',
    nombre: 'Verdadero / Falso',
    descripcion: 'Evalúa una afirmación.',
    tituloModal: 'Verdadero / Falso',
    subtituloModal: 'Configura una pregunta de verdadero o falso.',
    habilitada: true,
    tono: 'cian',
  },
  {
    id: 'COMPLETAR_ESPACIOS',
    nombre: 'Completar espacios',
    descripcion: 'Rellena los espacios.',
    tituloModal: 'Completar espacios',
    subtituloModal: 'Configura una pregunta para rellenar espacios.',
    habilitada: false,
    tono: 'violeta',
  },
  {
    id: 'ORDENAR_SECUENCIA',
    nombre: 'Ordenar secuencia',
    descripcion: 'Organiza los elementos.',
    tituloModal: 'Ordenar secuencia',
    subtituloModal: 'Configura una pregunta de ordenamiento.',
    habilitada: false,
    tono: 'cian',
  },
  {
    id: 'RELACIONAR_CONCEPTOS',
    nombre: 'Relacionar conceptos',
    descripcion: 'Une cada pareja.',
    tituloModal: 'Relacionar conceptos',
    subtituloModal: 'Configura una pregunta de correspondencia.',
    habilitada: false,
    tono: 'cian',
  },
  {
    id: 'IDENTIFICACION_3D',
    nombre: 'Identificación 3D',
    descripcion: 'Selecciona una estructura.',
    tituloModal: 'Identificación 3D',
    subtituloModal: 'Configura una pregunta de selección en el modelo 3D.',
    habilitada: false,
    tono: 'violeta',
  },
  {
    id: 'ETIQUETADO_ANATOMICO',
    nombre: 'Etiquetado anatómico',
    descripcion: 'Ubica las etiquetas.',
    tituloModal: 'Etiquetado anatómico',
    subtituloModal: 'Configura una pregunta de etiquetado en una imagen.',
    habilitada: false,
    tono: 'cian',
  },
  {
    id: 'CLASIFICACION',
    nombre: 'Clasificación',
    descripcion: 'Agrupa los elementos.',
    tituloModal: 'Clasificación',
    subtituloModal: 'Configura una pregunta de agrupación por categorías.',
    habilitada: false,
    tono: 'violeta',
  },
] as const

export function esModalidadFuncional(id: ModalidadPreguntaId): id is TipoPreguntaFuncional {
  return id === 'ALTERNATIVAS' || id === 'VERDADERO_FALSO'
}

export function metaDeModalidad(id: ModalidadPreguntaId): ModalidadPreguntaMeta {
  return MODALIDADES_PREGUNTA.find(m => m.id === id) ?? MODALIDADES_PREGUNTA[0]
}

export type OpcionBorrador = {
  id?: string
  clave: string
  texto: string
  correcta: boolean
}

export type PreguntaBorrador = {
  id?: string
  clave: string
  tipo: TipoPreguntaFuncional
  enunciado: string
  explicacion: string
  puntos: number
  seleccionMultiple: boolean
  opciones: OpcionBorrador[]
}

let contadorClaves = 0
export function generarClaveLocal(prefijo = 'item'): string {
  contadorClaves += 1
  return `${prefijo}-${contadorClaves}`
}

export function crearPreguntaBorradorVacia(tipo: TipoPreguntaFuncional): PreguntaBorrador {
  if (tipo === 'VERDADERO_FALSO') {
    return {
      clave: generarClaveLocal('preg'),
      tipo: 'VERDADERO_FALSO',
      enunciado: '',
      explicacion: '',
      puntos: 1,
      seleccionMultiple: false,
      opciones: [
        { clave: generarClaveLocal('op'), texto: 'Verdadero', correcta: true },
        { clave: generarClaveLocal('op'), texto: 'Falso', correcta: false },
      ],
    }
  }
  return {
    clave: generarClaveLocal('preg'),
    tipo: 'ALTERNATIVAS',
    enunciado: '',
    explicacion: '',
    puntos: 2,
    seleccionMultiple: false,
    opciones: [
      { clave: generarClaveLocal('op'), texto: '', correcta: true },
      { clave: generarClaveLocal('op'), texto: '', correcta: false },
      { clave: generarClaveLocal('op'), texto: '', correcta: false },
      { clave: generarClaveLocal('op'), texto: '', correcta: false },
    ],
  }
}

export function borradorDesdePreguntaMotor(p: PreguntaMotorOut): PreguntaBorrador {
  const tipo: TipoPreguntaFuncional = p.tipo === 'VERDADERO_FALSO' ? 'VERDADERO_FALSO' : 'ALTERNATIVAS'
  return {
    id: p.id,
    clave: generarClaveLocal('preg'),
    tipo,
    enunciado: p.enunciado,
    explicacion: p.explicacion ?? '',
    puntos: Number(p.puntos),
    seleccionMultiple: tipo === 'ALTERNATIVAS' && Boolean(p.seleccionMultiple),
    opciones: p.opciones.map(o => ({
      id: o.id,
      clave: generarClaveLocal('op'),
      texto: o.texto,
      correcta: Boolean(o.correcta),
    })),
  }
}

export function borradorDesdePracticaPregunta(p: PracticaPregunta, tipoFallback: TipoPractica): PreguntaBorrador {
  const tipo: TipoPreguntaFuncional = p.tipo === 'VERDADERO_FALSO' || (!p.tipo && tipoFallback === 'VERDADERO_FALSO')
    ? 'VERDADERO_FALSO'
    : 'ALTERNATIVAS'
  return {
    id: p.id,
    clave: generarClaveLocal('preg'),
    tipo,
    enunciado: p.enunciado,
    explicacion: p.explicacion ?? '',
    puntos: Number(p.puntos),
    seleccionMultiple: tipo === 'ALTERNATIVAS' && Boolean(p.seleccionMultiple),
    opciones: p.opciones.map(o => ({
      id: o.id,
      clave: generarClaveLocal('op'),
      texto: o.texto,
      correcta: Boolean(o.correcta),
    })),
  }
}

export function borradorAPreguntaMotorIn(b: PreguntaBorrador): PreguntaMotorIn {
  const tipo = b.tipo
  const opciones = tipo === 'VERDADERO_FALSO'
    ? [
        { texto: 'Verdadero', correcta: Boolean(b.opciones[0]?.correcta) },
        { texto: 'Falso', correcta: !b.opciones[0]?.correcta },
      ]
    : b.opciones.map(o => ({ texto: o.texto.trim(), correcta: Boolean(o.correcta) }))
  return {
    tipo,
    enunciado: b.enunciado.trim(),
    explicacion: b.explicacion.trim(),
    puntos: Math.round(Number(b.puntos) * 100) / 100,
    seleccionMultiple: tipo === 'ALTERNATIVAS' && b.seleccionMultiple,
    opciones,
  }
}

export function derivarTipoPracticaDesdePreguntas(preguntas: PreguntaBorrador[]): TipoPractica {
  if (preguntas.length === 0) return 'QUIZ'
  const tieneAlt = preguntas.some(p => p.tipo === 'ALTERNATIVAS')
  const tieneVf = preguntas.some(p => p.tipo === 'VERDADERO_FALSO')
  if (tieneAlt && tieneVf) return 'MIXTA'
  if (tieneVf) return 'VERDADERO_FALSO'
  return 'QUIZ'
}

export type ErroresPreguntaForm = {
  enunciado?: string
  puntos?: string
  explicacion?: string
  opciones?: string
  opcionesPorIndice: Record<number, string>
}

export function validarPreguntaBorrador(
  tipo: TipoPreguntaFuncional,
  enunciado: string,
  puntosTexto: string,
  explicacion: string,
  seleccionMultiple: boolean,
  opciones: OpcionBorrador[],
): { valido: boolean; errores: ErroresPreguntaForm; puntosNum: number } {
  const errores: ErroresPreguntaForm = { opcionesPorIndice: {} }
  const enun = enunciado.trim()
  const expl = explicacion.trim()
  const pts = Number(puntosTexto)

  if (!enun) errores.enunciado = 'Ingresa el enunciado de la pregunta.'
  else if (enun.length > 1000) errores.enunciado = 'El enunciado no puede superar 1000 caracteres.'

  if (!Number.isFinite(pts) || pts < 0.01 || pts > 999999) {
    errores.puntos = 'Usa un puntaje mayor que cero.'
  }

  if (expl.length > 2000) {
    errores.explicacion = 'La retroalimentación no puede superar 2000 caracteres.'
  }

  if (tipo === 'VERDADERO_FALSO') {
    const correctas = opciones.filter(o => o.correcta).length
    if (correctas !== 1) {
      errores.opciones = 'Selecciona si la respuesta correcta es Verdadero o Falso.'
    }
  } else {
    if (opciones.length < 2 || opciones.length > 6) {
      errores.opciones = 'Cada pregunta requiere entre 2 y 6 alternativas.'
    }
    const vistos = new Set<string>()
    let correctas = 0
    opciones.forEach((o, idx) => {
      const txt = o.texto.trim()
      if (o.correcta) correctas += 1
      if (!txt) {
        errores.opcionesPorIndice[idx] = 'Completa esta alternativa.'
      } else if (txt.length > 500) {
        errores.opcionesPorIndice[idx] = 'Usa hasta 500 caracteres.'
      } else {
        const norm = txt.toLowerCase()
        if (vistos.has(norm)) {
          errores.opcionesPorIndice[idx] = 'Alternativa repetida.'
        } else {
          vistos.add(norm)
        }
      }
    })
    if (seleccionMultiple) {
      if (correctas < 1) {
        errores.opciones = 'Marca al menos una alternativa correcta.'
      }
    } else if (correctas !== 1) {
      errores.opciones = 'Marca una alternativa correcta.'
    }
  }

  const hayErrores = Boolean(
    errores.enunciado
    || errores.puntos
    || errores.explicacion
    || errores.opciones
    || Object.keys(errores.opcionesPorIndice).length > 0,
  )
  return { valido: !hayErrores, errores, puntosNum: Number.isFinite(pts) ? Math.round(pts * 100) / 100 : 1 }
}

export type ResultadoVistaPreviaLocal = {
  correcta: boolean
  parcial: boolean
  aciertos: number
  totalCorrectas: number
  puntosObtenidos: number
}

/** Evaluación determinista únicamente para la vista previa interactiva local (no persiste intentos ni notas). */
export function evaluarVistaPreviaLocal(
  opciones: { clave: string; correcta: boolean }[],
  seleccionadas: string[],
  puntos = 1,
  seleccionMultiple = false,
): ResultadoVistaPreviaLocal {
  const correctasSet = new Set(opciones.filter(o => o.correcta).map(o => o.clave))
  const elegidas = [...new Set(seleccionadas)]
  const aciertos = elegidas.filter(clave => correctasSet.has(clave)).length
  const totalCorrectas = correctasSet.size
  const exacta = totalCorrectas > 0 && elegidas.length === totalCorrectas && aciertos === totalCorrectas
  if (exacta) {
    return { correcta: true, parcial: false, aciertos, totalCorrectas, puntosObtenidos: Math.round(puntos * 100) / 100 }
  }
  if (seleccionMultiple && totalCorrectas > 0 && aciertos > 0) {
    const puntosObtenidos = Math.round(((puntos * aciertos) / totalCorrectas) * 100) / 100
    return { correcta: false, parcial: puntosObtenidos > 0, aciertos, totalCorrectas, puntosObtenidos }
  }
  return { correcta: false, parcial: false, aciertos, totalCorrectas, puntosObtenidos: 0 }
}

export function etiquetaModalidadCorta(tipo: TipoPreguntaFuncional, seleccionMultiple: boolean): string {
  if (tipo === 'VERDADERO_FALSO') return 'Verdadero / Falso'
  return seleccionMultiple ? 'Alternativas · Múltiple' : 'Alternativas'
}

export function formatearPuntos(puntos: number): string {
  const redondeado = Math.round(Number(puntos) * 100) / 100
  const texto = Number.isInteger(redondeado) ? String(redondeado) : String(redondeado).replace('.', ',')
  return `${texto} ${redondeado === 1 ? 'pto' : 'pts'}`
}

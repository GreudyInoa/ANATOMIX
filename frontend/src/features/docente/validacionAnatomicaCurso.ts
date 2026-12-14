import type { PracticaCurso, SeleccionAnatomica } from '../../lib/api'
import type { ItemCatalogo } from './AnatomiaCurso'

export type ModeloPendiente = {
  modeloId: string
  nombre: string
}

export type PracticaIncompleta = {
  modeloId: string
  nombre: string
  actual: number
  objetivo: number
}

export type ResultadoValidacionPracticas =
  | { valida: true; faltantes: []; incompletas: [] }
  | {
      valida: false
      pasoDestino: 2 | 4
      mensaje: string
      faltantes: ModeloPendiente[]
      incompletas: PracticaIncompleta[]
    }

function unirListaNatural(nombres: string[]): string {
  if (nombres.length === 0) return ''
  if (nombres.length === 1) return nombres[0]
  if (nombres.length === 2) return `${nombres[0]} y ${nombres[1]}`
  return `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`
}

function nombreModelo(
  modeloId: string,
  itemsCatalogo: ItemCatalogo[],
  practica?: PracticaCurso,
): string {
  const desdeCatalogo = itemsCatalogo.find(item => item.modeloId === modeloId)?.nombre?.trim()
  if (desdeCatalogo) return desdeCatalogo
  const desdePractica = practica?.modeloNombre?.trim()
  if (desdePractica) return desdePractica
  return 'modelo anatómico'
}

export function evaluarRequisitosPracticas(
  selecciones: SeleccionAnatomica[],
  practicas: PracticaCurso[],
  itemsCatalogo: ItemCatalogo[],
): ResultadoValidacionPracticas {
  if (selecciones.length === 0) {
    return {
      valida: false,
      pasoDestino: 2,
      mensaje: 'Selecciona al menos un modelo anatómico antes de continuar.',
      faltantes: [],
      incompletas: [],
    }
  }

  if (practicas.length === 0) {
    return {
      valida: false,
      pasoDestino: 4,
      mensaje: 'Añade la práctica del curso (entre 1 y 20 preguntas) antes de continuar.',
      faltantes: selecciones.map(s => ({ modeloId: s.modeloId, nombre: nombreModelo(s.modeloId, itemsCatalogo) })),
      incompletas: [],
    }
  }

  const modelosPermitidos = new Set(selecciones.map(s => s.modeloId))
  const practicasAjenas = practicas.some(p => !p.modeloId || !modelosPermitidos.has(p.modeloId))
  if (practicasAjenas) {
    return {
      valida: false,
      pasoDestino: 4,
      mensaje: 'Revisa las prácticas asociadas a los modelos anatómicos del curso.',
      faltantes: [],
      incompletas: [],
    }
  }

  const incompletas: PracticaIncompleta[] = []
  let totalPreguntas = 0

  for (const practica of practicas) {
    const objetivo = practica.preguntasObjetivo ?? 20
    totalPreguntas += practica.cantidadPreguntas
    if (practica.cantidadPreguntas !== objetivo) {
      incompletas.push({
        modeloId: practica.modeloId ?? '',
        nombre: nombreModelo(practica.modeloId ?? '', itemsCatalogo, practica),
        actual: practica.cantidadPreguntas,
        objetivo,
      })
    }
  }

  if (incompletas.length === 1) {
    const p = incompletas[0]
    return {
      valida: false,
      pasoDestino: 4,
      mensaje: `Completa la práctica de ${p.nombre} (${p.actual}/${p.objetivo} preguntas) antes de continuar.`,
      faltantes: [],
      incompletas,
    }
  }

  if (incompletas.length > 1) {
    return {
      valida: false,
      pasoDestino: 4,
      mensaje: `Completa las preguntas pendientes en ${unirListaNatural(incompletas.map(p => p.nombre))}.`,
      faltantes: [],
      incompletas,
    }
  }

  if (totalPreguntas < 1 || totalPreguntas > 20) {
    return {
      valida: false,
      pasoDestino: 4,
      mensaje: `La práctica del curso debe tener entre 1 y 20 preguntas en total (actuales: ${totalPreguntas}).`,
      faltantes: [],
      incompletas: [],
    }
  }

  return { valida: true, faltantes: [], incompletas: [] }
}

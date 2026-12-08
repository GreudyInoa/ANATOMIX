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

  const faltantes: ModeloPendiente[] = []
  const incompletas: PracticaIncompleta[] = []

  for (const seleccion of selecciones) {
    const practica = practicas.find(item => item.modeloId === seleccion.modeloId)
    const nombre = nombreModelo(seleccion.modeloId, itemsCatalogo, practica)
    if (!practica) {
      faltantes.push({ modeloId: seleccion.modeloId, nombre })
      continue
    }
    const objetivo = practica.preguntasObjetivo ?? 20
    if (practica.cantidadPreguntas !== objetivo) {
      incompletas.push({
        modeloId: seleccion.modeloId,
        nombre,
        actual: practica.cantidadPreguntas,
        objetivo,
      })
    }
  }

  if (faltantes.length === 1 && incompletas.length === 0) {
    return {
      valida: false,
      pasoDestino: 4,
      mensaje: `Añade la práctica de ${faltantes[0].nombre} antes de continuar.`,
      faltantes,
      incompletas,
    }
  }

  if (faltantes.length > 1) {
    return {
      valida: false,
      pasoDestino: 4,
      mensaje: `Faltan las prácticas de ${unirListaNatural(faltantes.map(m => m.nombre))}.`,
      faltantes,
      incompletas,
    }
  }

  if (incompletas.length === 1 && faltantes.length === 0) {
    const p = incompletas[0]
    return {
      valida: false,
      pasoDestino: 4,
      mensaje: `Completa la práctica de ${p.nombre} (${p.actual}/${p.objetivo} preguntas) antes de continuar.`,
      faltantes,
      incompletas,
    }
  }

  if (incompletas.length > 0 || faltantes.length > 0) {
    const partes: string[] = []
    if (faltantes.length > 0) {
      partes.push(`falta la práctica de ${unirListaNatural(faltantes.map(m => m.nombre))}`)
    }
    if (incompletas.length > 0) {
      partes.push(`faltan preguntas en ${unirListaNatural(incompletas.map(p => p.nombre))}`)
    }
    return {
      valida: false,
      pasoDestino: 4,
      mensaje: `Completa las prácticas pendientes: ${partes.join(' y ')}.`,
      faltantes,
      incompletas,
    }
  }

  const modelosPermitidos = new Set(selecciones.map(s => s.modeloId))
  const practicasAjenas = practicas.some(p => !p.modeloId || !modelosPermitidos.has(p.modeloId))
  if (practicasAjenas || practicas.length !== selecciones.length) {
    return {
      valida: false,
      pasoDestino: 4,
      mensaje: 'Revisa las prácticas asociadas a los modelos anatómicos del curso.',
      faltantes: [],
      incompletas: [],
    }
  }

  return { valida: true, faltantes: [], incompletas: [] }
}

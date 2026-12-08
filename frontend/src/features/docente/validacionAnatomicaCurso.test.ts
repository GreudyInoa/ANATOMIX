import { describe, expect, it } from 'vitest'
import type { PracticaCurso } from '../../lib/api'
import type { ItemCatalogo } from './AnatomiaCurso'
import { evaluarRequisitosPracticas } from './validacionAnatomicaCurso'

const catalogoMultiOrgano: ItemCatalogo[] = [
  { clave: 'corazon', modeloId: 'mod-corazon', nombre: 'Corazón', slug: 'corazon', sistema: 'Cardiovascular', imagen: '/c.webp', disponible: true, estructuras: [] },
  { clave: 'pulmones', modeloId: 'mod-pulmones', nombre: 'Pulmones', slug: 'pulmones', sistema: 'Respiratorio', imagen: '/p.webp', disponible: true, estructuras: [] },
  { clave: 'craneo', modeloId: 'mod-craneo', nombre: 'Cráneo', slug: 'craneo', sistema: 'Esquelético', imagen: '/k.webp', disponible: true, estructuras: [] },
]

function practicaDe(modeloId: string, modeloNombre: string, actual: number, objetivo: number): PracticaCurso {
  return {
    id: `p-${modeloId}`, cursoId: 'curso-1', titulo: `Práctica de ${modeloNombre}`, descripcion: 'Desc',
    tipoPractica: 'QUIZ', modo: 'CURSO', estado: 'BORRADOR', orden: 0, version: 1,
    modeloId, modeloNombre, modeloSlug: modeloId, estructuras: [],
    cantidadPreguntas: actual, preguntasObjetivo: objetivo,
    origenIncorporacion: 'CREADA', disponibleBiblioteca: true,
    exclusivaDelCurso: true, compartida: false, cantidadCursosVinculados: 1,
    tieneIntentos: false, puedeEditar: true, puedeEliminar: true,
    creadoEn: '2026-12-06T00:00:00Z', actualizadoEn: '2026-12-06T00:00:00Z', agregadoEn: '2026-12-06T00:00:00Z',
    preguntas: [],
  }
}

describe('evaluarRequisitosPracticas (escalabilidad anatómica multi-órgano)', () => {
  it('detecta falta de modelos anatómicos y dirige al paso 2', () => {
    const res = evaluarRequisitosPracticas([], [], catalogoMultiOrgano)
    expect(res.valida).toBe(false)
    if (!res.valida) {
      expect(res.pasoDestino).toBe(2)
      expect(res.mensaje).toContain('modelo anatómico')
    }
  })

  it('funciona con un órgano distinto al ojo humano (Corazón) faltante, incompleto y completo', () => {
    const sel = [{ modeloId: 'mod-corazon', estructuraIds: [] }]

    const faltante = evaluarRequisitosPracticas(sel, [], catalogoMultiOrgano)
    expect(faltante.valida).toBe(false)
    if (!faltante.valida) expect(faltante.mensaje).toBe('Añade la práctica de Corazón antes de continuar.')

    const incompleta = evaluarRequisitosPracticas(sel, [practicaDe('mod-corazon', 'Corazón', 8, 15)], catalogoMultiOrgano)
    expect(incompleta.valida).toBe(false)
    if (!incompleta.valida) expect(incompleta.mensaje).toBe('Completa la práctica de Corazón (8/15 preguntas) antes de continuar.')

    const completa = evaluarRequisitosPracticas(sel, [practicaDe('mod-corazon', 'Corazón', 15, 15)], catalogoMultiOrgano)
    expect(completa.valida).toBe(true)
  })

  it('adapta dinámicamente mensajes para cursos con múltiples órganos y recalcula al agregar/retirar', () => {
    const selecciones = [
      { modeloId: 'mod-corazon', estructuraIds: [] },
      { modeloId: 'mod-pulmones', estructuraIds: [] },
      { modeloId: 'mod-craneo', estructuraIds: [] },
    ]

    const todosFaltan = evaluarRequisitosPracticas(selecciones, [], catalogoMultiOrgano)
    expect(todosFaltan.valida).toBe(false)
    if (!todosFaltan.valida) {
      expect(todosFaltan.faltantes.map(f => f.nombre)).toEqual(['Corazón', 'Pulmones', 'Cráneo'])
      expect(todosFaltan.mensaje).toBe('Faltan las prácticas de Corazón, Pulmones y Cráneo.')
    }

    // Al incorporar Corazón completo y Pulmones incompleto, falta Cráneo + faltan preguntas en Pulmones
    const parcial = evaluarRequisitosPracticas(
      selecciones,
      [
        practicaDe('mod-corazon', 'Corazón', 10, 10),
        practicaDe('mod-pulmones', 'Pulmones', 4, 10),
      ],
      catalogoMultiOrgano,
    )
    expect(parcial.valida).toBe(false)
    if (!parcial.valida) {
      expect(parcial.mensaje).toContain('Cráneo')
      expect(parcial.mensaje).toContain('Pulmones')
    }

    // Al completar los tres órganos, la validación se aprueba
    const completo = evaluarRequisitosPracticas(
      selecciones,
      [
        practicaDe('mod-corazon', 'Corazón', 10, 10),
        practicaDe('mod-pulmones', 'Pulmones', 10, 10),
        practicaDe('mod-craneo', 'Cráneo', 12, 12),
      ],
      catalogoMultiOrgano,
    )
    expect(completo.valida).toBe(true)

    // Al retirar Pulmones del curso, vuelve a exigir únicamente Pulmones
    const trasRetiro = evaluarRequisitosPracticas(
      selecciones,
      [
        practicaDe('mod-corazon', 'Corazón', 10, 10),
        practicaDe('mod-craneo', 'Cráneo', 12, 12),
      ],
      catalogoMultiOrgano,
    )
    expect(trasRetiro.valida).toBe(false)
    if (!trasRetiro.valida) expect(trasRetiro.mensaje).toBe('Añade la práctica de Pulmones antes de continuar.')
  })
})

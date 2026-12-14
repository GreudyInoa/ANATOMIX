import { describe, expect, it } from 'vitest'
import type { PracticaCurso } from '../../lib/api'
import type { ItemCatalogo } from './AnatomiaCurso'
import { evaluarRequisitosPracticas } from './validacionAnatomicaCurso'

const catalogoMultiOrgano: ItemCatalogo[] = [
  { clave: 'corazon', modeloId: 'mod-corazon', nombre: 'Corazón', slug: 'corazon', sistema: 'Cardiovascular', imagen: '/c.webp', disponible: true, estructuras: [] },
  { clave: 'pulmones', modeloId: 'mod-pulmones', nombre: 'Pulmones', slug: 'pulmones', sistema: 'Respiratorio', imagen: '/p.webp', disponible: true, estructuras: [] },
  { clave: 'craneo', modeloId: 'mod-craneo', nombre: 'Cráneo', slug: 'craneo', sistema: 'Esquelético', imagen: '/k.webp', disponible: true, estructuras: [] },
]

function practicaDe(modeloId: string, modeloNombre: string, actual: number, objetivo: number, tipoPractica: PracticaCurso['tipoPractica'] = 'QUIZ'): PracticaCurso {
  return {
    id: `p-${modeloId}-${actual}`, cursoId: 'curso-1', titulo: `Práctica de ${modeloNombre}`, descripcion: 'Desc',
    tipoPractica, modo: 'CURSO', estado: 'BORRADOR', orden: 0, version: 1,
    modeloId, modeloNombre, modeloSlug: modeloId, estructuras: [],
    cantidadPreguntas: actual, preguntasObjetivo: objetivo,
    origenIncorporacion: 'CREADA', disponibleBiblioteca: true,
    exclusivaDelCurso: true, compartida: false, cantidadCursosVinculados: 1,
    tieneIntentos: false, puedeEditar: true, puedeEliminar: true,
    creadoEn: '2026-12-06T00:00:00Z', actualizadoEn: '2026-12-06T00:00:00Z', agregadoEn: '2026-12-06T00:00:00Z',
    preguntas: [],
  }
}

describe('evaluarRequisitosPracticas (regla unificada 079.10.5.3)', () => {
  it('detecta falta de modelos anatómicos y dirige al paso 2', () => {
    const res = evaluarRequisitosPracticas([], [], catalogoMultiOrgano)
    expect(res.valida).toBe(false)
    if (!res.valida) {
      expect(res.pasoDestino).toBe(2)
      expect(res.mensaje).toContain('modelo anatómico')
    }
  })

  it('valida curso con un modelo: sin práctica, incompleta y completa (1..20 preguntas)', () => {
    const sel = [{ modeloId: 'mod-corazon', estructuraIds: [] }]

    const faltante = evaluarRequisitosPracticas(sel, [], catalogoMultiOrgano)
    expect(faltante.valida).toBe(false)
    if (!faltante.valida) expect(faltante.mensaje).toContain('1 y 20 preguntas')

    const incompleta = evaluarRequisitosPracticas(sel, [practicaDe('mod-corazon', 'Corazón', 8, 15)], catalogoMultiOrgano)
    expect(incompleta.valida).toBe(false)
    if (!incompleta.valida) expect(incompleta.mensaje).toBe('Completa la práctica de Corazón (8/15 preguntas) antes de continuar.')

    const completa = evaluarRequisitosPracticas(sel, [practicaDe('mod-corazon', 'Corazón', 15, 15)], catalogoMultiOrgano)
    expect(completa.valida).toBe(true)
  })

  it('admite curso con varios modelos y modalidades combinadas hasta 20 preguntas y rechaza modelos ajenos o exceso', () => {
    const selecciones = [
      { modeloId: 'mod-corazon', estructuraIds: [] },
      { modeloId: 'mod-pulmones', estructuraIds: [] },
    ]

    const multiModeloValido = evaluarRequisitosPracticas(
      selecciones,
      [
        practicaDe('mod-corazon', 'Corazón', 10, 10, 'QUIZ'),
        practicaDe('mod-pulmones', 'Pulmones', 10, 10, 'VERDADERO_FALSO'),
      ],
      catalogoMultiOrgano,
    )
    expect(multiModeloValido.valida).toBe(true)

    const unicaActividad = evaluarRequisitosPracticas(
      selecciones,
      [practicaDe('mod-corazon', 'Corazón', 12, 12, 'MIXTA')],
      catalogoMultiOrgano,
    )
    expect(unicaActividad.valida).toBe(true)

    const excede20 = evaluarRequisitosPracticas(
      selecciones,
      [
        practicaDe('mod-corazon', 'Corazón', 12, 12),
        practicaDe('mod-pulmones', 'Pulmones', 10, 10),
      ],
      catalogoMultiOrgano,
    )
    expect(excede20.valida).toBe(false)
    if (!excede20.valida) expect(excede20.mensaje).toContain('1 y 20 preguntas en total')

    const modeloAjeno = evaluarRequisitosPracticas(
      selecciones,
      [practicaDe('mod-craneo', 'Cráneo', 5, 5)],
      catalogoMultiOrgano,
    )
    expect(modeloAjeno.valida).toBe(false)
    if (!modeloAjeno.valida) expect(modeloAjeno.mensaje).toContain('modelos anatómicos del curso')
  })
})

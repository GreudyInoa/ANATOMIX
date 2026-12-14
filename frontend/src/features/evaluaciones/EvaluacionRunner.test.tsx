import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { borrarCsrf } from '../../lib/api'
import type {
  EvaluacionResumenEstudiante,
  IntentoEvaluacionActivo,
  IntentoEvaluacionResultado,
} from '../../types/evaluaciones'
import { EvaluacionRunner } from './EvaluacionRunner'

const ACT_ID = '11111111-1111-4111-8111-111111111111'
const INTENTO_ID = '22222222-2222-4222-8222-222222222222'
const PREGUNTA_ID = '33333333-3333-4333-8333-333333333333'
const OPCION_A = '44444444-4444-4444-8444-444444444444'
const OPCION_B = '55555555-5555-4555-8555-555555555555'

function crearResumen(tieneIntentoActivo: boolean, ahoraIso: string): EvaluacionResumenEstudiante {
  return {
    actividadId: ACT_ID,
    cursoId: null,
    cursoNombre: null,
    titulo: 'Evaluación del ojo humano',
    instrucciones: 'Comprueba tus conocimientos.',
    modo: 'PUBLICA',
    tipoPractica: 'QUIZ',
    cantidadPreguntas: 1,
    puntajeMaximo: 10,
    tiempoLimiteMinutos: 1,
    intentosPermitidos: 2,
    porcentajeAprobacion: 60,
    intentosUtilizados: tieneIntentoActivo ? 1 : 0,
    intentosRestantes: tieneIntentoActivo ? 1 : 2,
    tieneIntentoActivo,
    intentoActivoId: tieneIntentoActivo ? INTENTO_ID : null,
    intentoActivoExpiraEn: null,
    ahoraServidor: ahoraIso,
    estadoReal: tieneIntentoActivo ? 'EN_CURSO' : 'SIN_INTENTOS',
    mejorPorcentaje: null,
    puedeIniciar: true,
    historial: [],
  }
}

function crearIntentoActivo(ahoraIso: string, expiraIso: string | null): IntentoEvaluacionActivo {
  return {
    intentoId: INTENTO_ID,
    actividadId: ACT_ID,
    cursoId: null,
    titulo: 'Evaluación del ojo humano',
    instrucciones: 'Comprueba tus conocimientos.',
    modo: 'PUBLICA',
    numeroIntento: 1,
    intentosPermitidos: 2,
    tiempoLimiteMinutos: expiraIso ? 1 : null,
    iniciadoEn: ahoraIso,
    expiraEn: expiraIso,
    ahoraServidor: ahoraIso,
    puntajeMaximo: 10,
    version: 1,
    preguntas: [
      {
        id: PREGUNTA_ID,
        tipo: 'ALTERNATIVAS',
        enunciado: '¿Qué estructura regula la entrada de luz?',
        explicacion: null,
        puntos: 10,
        orden: 1,
        seleccionMultiple: false,
        opciones: [
          { id: OPCION_A, texto: 'Iris', orden: 1, correcta: null },
          { id: OPCION_B, texto: 'Córnea', orden: 2, correcta: null },
        ],
      },
    ],
    respuestasGuardadas: {},
  }
}

function crearResultado(ahoraIso: string, cerradoPorTiempo = false): IntentoEvaluacionResultado {
  return {
    intentoId: INTENTO_ID,
    actividadId: ACT_ID,
    cursoId: null,
    titulo: 'Evaluación del ojo humano',
    modo: 'PUBLICA',
    numeroIntento: 1,
    intentosPermitidos: 2,
    intentosRestantes: 1,
    puntajeObtenido: 10,
    puntajeMaximo: 10,
    porcentajeObtenido: 100,
    porcentajeAprobacion: 60,
    aprobado: true,
    mostrarSoluciones: true,
    cerradoPorTiempo,
    entregadoEn: ahoraIso,
    preguntas: [
      {
        preguntaId: PREGUNTA_ID,
        enunciado: '¿Qué estructura regula la entrada de luz?',
        correcta: true,
        puntosObtenidos: 10,
        puntosMaximos: 10,
        opcionesSeleccionadasIds: [OPCION_A],
        opcionesCorrectasIds: [OPCION_A],
        opcionesSeleccionadasTextos: ['Iris'],
        opcionesCorrectasTextos: ['Iris'],
        explicacion: 'El iris regula el tamaño de la pupila.',
      },
    ],
  }
}

beforeEach(() => {
  borrarCsrf()
})

afterEach(() => {
  vi.useRealTimers()
  cleanup()
  borrarCsrf()
  vi.unstubAllGlobals()
})

describe('EvaluacionRunner', () => {
  it('serializa guardados y entrega la respuesta más reciente sin duplicar la entrega', async () => {
    const ahora = new Date().toISOString()
    let resolverPrimerGuardado: (() => void) | null = null
    const primerGuardado = new Promise<void>(resolve => { resolverPrimerGuardado = resolve })
    const guardados: { version: number; opcionIds: string[] }[] = []
    let entregas = 0
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/csrf')) return { ok: true, status: 200, json: async () => ({ headerName: 'X-CSRF-TOKEN', token: 'tok' }) }
      if (url.endsWith('/resumen')) return { ok: true, status: 200, json: async () => crearResumen(true, ahora) }
      if (url.endsWith('/intentos/iniciar')) return { ok: true, status: 200, json: async () => crearIntentoActivo(ahora, null) }
      if (url.endsWith('/respuestas')) {
        const body = JSON.parse(String(init?.body)) as { version: number; respuestas: { opcionIds: string[] }[] }
        guardados.push({ version: body.version, opcionIds: body.respuestas[0].opcionIds })
        if (guardados.length === 1) await primerGuardado
        return { ok: true, status: 200, json: async () => ({ intentoId: INTENTO_ID, version: body.version + 1, guardadoEn: ahora, ahoraServidor: ahora, preguntasRespondidas: 1 }) }
      }
      if (url.endsWith('/entregar')) {
        entregas += 1
        const body = JSON.parse(String(init?.body)) as { version: number; respuestas: { opcionIds: string[] }[] }
        expect(body).toMatchObject({ version: 3, respuestas: [{ opcionIds: [OPCION_B] }] })
        return { ok: true, status: 200, json: async () => crearResultado(ahora) }
      }
      throw new Error(`URL inesperada: ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    render(<EvaluacionRunner modo="publica" actividadId={ACT_ID} ir={vi.fn()} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Continuar actividad →' }))
    fireEvent.click(await screen.findByText('Iris'))
    await waitFor(() => expect(guardados).toHaveLength(1))
    fireEvent.click(screen.getByText('Córnea'))
    fireEvent.click(screen.getByRole('button', { name: 'Finalizar actividad' }))
    await act(async () => { resolverPrimerGuardado?.() })
    await waitFor(() => expect(guardados).toHaveLength(2))
    expect(guardados).toEqual([
      { version: 1, opcionIds: [OPCION_A] },
      { version: 2, opcionIds: [OPCION_B] },
    ])
    const entregar = await screen.findByRole('button', { name: 'Entregar ahora' })
    fireEvent.click(entregar)
    fireEvent.click(entregar)
    await waitFor(() => expect(entregas).toBe(1))
  })

  it('sincroniza seleccionesRef al responder y envía la respuesta más reciente al entregar', async () => {
    const ahora = new Date().toISOString()
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/csrf')) return { ok: true, status: 200, json: async () => ({ headerName: 'X-CSRF-TOKEN', token: 'tok' }) }
      if (url.endsWith('/resumen')) return { ok: true, status: 200, json: async () => crearResumen(true, ahora) }
      if (url.endsWith('/intentos/iniciar')) return { ok: true, status: 200, json: async () => crearIntentoActivo(ahora, null) }
      if (url.endsWith('/respuestas')) return { ok: true, status: 200, json: async () => ({ intentoId: INTENTO_ID, version: 2, guardadoEn: ahora, ahoraServidor: ahora, preguntasRespondidas: 1 }) }
      if (url.endsWith('/entregar')) {
        const body = JSON.parse(String(init?.body)) as { respuestas: { preguntaId: string; opcionIds: string[] }[] }
        expect(body.respuestas).toEqual([{ preguntaId: PREGUNTA_ID, opcionIds: [OPCION_A] }])
        return { ok: true, status: 200, json: async () => crearResultado(ahora) }
      }
      throw new Error(`URL inesperada: ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    render(<EvaluacionRunner modo="publica" actividadId={ACT_ID} ir={vi.fn()} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Continuar actividad →' }))

    const opcionIris = await screen.findByText('Iris')
    fireEvent.click(opcionIris)

    fireEvent.click(screen.getByRole('button', { name: 'Finalizar actividad' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Entregar ahora' }))

    expect(await screen.findByText(/100\s*%/i)).toBeDefined()
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/entregar'))).toBe(true)
  })

  it('ejecuta la cuenta regresiva sincronizada y auto-entrega una sola vez al expirar', async () => {
    vi.useFakeTimers()
    const baseMs = Date.parse('2026-12-03T18:00:00.000Z')
    vi.setSystemTime(baseMs)
    const ahora = new Date(baseMs).toISOString()
    const expiraEn = new Date(baseMs + 2000).toISOString()

    let entregas = 0
    const fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith('/csrf')) return { ok: true, status: 200, json: async () => ({ headerName: 'X-CSRF-TOKEN', token: 'tok' }) }
      if (url.endsWith('/resumen')) return { ok: true, status: 200, json: async () => crearResumen(entregas === 0, ahora) }
      if (url.endsWith('/intentos/iniciar')) return { ok: true, status: 200, json: async () => crearIntentoActivo(ahora, expiraEn) }
      if (url.endsWith('/entregar')) {
        entregas += 1
        return { ok: true, status: 200, json: async () => crearResultado(ahora, true) }
      }
      throw new Error(`URL inesperada: ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    render(<EvaluacionRunner modo="publica" actividadId={ACT_ID} ir={vi.fn()} />)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(50)
    })
    fireEvent.click(screen.getByRole('button', { name: 'Continuar actividad →' }))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50)
    })
    expect(screen.getByText('00:02')).toBeDefined()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000)
    })
    expect(screen.getByText('00:01')).toBeDefined()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2500)
    })
    expect(entregas).toBe(1)
  })
})

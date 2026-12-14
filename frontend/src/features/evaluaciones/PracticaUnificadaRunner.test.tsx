import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { borrarCsrf } from '../../lib/api'
import type { PracticaUnificadaActiva, PracticaUnificadaResumen, PracticaUnificadaResultado } from '../../types/evaluaciones'
import { PracticaUnificadaRunner } from './PracticaUnificadaRunner'

const CURSO_ID = '11111111-1111-4111-8111-111111111111'
const INTENTO_ID = '22222222-2222-4222-8222-222222222222'
const ACTIVIDAD_ID = '33333333-3333-4333-8333-333333333333'
const PREGUNTA_ID = '44444444-4444-4444-8444-444444444444'
const OPCION_A = '55555555-5555-4555-8555-555555555555'
const OPCION_B = '66666666-6666-4666-8666-666666666666'

beforeEach(() => borrarCsrf())
afterEach(() => {
  cleanup()
  borrarCsrf()
  vi.unstubAllGlobals()
})

it('conserva la última respuesta de la práctica durante un guardado en vuelo y entrega una vez', async () => {
  const ahora = new Date().toISOString()
  const resumen: PracticaUnificadaResumen = {
    cursoId: CURSO_ID, cursoNombre: 'Curso del ojo', totalPreguntas: 1, puntajeMaximo: 10,
    modalidades: ['QUIZ'], actividadesIncluidas: [], estado: 'EN_CURSO', cantidadIntentos: 1,
    tieneIntentoActivo: true, intentoActivoId: INTENTO_ID, preguntasRespondidasActivo: 0,
    ultimoIntentoEntregadoId: null, mejorPuntaje: null, puntajeMaximoMejor: null,
    mejorPorcentaje: null, puedeIniciar: true, historial: [], historialPrevio: [],
  }
  const activo: PracticaUnificadaActiva = {
    intentoId: INTENTO_ID, cursoId: CURSO_ID, cursoNombre: 'Curso del ojo', numeroIntento: 1,
    iniciadoEn: ahora, puntajeMaximo: 10, totalPreguntas: 1, version: 1,
    preguntas: [{
      preguntaId: PREGUNTA_ID, actividadId: ACTIVIDAD_ID, actividadTitulo: 'Ojo humano',
      ordenGlobal: 1, tipo: 'ALTERNATIVAS', enunciado: '¿Qué estructura regula la luz?',
      puntos: 10, seleccionMultiple: false,
      opciones: [
        { id: OPCION_A, texto: 'Iris', orden: 1, correcta: null },
        { id: OPCION_B, texto: 'Córnea', orden: 2, correcta: null },
      ],
    }],
    respuestasGuardadas: {},
  }
  const resultado: PracticaUnificadaResultado = {
    intentoId: INTENTO_ID, cursoId: CURSO_ID, cursoNombre: 'Curso del ojo', numeroIntento: 1,
    totalPreguntas: 1, correctas: 0, incorrectas: 1, puntajeObtenido: 0, puntajeMaximo: 10,
    porcentajeGlobal: 0, entregadoEn: ahora,
    preguntas: [{
      preguntaId: PREGUNTA_ID, actividadId: ACTIVIDAD_ID, actividadTitulo: 'Ojo humano', ordenGlobal: 1,
      enunciado: '¿Qué estructura regula la luz?', correcta: false, puntosObtenidos: 0,
      puntosMaximos: 10, opcionesSeleccionadasIds: [OPCION_B], opcionesCorrectasIds: [OPCION_A],
      opcionesSeleccionadasTextos: ['Córnea'], opcionesCorrectasTextos: ['Iris'], explicacion: null,
    }],
  }
  let resolverPrimerGuardado: (() => void) | null = null
  const primerGuardado = new Promise<void>(resolve => { resolverPrimerGuardado = resolve })
  const guardados: { version: number; opcionIds: string[] }[] = []
  let entregas = 0
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith('/csrf')) return { ok: true, status: 200, json: async () => ({ headerName: 'X-CSRF-TOKEN', token: 'tok' }) }
    if (url.endsWith('/resumen')) return { ok: true, status: 200, json: async () => resumen }
    if (url.endsWith('/intentos/iniciar')) return { ok: true, status: 200, json: async () => activo }
    if (url.endsWith('/respuestas')) {
      const body = JSON.parse(String(init?.body)) as { version: number; respuestas: { opcionIds: string[] }[] }
      guardados.push({ version: body.version, opcionIds: body.respuestas[0].opcionIds })
      if (guardados.length === 1) await primerGuardado
      return { ok: true, status: 200, json: async () => ({ intentoId: INTENTO_ID, version: body.version + 1, guardadoEn: ahora, preguntasRespondidas: 1 }) }
    }
    if (url.endsWith('/comprobar')) {
      const body = JSON.parse(String(init?.body)) as { version: number; opcionIds: string[] }
      expect(body).toEqual({ version: 3, opcionIds: [OPCION_B] })
      return {
        ok: true,
        status: 200,
        json: async () => ({
          intentoId: INTENTO_ID,
          version: 4,
          preguntaId: PREGUNTA_ID,
          correcta: false,
          parcialmenteCorrecta: false,
          puntosObtenidos: 0,
          puntosMaximos: 10,
          opcionesSeleccionadasIds: [OPCION_B],
          opcionesCorrectasIds: [OPCION_A],
          opcionesCorrectasTextos: ['Iris'],
          explicacion: null,
        }),
      }
    }
    if (url.endsWith('/entregar')) {
      entregas += 1
      expect(JSON.parse(String(init?.body))).toMatchObject({ version: 4, respuestas: [{ opcionIds: [OPCION_B] }] })
      return { ok: true, status: 200, json: async () => resultado }
    }
    throw new Error(`URL inesperada: ${url}`)
  }))

  render(<PracticaUnificadaRunner cursoId={CURSO_ID} ir={vi.fn()} />)
  fireEvent.click(await screen.findByRole('button', { name: /Continuar práctica/i }))
  fireEvent.click(await screen.findByText('Iris'))
  await waitFor(() => expect(guardados).toHaveLength(1))
  fireEvent.click(screen.getByText('Córnea'))
  await act(async () => { resolverPrimerGuardado?.() })
  await waitFor(() => expect(guardados).toHaveLength(2))
  expect(guardados).toEqual([
    { version: 1, opcionIds: [OPCION_A] },
    { version: 2, opcionIds: [OPCION_B] },
  ])
  fireEvent.click(screen.getByRole('button', { name: 'Comprobar respuesta' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Finalizar práctica' }))
  const entregar = await screen.findByRole('button', { name: 'Entregar práctica' })
  fireEvent.click(entregar)
  fireEvent.click(entregar)
  await waitFor(() => expect(entregas).toBe(1))
})

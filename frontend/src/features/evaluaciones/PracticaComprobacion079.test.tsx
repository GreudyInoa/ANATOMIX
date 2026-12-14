import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../lib/api'
import { EvaluacionRunner } from './EvaluacionRunner'
import { PracticaUnificadaRunner } from './PracticaUnificadaRunner'

const mockApi = vi.fn()

vi.mock('../../lib/api', async () => {
  const actual = await vi.importActual<typeof import('../../lib/api')>('../../lib/api')
  return {
    ...actual,
    api: (...args: unknown[]) => mockApi(...args),
  }
})

const RESUMEN_PRACTICA = {
  cursoId: 'curso-1',
  cursoNombre: 'Anatomía del ojo',
  totalPreguntas: 3,
  puntajeMaximo: 4,
  modalidades: ['MIXTA'],
  actividadesIncluidas: [{ actividadId: 'act-1', titulo: 'Ojo humano', tipoPractica: 'MIXTA', cantidadPreguntas: 3 }],
  estado: 'EN_CURSO',
  cantidadIntentos: 1,
  tieneIntentoActivo: true,
  intentoActivoId: 'int-1',
  preguntasRespondidasActivo: 1,
  ultimoIntentoEntregadoId: null,
  mejorPuntaje: null,
  puntajeMaximoMejor: null,
  mejorPorcentaje: null,
  puedeIniciar: true,
  historial: [],
  historialPrevio: [],
}

const ACTIVO_PRACTICA = {
  intentoId: 'int-1',
  cursoId: 'curso-1',
  cursoNombre: 'Anatomía del ojo',
  numeroIntento: 1,
  iniciadoEn: '2026-12-13T12:00:00Z',
  puntajeMaximo: 4,
  totalPreguntas: 3,
  version: 1,
  preguntas: [
    {
      preguntaId: 'p-1',
      actividadId: 'act-1',
      actividadTitulo: 'Ojo humano',
      ordenGlobal: 1,
      tipo: 'ALTERNATIVAS',
      enunciado: '¿Qué estructura enfoca la luz?',
      puntos: 1,
      seleccionMultiple: false,
      cantidadRespuestasCorrectas: 1,
      opciones: [
        { id: 'op-1a', texto: 'Cristalino', orden: 1, correcta: null },
        { id: 'op-1b', texto: 'Tímpano', orden: 2, correcta: null },
      ],
    },
    {
      preguntaId: 'p-2',
      actividadId: 'act-1',
      actividadTitulo: 'Ojo humano',
      ordenGlobal: 2,
      tipo: 'ALTERNATIVAS',
      enunciado: '¿Cuáles estructuras pertenecen al ojo?',
      puntos: 2,
      seleccionMultiple: true,
      cantidadRespuestasCorrectas: 2,
      opciones: [
        { id: 'op-2a', texto: 'Retina', orden: 1, correcta: null },
        { id: 'op-2b', texto: 'Córnea', orden: 2, correcta: null },
        { id: 'op-2c', texto: 'Fémur', orden: 3, correcta: null },
      ],
    },
    {
      preguntaId: 'p-3',
      actividadId: 'act-1',
      actividadTitulo: 'Ojo humano',
      ordenGlobal: 3,
      tipo: 'VERDADERO_FALSO',
      enunciado: 'La retina capta la luz.',
      puntos: 1,
      seleccionMultiple: false,
      cantidadRespuestasCorrectas: 1,
      opciones: [
        { id: 'op-3a', texto: 'Verdadero', orden: 1, correcta: null },
        { id: 'op-3b', texto: 'Falso', orden: 2, correcta: null },
      ],
    },
  ],
  respuestasGuardadas: {},
  comprobadas: {},
}

describe('079.10.6.5 · Recuperación, botón único, comprobaciones pendientes y examen independiente', () => {
  afterEach(() => {
    cleanup()
    sessionStorage.clear()
    mockApi.mockReset()
  })

  it('muestra Continuar práctica tras recuperar sesión, recupera última pregunta visitada, unifica el botón y bloquea entrega con pendientes de comprobar', async () => {
    sessionStorage.setItem('anatomix-eval-pos:int-1', '1')
    mockApi.mockImplementation(async (url: string, opts?: { method?: string }) => {
      if (url.endsWith('/practica/resumen')) return RESUMEN_PRACTICA
      if (url.endsWith('/practica/intentos/iniciar')) {
        return {
          ...ACTIVO_PRACTICA,
          respuestasGuardadas: { 'p-1': ['op-1a'] },
          comprobadas: {},
        }
      }
      if (opts?.method === 'PUT' && url.includes('/respuestas')) {
        return { intentoId: 'int-1', version: 2, guardadoEn: '2026-12-13T12:01:00Z', ahoraServidor: '2026-12-13T12:01:00Z', preguntasRespondidas: 2 }
      }
      if (url.endsWith('/preguntas/p-2/comprobar')) {
        return {
          preguntaId: 'p-2',
          correcta: false,
          parcialmenteCorrecta: true,
          puntosObtenidos: 1,
          puntosMaximos: 2,
          opcionesSeleccionadasIds: ['op-2a'],
          opcionesCorrectasIds: ['op-2a', 'op-2b'],
          opcionesCorrectasTextos: ['Retina', 'Córnea'],
          explicacion: 'Tanto la retina como la córnea forman parte del ojo.',
          version: 3,
          guardadoEn: '2026-12-13T12:01:10Z',
        }
      }
      if (url.endsWith('/preguntas/p-1/comprobar')) {
        return {
          preguntaId: 'p-1',
          correcta: true,
          parcialmenteCorrecta: false,
          puntosObtenidos: 1,
          puntosMaximos: 1,
          opcionesSeleccionadasIds: ['op-1a'],
          opcionesCorrectasIds: ['op-1a'],
          opcionesCorrectasTextos: ['Cristalino'],
          explicacion: 'El cristalino ajusta el enfoque.',
          version: 4,
          guardadoEn: '2026-12-13T12:01:15Z',
        }
      }
      throw new Error(`Ruta inesperada: ${url}`)
    })

    render(<PracticaUnificadaRunner cursoId="curso-1" ir={vi.fn()} />)

    const btnContinuar = await screen.findByRole('button', { name: /Continuar práctica/ })
    expect(screen.queryByText(/¿Cuáles estructuras pertenecen al ojo\?/)).toBeNull()
    fireEvent.click(btnContinuar)

    await screen.findByText(/¿Cuáles estructuras pertenecen al ojo\?/, { selector: 'p' })

    const btnComprobar = screen.getByRole('button', { name: 'Comprobar respuesta' }) as HTMLButtonElement
    expect(btnComprobar.disabled).toBe(true)
    expect(screen.queryByRole('button', { name: 'Siguiente →' })).toBeNull()

    fireEvent.click(screen.getByLabelText('Retina'))
    expect(btnComprobar.disabled).toBe(false)
    fireEvent.click(btnComprobar)

    await screen.findByText('Respuesta parcialmente correcta')
    expect(screen.getByLabelText('Respuesta correcta no seleccionada')).toBeTruthy()
    expect(screen.getByText(/¿Cuáles estructuras pertenecen al ojo\?/, { selector: 'p' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Comprobar respuesta' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /Pregunta 2 de 3/ }))
    expect(screen.getByLabelText('Pregunta 1 (respondida)')).toBeTruthy()
    expect(screen.getByLabelText('Pregunta 2 (actual, comprobada)')).toBeTruthy()
    expect(screen.getByLabelText('Pregunta 3 (sin responder)')).toBeTruthy()
    expect(screen.getByText('Respondida')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Pregunta 2 de 3/ }))

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente →' }))
    await screen.findByText(/La retina capta la luz\./, { selector: 'p' })

    fireEvent.click(screen.getByRole('button', { name: 'Finalizar práctica' }))
    await screen.findByText('Tienes respuestas pendientes de comprobar')
    expect(screen.getByText(/respuesta que todavía no has comprobado/i)).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Entregar/i })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Volver a la primera pendiente' }))
    await screen.findByText(/¿Qué estructura enfoca la luz\?/, { selector: 'p' })
    fireEvent.click(screen.getByRole('button', { name: 'Comprobar respuesta' }))
    await screen.findByText('Respuesta correcta')

    fireEvent.click(screen.getByRole('button', { name: /Pregunta 1 de 3/ }))
    fireEvent.click(screen.getByLabelText('Pregunta 3 (sin responder)'))
    await screen.findByText(/La retina capta la luz\./, { selector: 'p' })
    fireEvent.click(screen.getByRole('button', { name: 'Finalizar práctica' }))
    await screen.findByText('Preguntas sin responder')
    expect(screen.getByRole('button', { name: 'Entregar de todas formas' })).toBeTruthy()
  })

  it('maneja rechazo 409 COMPROBACIONES_PENDIENTES del backend recuperando el estado sin perder respuestas', async () => {
    let llamadasIniciar = 0
    mockApi.mockImplementation(async (url: string) => {
      if (url.endsWith('/practica/resumen')) return RESUMEN_PRACTICA
      if (url.endsWith('/practica/intentos/iniciar')) {
        llamadasIniciar += 1
        return {
          ...ACTIVO_PRACTICA,
          preguntas: [ACTIVO_PRACTICA.preguntas[0]],
          totalPreguntas: 1,
          respuestasGuardadas: llamadasIniciar === 1 ? {} : { 'p-1': ['op-1a'] },
          comprobadas: {},
        }
      }
      if (url.endsWith('/entregar')) {
        throw new ApiError(409, {
          code: 'COMPROBACIONES_PENDIENTES',
          detail: 'Tienes 1 respuesta que todavía no has comprobado.',
          comprobacionesPendientes: 1,
          primerIndicePendiente: 0,
        })
      }
      throw new Error(`Ruta inesperada: ${url}`)
    })

    render(<PracticaUnificadaRunner cursoId="curso-1" ir={vi.fn()} />)
    fireEvent.click(await screen.findByRole('button', { name: /Continuar práctica/ }))
    await screen.findByText(/¿Qué estructura enfoca la luz\?/, { selector: 'p' })

    fireEvent.click(screen.getByRole('button', { name: 'Finalizar práctica' }))
    await screen.findByText('Preguntas sin responder')
    fireEvent.click(screen.getByRole('button', { name: 'Entregar de todas formas' }))

    await screen.findByText('Tienes respuestas pendientes de comprobar')
    expect(llamadasIniciar).toBe(2)
  })

  it('muestra Continuar examen tras recuperar sesión, recupera posición y no ofrece comprobación inmediata', async () => {
    sessionStorage.setItem('anatomix-eval-pos:int-ex-1', '0')
    mockApi.mockImplementation(async (url: string) => {
      if (url.endsWith('/examen/resumen')) {
        return {
          actividadId: 'ex-1',
          cursoId: 'curso-1',
          cursoNombre: 'Anatomía del ojo',
          titulo: 'Examen final',
          instrucciones: 'Responde todas las preguntas.',
          modo: 'EXAMEN_CURSO',
          tipoPractica: 'EXAMEN',
          cantidadPreguntas: 1,
          puntajeMaximo: 2,
          tiempoLimiteMinutos: 30,
          intentosPermitidos: 1,
          porcentajeAprobacion: 70,
          intentosUtilizados: 1,
          intentosRestantes: 0,
          tieneIntentoActivo: true,
          intentoActivoId: 'int-ex-1',
          intentoActivoExpiraEn: '2026-12-13T12:30:00Z',
          ahoraServidor: '2026-12-13T12:00:00Z',
          estadoReal: 'PENDIENTE',
          mejorPorcentaje: null,
          puedeIniciar: true,
          historial: [],
        }
      }
      if (url.endsWith('/examen/intentos/iniciar')) {
        return {
          intentoId: 'int-ex-1',
          actividadId: 'ex-1',
          cursoId: 'curso-1',
          titulo: 'Examen final',
          instrucciones: 'Responde todas las preguntas.',
          modo: 'EXAMEN_CURSO',
          numeroIntento: 1,
          intentosPermitidos: 1,
          tiempoLimiteMinutos: 30,
          iniciadoEn: '2026-12-13T12:00:00Z',
          expiraEn: '2026-12-13T12:30:00Z',
          ahoraServidor: '2026-12-13T12:00:00Z',
          puntajeMaximo: 2,
          version: 1,
          preguntas: [
            {
              id: 'px-1',
              tipo: 'VERDADERO_FALSO',
              enunciado: 'La córnea es transparente.',
              explicacion: null,
              puntos: 2,
              orden: 1,
              seleccionMultiple: false,
              cantidadRespuestasCorrectas: 1,
              opciones: [
                { id: 'ox-1', texto: 'Verdadero', orden: 1, correcta: null },
                { id: 'ox-2', texto: 'Falso', orden: 2, correcta: null },
              ],
            },
          ],
          respuestasGuardadas: {},
        }
      }
      if (url.includes('/respuestas')) {
        return { intentoId: 'int-ex-1', version: 2, guardadoEn: '2026-12-13T12:01:00Z', ahoraServidor: '2026-12-13T12:01:00Z', preguntasRespondidas: 1 }
      }
      throw new Error(`Ruta inesperada: ${url}`)
    })

    render(<EvaluacionRunner modo="examen_curso" cursoId="curso-1" ir={vi.fn()} />)

    const btnContinuar = await screen.findByRole('button', { name: /Continuar examen/ })
    expect(screen.queryByText(/La córnea es transparente\./)).toBeNull()
    fireEvent.click(btnContinuar)

    await screen.findByText(/La córnea es transparente\./, { selector: 'p' })
    fireEvent.click(screen.getByLabelText('Verdadero'))

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Comprobar respuesta' })).toBeNull()
      expect(screen.queryByText('Respuesta correcta')).toBeNull()
      expect(screen.queryByText('Respuesta incorrecta')).toBeNull()
    })
  })
})

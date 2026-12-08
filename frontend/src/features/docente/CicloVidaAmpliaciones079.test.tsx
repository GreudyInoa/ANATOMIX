import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NotificacionesProvider } from '../../components/Notificaciones'
import { CursoEstudianteVista } from '../estudiantes/CursoEstudianteVista'
import { Cursos } from './Cursos'
import { EstudiantesDocente } from './EstudiantesDocente'

const apiMock = vi.fn()

vi.mock('../../lib/api', async () => {
  const real = await vi.importActual<typeof import('../../lib/api')>('../../lib/api')
  return { ...real, api: (...args: unknown[]) => apiMock(...args) }
})

describe('Ciclo de vida educativo y ampliaciones individuales (079.4.11)', () => {
  beforeEach(() => {
    apiMock.mockReset()
  })

  afterEach(() => {
    cleanup()
  })

  it('Cursos muestra estado Finalizado, permite filtrar por Finalizado y oculta Invitar estudiantes', async () => {
    apiMock.mockResolvedValue({
      items: [{
        id: '11111111-1111-1111-1111-111111111111',
        nombre: 'Sistema cardiovascular avanzado',
        descripcion: 'Curso sintético finalizado',
        estado: 'FINALIZADO',
        docenteId: 'doc-1',
        version: 2,
        creadoEn: '2026-10-01T12:00:00Z',
        actualizadoEn: '2026-10-02T12:00:00Z',
        eliminadoEn: null,
        restauradoEn: null,
        duracionSemanas: 2,
        seleccionesAnatomicas: [],
        cantidadInscritos: 5,
        finalizado: true,
        fechaLimiteGeneral: '2026-10-15T12:00:00Z',
      }],
      page: 0,
      size: 8,
      totalElements: 1,
      totalPages: 1,
    })

    render(<NotificacionesProvider><Cursos /></NotificacionesProvider>)

    expect(await screen.findByText('Sistema cardiovascular avanzado')).toBeTruthy()
    expect(screen.getByText('Finalizado', { selector: 'span' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Invitar estudiantes/i })).toBeNull()
    expect(screen.getByRole('option', { name: 'Finalizado' })).toBeTruthy()
  })

  it('EstudiantesDocente muestra solicitudes pendientes y permite aprobar con comparación de fechas', async () => {
    apiMock.mockImplementation((ruta: string, init?: RequestInit) => {
      if (ruta.startsWith('/api/docente/ampliaciones?estado=PENDIENTE')) {
        return Promise.resolve([{
          id: 'sol-1',
          inscripcionId: 'insc-1',
          cursoId: 'curso-1',
          cursoNombre: 'Sistema respiratorio',
          estudianteId: 'est-1',
          estudianteNombre: 'Camila Soto',
          estudianteEmail: 'camila@ejemplo.cl',
          motivo: 'Necesito 3 días adicionales por licencia médica.',
          estado: 'PENDIENTE',
          fechaLimiteAnterior: '2026-12-01T12:00:00Z',
          fechaLimiteActual: '2026-12-01T12:00:00Z',
          fechaLimiteOtorgada: null,
          comentarioDocente: null,
          creadoEn: '2026-12-05T12:00:00Z',
          resueltoEn: null,
          version: 0,
        }])
      }
      if (ruta.startsWith('/api/docente/estudiantes?')) {
        return Promise.resolve({
          items: [{
            inscripcionId: 'insc-1',
            estudianteId: 'est-1',
            nombre: 'Camila Soto',
            email: 'camila@ejemplo.cl',
            cursoId: 'curso-1',
            cursoNombre: 'Sistema respiratorio',
            cursoEstado: 'FINALIZADO',
            estadoInscripcion: 'ACTIVA',
            inscritoEn: '2026-11-15T12:00:00Z',
            version: 1,
            practicasTotal: 1,
            practicasCompletadas: 1,
            progresoPorcentaje: 50,
            progresoEstado: 'CON_PROGRESO',
            examenFinalEstado: 'PENDIENTE',
            examenFinalPorcentaje: null,
            fechaLimiteGeneral: '2026-12-01T12:00:00Z',
            fechaLimiteIndividual: null,
            fechaLimiteEfectiva: '2026-12-01T12:00:00Z',
            tieneAmpliacionActiva: false,
            tieneSolicitudPendiente: true,
          }],
          page: 0,
          size: 8,
          totalElements: 1,
          totalPages: 1,
          resumen: { estudiantesUnicos: 1, inscripcionesActivas: 1, cursosActivos: 0, cursosTotales: 1, aprobados: 0 },
          cursosDisponibles: [{ id: 'curso-1', nombre: 'Sistema respiratorio', estado: 'FINALIZADO' }],
        })
      }
      if (ruta === '/api/docente/ampliaciones/sol-1/aprobar' && init?.method === 'POST') {
        return Promise.resolve({ id: 'sol-1', estado: 'APROBADA' })
      }
      return Promise.resolve({})
    })

    render(<NotificacionesProvider><EstudiantesDocente /></NotificacionesProvider>)

    expect(await screen.findByText('1 solicitud de ampliación pendiente')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Revisar solicitud' }))

    const dialogo = await screen.findByRole('dialog')
    expect(within(dialogo).getByRole('heading', { name: 'Resolver solicitud de ampliación' })).toBeTruthy()
    expect(within(dialogo).getByText('Necesito 3 días adicionales por licencia médica.')).toBeTruthy()
    expect(within(dialogo).getByText('Plazo anterior')).toBeTruthy()
    expect(within(dialogo).getByText('Nuevo plazo')).toBeTruthy()

    fireEvent.click(within(dialogo).getByRole('button', { name: 'Aprobar ampliación' }))
    await waitFor(() => {
      expect(apiMock).toHaveBeenCalledWith(
        '/api/docente/ampliaciones/sol-1/aprobar',
        expect.objectContaining({ method: 'POST' }),
      )
    })
  })

  it('CursoEstudianteVista bloquea nuevos intentos en curso finalizado, conserva resultados y permite solicitar ampliación', async () => {
    apiMock.mockImplementation((ruta: string, init?: RequestInit) => {
      if (ruta === '/api/me/cursos/curso-fin') {
        return Promise.resolve({
          cursoId: 'curso-fin',
          nombre: 'Sistema respiratorio',
          descripcion: 'Curso sintético finalizado',
          duracionSemanas: 2,
          docenteNombre: 'Docente Demo',
          inscripcionId: 'insc-1',
          estadoInscripcion: 'ACTIVA',
          inscritoEn: '2026-11-15T12:00:00Z',
          progreso: { practicasTotal: 1, practicasCompletadas: 1, porcentaje: 50, estado: 'CON_PROGRESO', examenFinalEstado: 'PENDIENTE' },
          modelosAnatomicos: [],
          materiales: [],
          practicaCurso: {
            disponible: true,
            totalPreguntas: 2,
            puntajeMaximo: 2,
            modalidades: ['Verdadero o falso'],
            cantidadActividadesOrigen: 1,
            estado: 'COMPLETADA',
            cantidadIntentos: 1,
            tieneIntentoActivo: false,
            intentoActivoId: null,
            ultimoIntentoEntregadoId: 'int-1',
            mejorPuntaje: 2,
            puntajeMaximoMejor: 2,
            mejorPorcentaje: 100,
            tieneHistorialPrevio: false,
          },
          practicas: [],
          examenFinal: {
            configurado: true,
            actividadId: 'ex-1',
            titulo: 'Examen final',
            instrucciones: 'Responde',
            tiempoLimiteMinutos: 30,
            intentosPermitidos: 1,
            porcentajeAprobacion: 70,
            cantidadPreguntas: 20,
            puntajeMaximo: 20,
            estadoReal: 'PENDIENTE',
            cantidadIntentos: 0,
            intentosRestantes: 1,
            mejorPorcentaje: null,
            tieneIntentoActivo: false,
            intentoActivoId: null,
            ultimoIntentoEntregadoId: null,
          },
          plazoEducativo: {
            estadoEducativo: 'FINALIZADO',
            primeraPublicacionEn: '2026-11-10T12:00:00Z',
            fechaLimiteGeneral: '2026-11-24T12:00:00Z',
            fechaLimiteIndividual: null,
            fechaLimiteEfectiva: '2026-11-24T12:00:00Z',
            tieneAmpliacionActiva: false,
            puedeIniciarEvaluaciones: false,
            puedeSolicitarAmpliacion: true,
            tieneSolicitudPendiente: false,
            comentarioAmpliacion: null,
          },
          solicitudesAmpliacion: [],
        })
      }
      if (ruta.includes('/fichas')) {
        return Promise.resolve({ items: [], page: 0, size: 10, totalElements: 0, totalPages: 0 })
      }
      if (ruta === '/api/me/cursos/curso-fin/ampliaciones' && init?.method === 'POST') {
        return Promise.resolve({ id: 'sol-nueva', estado: 'PENDIENTE' })
      }
      return Promise.resolve({})
    })

    render(<NotificacionesProvider><CursoEstudianteVista cursoId="curso-fin" ir={vi.fn()} /></NotificacionesProvider>)

    expect(await screen.findByText('Período educativo finalizado')).toBeTruthy()

    fireEvent.click(screen.getByRole('tab', { name: /Examen final/i }))
    expect(screen.getByText('Plazo finalizado · Nuevos intentos cerrados')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Comenzar examen/i })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Solicitar ampliación' }))
    fireEvent.change(screen.getByLabelText('Motivo de la solicitud'), {
      target: { value: 'Necesito rendir el examen final por enfermedad.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar solicitud' }))

    await waitFor(() => {
      expect(apiMock).toHaveBeenCalledWith(
        '/api/me/cursos/curso-fin/ampliaciones',
        expect.objectContaining({ method: 'POST' }),
      )
    })
  })
})

import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NotificacionesProvider } from '../../components/Notificaciones'
import { clasificarRuta } from '../../app/router'
import { EstudianteDetalleDocente } from './EstudianteDetalleDocente'
import { EstudiantesDocente } from './EstudiantesDocente'

const apiMock = vi.fn()

vi.mock('../../lib/api', async () => {
  const real = await vi.importActual<typeof import('../../lib/api')>('../../lib/api')
  return { ...real, api: (...args: unknown[]) => apiMock(...args) }
})

const INSCRIPCION_ID = '11111111-1111-1111-1111-111111111111'

function detalleBase(overrides: Record<string, unknown> = {}) {
  return {
    inscripcionId: INSCRIPCION_ID,
    estudianteId: 'est-1',
    nombre: 'Mateo Silva',
    email: 'estudiante1.demo@demo.anatomix.cl',
    cursoId: 'curso-1',
    cursoNombre: 'Anatomía del sistema cardiovascular',
    cursoEstado: 'PUBLICADO',
    estadoInscripcion: 'ACTIVA',
    inscritoEn: '2026-12-06T12:00:00Z',
    actualizadoEn: '2026-12-06T12:00:00Z',
    version: 1,
    practicasTotal: 2,
    practicasCompletadas: 1,
    progresoPorcentaje: 50,
    progresoEstado: 'CON_PROGRESO',
    practicaUnificada: {
      disponible: true,
      totalPreguntas: 28,
      cantidadIntentos: 1,
      estado: 'COMPLETADA',
      mejorPuntaje: 8,
      puntajeMaximo: 8,
      mejorPorcentaje: 100,
      ultimoIntentoEn: '2026-12-06T14:00:00Z',
    },
    practicas: [
      {
        actividadId: 'act-1',
        titulo: 'Explorando el corazón humano',
        tipoPractica: 'MIXTA',
        cantidadPreguntas: 20,
        modeloId: 'mod-corazon',
        modeloNombre: 'Corazón',
        unidadSlug: 'corazon',
        cantidadIntentos: 0,
        estado: 'SIN_INTENTOS',
        mejorPuntaje: null,
        puntajeMaximo: null,
        mejorPorcentaje: null,
        ultimoIntentoEn: null,
      },
      {
        actividadId: 'act-2',
        titulo: 'Circulación pulmonar',
        tipoPractica: 'QUIZ',
        cantidadPreguntas: 8,
        modeloId: 'mod-pulmones',
        modeloNombre: 'Pulmones',
        unidadSlug: 'pulmones',
        cantidadIntentos: 1,
        estado: 'COMPLETADA',
        mejorPuntaje: 8,
        puntajeMaximo: 8,
        mejorPorcentaje: 100,
        ultimoIntentoEn: '2026-12-06T14:00:00Z',
      },
    ],
    examenFinal: {
      configurado: true,
      titulo: 'Evaluación final: sistema cardiovascular',
      porcentajeAprobacion: 70,
      intentosPermitidos: 1,
      cantidadIntentos: 0,
      estado: 'PENDIENTE',
      mejorPuntaje: null,
      puntajeMaximo: null,
      mejorPorcentaje: null,
      ultimoIntentoEn: null,
    },
    fechaLimiteGeneral: '2027-01-03T15:00:00Z',
    fechaLimiteIndividual: null,
    fechaLimiteEfectiva: '2027-01-03T15:00:00Z',
    tieneAmpliacionActiva: false,
    ampliacionComentario: null,
    solicitudesAmpliacion: [],
    ...overrides,
  }
}

describe('Estudiantes docente y detalle plegable (079.5.1)', () => {
  beforeEach(() => {
    apiMock.mockReset()
    sessionStorage.clear()
    window.history.replaceState(null, '', '/docente/estudiantes')
  })

  afterEach(() => {
    cleanup()
  })

  it('clasificarRuta reconoce /docente/estudiantes/:id como ruta del espacio docente', () => {
    const info = clasificarRuta(`/docente/estudiantes/${INSCRIPCION_ID}`)
    expect(info.esRutaEspacioDocente).toBe(true)
    expect(info.esRutaAdmin).toBe(false)
  })

  it('listado omite contador superior redundante, muestra inscripciones al pie y navega al detalle', async () => {
    const ir = vi.fn()
    apiMock.mockImplementation((ruta: string) => {
      if (ruta.startsWith('/api/docente/ampliaciones?')) return Promise.resolve([])
      if (ruta.startsWith('/api/docente/estudiantes?')) {
        return Promise.resolve({
          items: [{
            inscripcionId: INSCRIPCION_ID,
            estudianteId: 'est-1',
            nombre: 'Mateo Silva',
            email: 'estudiante1.demo@demo.anatomix.cl',
            cursoId: 'curso-1',
            cursoNombre: 'Anatomía y funcionamiento del ojo humano',
            cursoEstado: 'PUBLICADO',
            estadoInscripcion: 'ACTIVA',
            inscritoEn: '2026-12-06T12:00:00Z',
            version: 1,
            practicasTotal: 1,
            practicasCompletadas: 0,
            progresoPorcentaje: null,
            progresoEstado: 'SIN_ACTIVIDAD',
            examenFinalEstado: 'PENDIENTE',
            examenFinalPorcentaje: null,
            fechaLimiteGeneral: '2027-01-03T15:00:00Z',
            fechaLimiteIndividual: null,
            fechaLimiteEfectiva: '2027-01-03T15:00:00Z',
            tieneAmpliacionActiva: false,
            tieneSolicitudPendiente: false,
          }],
          page: 0,
          size: 10,
          totalElements: 1,
          totalPages: 1,
          resumen: { estudiantesUnicos: 1, inscripcionesActivas: 1, cursosActivos: 1, cursosTotales: 1, aprobados: 0 },
          cursosDisponibles: [{ id: 'curso-1', nombre: 'Anatomía y funcionamiento del ojo humano', estado: 'PUBLICADO' }],
        })
      }
      return Promise.resolve({})
    })

    render(<NotificacionesProvider><EstudiantesDocente ir={ir} /></NotificacionesProvider>)

    expect(await screen.findByText('Mateo Silva')).toBeTruthy()
    expect(screen.queryByText('1 estudiante · 1 inscripción')).toBeNull()
    expect(screen.getByText('Mostrando 1 de 1 inscripción')).toBeTruthy()
    expect(screen.getByText('0 de 1 práctica')).toBeTruthy()
    expect(screen.getByText('03/01/2027')).toBeTruthy()

    fireEvent.change(screen.getByLabelText('Orden'), { target: { value: 'nombre_desc' } })
    await waitFor(() => {
      expect(apiMock).toHaveBeenCalledWith(expect.stringContaining('orden=nombre_desc'))
    })

    fireEvent.click(screen.getByRole('button', { name: /Ver detalle de Mateo Silva/i }))
    expect(ir).toHaveBeenCalledWith(`/docente/estudiantes/${INSCRIPCION_ID}`)
  })

  it('detalle inicia con 4 secciones plegadas, permite múltiples abiertas sin reconsultar API y muestra fecha única sin ampliación', async () => {
    const ir = vi.fn()
    apiMock.mockImplementation((ruta: string, init?: RequestInit) => {
      if (ruta === `/api/docente/estudiantes/${INSCRIPCION_ID}`) return Promise.resolve(detalleBase())
      if (ruta === `/api/docente/estudiantes/${INSCRIPCION_ID}/estado` && init?.method === 'PATCH') {
        return Promise.resolve(detalleBase({ estadoInscripcion: 'CANCELADA', version: 2 }))
      }
      if (ruta.includes('/api/docente/catalogo-anatomia')) return Promise.resolve({ unidades: [] })
      if (ruta.includes('/fichas')) {
        return Promise.resolve({ items: [], page: 0, size: 10, totalElements: 0, totalPages: 0 })
      }
      return Promise.resolve({})
    })

    render(<NotificacionesProvider><EstudianteDetalleDocente inscripcionId={INSCRIPCION_ID} ir={ir} /></NotificacionesProvider>)

    expect(await screen.findByRole('heading', { name: 'Detalle del estudiante' })).toBeTruthy()
    expect(screen.getByText('Seguimiento académico')).toBeTruthy()

    const btnPracticas = screen.getByRole('button', { name: /Prácticas del curso/i })
    const btnExamen = screen.getByRole('button', { name: /Examen final/i })
    const btnMaterial = screen.getByRole('button', { name: /Material de refuerzo/i })
    const btnPlazos = screen.getByRole('button', { name: /Plazo educativo/i })

    expect(btnPracticas.getAttribute('aria-expanded')).toBe('false')
    expect(btnExamen.getAttribute('aria-expanded')).toBe('false')
    expect(btnMaterial.getAttribute('aria-expanded')).toBe('false')
    expect(btnPlazos.getAttribute('aria-expanded')).toBe('false')
    expect(btnPracticas.textContent).toContain('1 de 2 completadas')
    expect(btnPlazos.textContent).toContain('03/01/2027')
    await waitFor(() => expect(btnMaterial.textContent).toContain('Sin fichas'))

    const llamadasIniciales = apiMock.mock.calls.length

    fireEvent.click(btnPracticas)
    fireEvent.click(btnExamen)
    fireEvent.click(btnPlazos)

    expect(btnPracticas.getAttribute('aria-expanded')).toBe('true')
    expect(btnExamen.getAttribute('aria-expanded')).toBe('true')
    expect(btnPlazos.getAttribute('aria-expanded')).toBe('true')
    expect(apiMock.mock.calls.length).toBe(llamadasIniciales)

    expect(screen.getByText('Corazón · 20 preguntas')).toBeTruthy()
    expect(screen.getByText('Pulmones · 8 preguntas')).toBeTruthy()
    expect(screen.getByText('Sin entregas')).toBeTruthy()
    expect(screen.getByText('100 %')).toBeTruthy()
    expect(screen.queryByText('0 %')).toBeNull()

    expect(screen.getByText('Sin ampliaciones individuales.')).toBeTruthy()
    expect(screen.queryByText('Fecha límite general')).toBeNull()
    expect(screen.getByText('Sin solicitudes pendientes.')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Opciones de inscripción' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Cancelar inscripción' }))
    const modal = await screen.findByRole('dialog')
    fireEvent.click(within(modal).getByRole('button', { name: 'Cancelar inscripción' }))

    await waitFor(() => {
      expect(apiMock).toHaveBeenCalledWith(
        `/api/docente/estudiantes/${INSCRIPCION_ID}/estado`,
        expect.objectContaining({ method: 'PATCH' }),
      )
    })

    fireEvent.click(screen.getByRole('button', { name: /Volver/i }))
    expect(ir).toHaveBeenCalledWith('/docente/estudiantes')
  })

  it('abre automáticamente Plazo educativo cuando se ingresa con ?seccion=plazos y diferencia ampliación activa', async () => {
    window.history.replaceState(null, '', `/docente/estudiantes/${INSCRIPCION_ID}?seccion=plazos`)
    apiMock.mockImplementation((ruta: string) => {
      if (ruta === `/api/docente/estudiantes/${INSCRIPCION_ID}`) {
        return Promise.resolve(detalleBase({
          fechaLimiteGeneral: '2026-12-02T15:00:00Z',
          fechaLimiteIndividual: '2026-12-18T23:59:00Z',
          fechaLimiteEfectiva: '2026-12-18T23:59:00Z',
          tieneAmpliacionActiva: true,
        }))
      }
      if (ruta.includes('/api/docente/catalogo-anatomia')) return Promise.resolve({ unidades: [] })
      if (ruta.includes('/fichas')) {
        return Promise.resolve({ items: [], page: 0, size: 10, totalElements: 0, totalPages: 0 })
      }
      return Promise.resolve({})
    })

    render(<NotificacionesProvider><EstudianteDetalleDocente inscripcionId={INSCRIPCION_ID} ir={vi.fn()} /></NotificacionesProvider>)

    const btnPlazos = await screen.findByRole('button', { name: /Plazo educativo/i })
    expect(btnPlazos.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByText('Fecha límite general')).toBeTruthy()
    expect(screen.getByText('Fecha límite individual')).toBeTruthy()
  })
})

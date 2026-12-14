import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { borrarCsrf, type CursoEstudiante, type FichaEstudianteResumen, type Pagina } from '../../lib/api'
import { CursoEstudianteVista } from './CursoEstudianteVista'

const CURSO_ID = '00000000-0000-0000-0000-000000000601'

const cursoBase: CursoEstudiante = {
  cursoId: CURSO_ID,
  nombre: 'Anatomía del Ojo 1M',
  descripcion: 'Curso de prueba para verificación integral.',
  duracionSemanas: 4,
  docenteNombre: 'Docente Prueba',
  inscripcionId: '00000000-0000-0000-0000-000000000602',
  estadoInscripcion: 'ACTIVA',
  inscritoEn: '2026-12-01T10:00:00Z',
  progreso: {
    practicasTotal: 1,
    practicasCompletadas: 0,
    porcentaje: null,
    estado: 'SIN_ACTIVIDAD',
    examenFinalEstado: 'NO_DISPONIBLE',
  },
  modelosAnatomicos: [],
  materiales: [],
  practicaCurso: {
    disponible: false,
    totalPreguntas: 0,
    puntajeMaximo: 0,
    modalidades: [],
    cantidadActividadesOrigen: 0,
    estado: 'SIN_INTENTOS',
    cantidadIntentos: 0,
    tieneIntentoActivo: false,
    intentoActivoId: null,
    ultimoIntentoEntregadoId: null,
    mejorPuntaje: null,
    puntajeMaximoMejor: null,
    mejorPorcentaje: null,
    tieneHistorialPrevio: false,
  },
  practicas: [],
  examenFinal: null,
}

function crearFichaEst(id: string, titulo: string): FichaEstudianteResumen {
  return {
    id,
    cursoId: CURSO_ID,
    titulo,
    resumen: `Síntesis de ${titulo}`,
    docenteNombre: 'Docente Prueba',
    unidadId: null,
    unidadNombre: 'Ojo humano',
    estructuraId: null,
    estructuraNombre: 'Córnea',
    creadoEn: '2026-12-01T10:00:00Z',
    actualizadoEn: '2026-12-01T12:00:00Z',
  }
}

function respuestaJson(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  }
}

beforeEach(() => {
  window.history.replaceState({}, '', `/cursos/${CURSO_ID}`)
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
})

afterEach(() => {
  cleanup()
  borrarCsrf()
  vi.unstubAllGlobals()
  sessionStorage.clear()
})

describe('CursoEstudianteVista · fichas de refuerzo', () => {
  it('navega entre páginas de fichas de refuerzo y conserva el total real', async () => {
    const paginas: Record<number, Pagina<FichaEstudianteResumen>> = {
      0: { items: [crearFichaEst('fe-1', 'Ficha Estudiantil Página 1')], page: 0, size: 10, totalElements: 12, totalPages: 2 },
      1: { items: [crearFichaEst('fe-2', 'Ficha Estudiantil Página 2')], page: 1, size: 10, totalElements: 12, totalPages: 2 },
    }

    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes(`/api/me/cursos/${CURSO_ID}/fichas`)) {
        const page = Number(new URL(url, 'http://localhost').searchParams.get('page') ?? '0')
        return respuestaJson(paginas[page])
      }
      return respuestaJson(cursoBase)
    }))

    render(<CursoEstudianteVista cursoId={CURSO_ID} ir={vi.fn()} />)

    fireEvent.click(await screen.findByRole('button', { name: /Ver fichas/i }))
    expect(await screen.findByText('Ficha Estudiantil Página 1')).toBeDefined()
    expect(screen.getByText('Página 1 de 2 (12)')).toBeDefined()

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect(await screen.findByText('Ficha Estudiantil Página 2')).toBeDefined()
    expect(screen.getByText('Página 2 de 2 (12)')).toBeDefined()

    fireEvent.click(screen.getByRole('button', { name: 'Anterior' }))
    expect(await screen.findByText('Ficha Estudiantil Página 1')).toBeDefined()
  })

  it('muestra estado vacío sin paginador cuando no existen fichas de refuerzo', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/fichas')) {
        return respuestaJson({ items: [], page: 0, size: 10, totalElements: 0, totalPages: 0 })
      }
      return respuestaJson(cursoBase)
    }))

    render(<CursoEstudianteVista cursoId={CURSO_ID} ir={vi.fn()} />)

    fireEvent.click(await screen.findByRole('button', { name: /Ver fichas/i }))
    expect(await screen.findByText('No tienes fichas de refuerzo publicadas en este curso.')).toBeDefined()
    expect(screen.queryByRole('navigation', { name: 'Paginación de fichas de refuerzo' })).toBeNull()
  })

  it('muestra alerta sin romper la vista si falla el cambio de página', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/fichas')) {
        const page = Number(new URL(url, 'http://localhost').searchParams.get('page') ?? '0')
        if (page === 0) {
          return respuestaJson({
            items: [crearFichaEst('fe-1', 'Ficha Estudiantil Vigente')],
            page: 0,
            size: 10,
            totalElements: 12,
            totalPages: 2,
          })
        }
        return respuestaJson({ detail: 'No se pudo cargar la página solicitada.' }, 400)
      }
      return respuestaJson(cursoBase)
    }))

    render(<CursoEstudianteVista cursoId={CURSO_ID} ir={vi.fn()} />)

    fireEvent.click(await screen.findByRole('button', { name: /Ver fichas/i }))
    expect(await screen.findByText('Ficha Estudiantil Vigente')).toBeDefined()

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect((await screen.findByRole('alert')).textContent).toContain('No se pudo cargar la página solicitada.')
    expect(screen.getByText('Ficha Estudiantil Vigente')).toBeDefined()
  })
})

describe('CursoEstudianteVista · reorganización 079.10.5.2', () => {
  it('entra directo al explorador con un único modelo 3D, mantiene descripción plegable y sin pestañas', async () => {
    const cursoUnModelo: CursoEstudiante = {
      ...cursoBase,
      modelosAnatomicos: [{
        modeloId: 'm-1',
        unidadNombre: 'Ojo humano',
        unidadSlug: 'ojo',
        versionActivo: 'v1',
        estructuras: [{ id: 'e-1', nombre: 'Córnea' }],
      }],
    }
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).includes('/fichas')) return respuestaJson({ items: [], page: 0, size: 10, totalElements: 0, totalPages: 0 })
      return respuestaJson(cursoUnModelo)
    }))

    const ir = vi.fn()
    render(<CursoEstudianteVista cursoId={CURSO_ID} ir={ir} />)

    await screen.findByRole('heading', { name: 'Anatomía del Ojo 1M' })
    expect(screen.queryByRole('tablist')).toBeNull()
    expect(screen.queryByText('Curso privado')).toBeNull()
    expect(screen.queryByText('Inscripción activa')).toBeNull()
    expect(screen.queryByText('Curso de prueba para verificación integral.')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Descripción del curso' }))
    expect(screen.getByText('Curso de prueba para verificación integral.')).toBeDefined()

    fireEvent.click(screen.getByRole('button', { name: /Exploración anatómica/i }))
    expect(ir).toHaveBeenCalledWith('/explorador/ojo')
  })

  it('muestra selector de modelos, materiales sin tamaño, examen bloqueado con instrucciones plegables y solicitud de ampliación', async () => {
    const cursoCompleto: CursoEstudiante = {
      ...cursoBase,
      modelosAnatomicos: [
        { modeloId: 'm-1', unidadNombre: 'Ojo humano', unidadSlug: 'ojo', versionActivo: 'v1', estructuras: [] },
        { modeloId: 'm-2', unidadNombre: 'Corazón', unidadSlug: 'corazon', versionActivo: 'v1', estructuras: [] },
      ],
      materiales: [{
        id: 'mat-1',
        subtipo: 'ARCHIVO',
        titulo: 'Guía de Retina',
        descripcion: '',
        urlExterna: null,
        youtubeVideoId: null,
        nombreOriginal: 'guia.pdf',
        mimeType: 'application/pdf',
        tamanoBytes: 512000,
        modeloNombre: 'Ojo humano',
        estructuraNombre: null,
      }],
      practicaCurso: {
        ...cursoBase.practicaCurso,
        disponible: true,
        totalPreguntas: 8,
        puntajeMaximo: 16,
        cantidadIntentos: 0,
      },
      examenFinal: {
        configurado: true,
        actividadId: 'ex-1',
        titulo: 'Evaluación Unidad Ojo',
        instrucciones: 'Lee cada pregunta antes de responder.',
        tiempoLimiteMinutos: 30,
        intentosPermitidos: 2,
        porcentajeAprobacion: 70,
        cantidadPreguntas: 10,
        puntajeMaximo: 20,
        estadoReal: 'REPROBADO',
        cantidadIntentos: 1,
        intentosRestantes: 1,
        mejorPorcentaje: 60,
        tieneIntentoActivo: false,
        intentoActivoId: null,
        ultimoIntentoEntregadoId: 'int-99',
      },
      plazoEducativo: {
        estadoEducativo: 'FINALIZADO',
        primeraPublicacionEn: '2026-11-01T10:00:00Z',
        fechaLimiteGeneral: '2026-12-01T23:59:00Z',
        fechaLimiteIndividual: null,
        fechaLimiteEfectiva: '2026-12-01T23:59:00Z',
        tieneAmpliacionActiva: false,
        puedeIniciarEvaluaciones: false,
        puedeSolicitarAmpliacion: true,
        tieneSolicitudPendiente: false,
        comentarioAmpliacion: null,
      },
    }

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/ampliaciones') && init?.method === 'POST') {
        return respuestaJson({ id: 'sol-1', estado: 'PENDIENTE' }, 201)
      }
      if (url.includes('/fichas')) return respuestaJson({ items: [], page: 0, size: 10, totalElements: 0, totalPages: 0 })
      return respuestaJson(cursoCompleto)
    })
    vi.stubGlobal('fetch', fetchMock)

    const ir = vi.fn()
    render(<CursoEstudianteVista cursoId={CURSO_ID} ir={ir} />)

    await screen.findByRole('heading', { name: 'Anatomía del Ojo 1M' })

    fireEvent.click(screen.getByRole('button', { name: 'Solicitar ampliación' }))
    expect(screen.getByRole('dialog', { name: 'Solicitar ampliación de plazo' })).toBeDefined()
    fireEvent.change(screen.getByLabelText('Motivo de la solicitud'), { target: { value: 'Estuve con licencia médica.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar solicitud' }))
    await waitFor(() => expect(fetchMock.mock.calls.some(([u, o]) => String(u).includes('/ampliaciones') && o?.method === 'POST')).toBe(true))

    fireEvent.click(screen.getByRole('button', { name: /Exploración anatómica/i }))
    expect(screen.getByRole('heading', { name: 'Ojo humano' })).toBeDefined()
    expect(screen.getByRole('heading', { name: 'Corazón' })).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'Volver' }))

    fireEvent.click(screen.getByRole('button', { name: /Materiales y videos/i }))
    expect(screen.getByPlaceholderText('Buscar recursos...')).toBeDefined()
    expect(screen.getByRole('combobox', { name: 'Filtrar por tipo de recurso' })).toBeDefined()
    expect(screen.getByText('Guía de Retina')).toBeDefined()
    expect(screen.queryByText(/500,0 KB/)).toBeNull()
    expect(screen.queryByRole('link', { name: 'Descargar' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Abrir' })).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'Volver' }))

    fireEvent.click(screen.getByRole('button', { name: /Ir a la práctica/i }))
    expect(ir).toHaveBeenCalledWith(`/cursos/${CURSO_ID}/practica`)

    fireEvent.click(screen.getByRole('button', { name: /Ver examen/i }))
    expect(ir).toHaveBeenCalledWith(`/cursos/${CURSO_ID}/examen`)
  })
})

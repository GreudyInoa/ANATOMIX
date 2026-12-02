import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { borrarCsrf, type CursoEstudiante, type FichaEstudianteResumen, type Pagina } from '../../lib/api'
import { CursoEstudianteVista } from './CursoEstudianteVista'

const CURSO_ID = '00000000-0000-0000-0000-000000000601'

const cursoBase: CursoEstudiante = {
  cursoId: CURSO_ID,
  nombre: 'Anatomía del Ojo 1M',
  descripcion: 'Curso de prueba para paginación de fichas.',
  duracionSemanas: 4,
  docenteNombre: 'Docente Prueba',
  inscripcionId: '00000000-0000-0000-0000-000000000602',
  estadoInscripcion: 'ACTIVA',
  inscritoEn: '2026-12-01T10:00:00Z',
  progreso: {
    practicasTotal: 0,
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

afterEach(() => {
  cleanup()
  borrarCsrf()
  vi.unstubAllGlobals()
})

describe('CursoEstudianteVista · paginación de fichas asignadas', () => {
  it('navega entre páginas de fichas publicadas y conserva el total real', async () => {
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

    fireEvent.click(await screen.findByRole('tab', { name: /Fichas asignadas/i }))
    expect(await screen.findByText('Ficha Estudiantil Página 1')).toBeDefined()
    expect(screen.getByText('Página 1 de 2 (12)')).toBeDefined()

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect(await screen.findByText('Ficha Estudiantil Página 2')).toBeDefined()
    expect(screen.getByText('Página 2 de 2 (12)')).toBeDefined()

    fireEvent.click(screen.getByRole('button', { name: 'Anterior' }))
    expect(await screen.findByText('Ficha Estudiantil Página 1')).toBeDefined()
  })

  it('muestra estado vacío sin paginador cuando no existen fichas publicadas', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/fichas')) {
        return respuestaJson({ items: [], page: 0, size: 10, totalElements: 0, totalPages: 0 })
      }
      return respuestaJson(cursoBase)
    }))

    render(<CursoEstudianteVista cursoId={CURSO_ID} ir={vi.fn()} />)

    fireEvent.click(await screen.findByRole('tab', { name: /Fichas asignadas/i }))
    expect(await screen.findByRole('heading', { name: 'Sin fichas asignadas publicadas' })).toBeDefined()
    expect(screen.queryByRole('navigation', { name: 'Paginación de fichas asignadas' })).toBeNull()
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

    fireEvent.click(await screen.findByRole('tab', { name: /Fichas asignadas/i }))
    expect(await screen.findByText('Ficha Estudiantil Vigente')).toBeDefined()

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect((await screen.findByRole('alert')).textContent).toContain('No se pudo cargar la página solicitada.')
    expect(screen.getByText('Ficha Estudiantil Vigente')).toBeDefined()
  })
})

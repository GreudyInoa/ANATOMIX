import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { borrarCsrf, type FichaDocenteResumen, type Pagina } from '../../lib/api'
import { FichasAsignadasSeccion } from './FichasAsignadasSeccion'

const INSCRIPCION_ID = '00000000-0000-0000-0000-000000000501'
const CURSO_ID = '00000000-0000-0000-0000-000000000502'

function crearFicha(id: string, titulo: string, estado: 'BORRADOR' | 'PUBLICADA' | 'ELIMINADA' = 'PUBLICADA'): FichaDocenteResumen {
  return {
    id,
    inscripcionId: INSCRIPCION_ID,
    cursoId: CURSO_ID,
    cursoNombre: 'Oftalmología 1M',
    titularUsuarioId: '00000000-0000-0000-0000-000000000503',
    titularNombre: 'Estudiante Prueba',
    docenteId: '00000000-0000-0000-0000-000000000504',
    titulo,
    resumen: `Resumen de ${titulo}`,
    estado,
    unidadId: null,
    unidadNombre: null,
    estructuraId: null,
    estructuraNombre: null,
    version: 1,
    creadoEn: '2026-12-01T12:00:00Z',
    actualizadoEn: '2026-12-01T12:00:00Z',
    eliminadoEn: estado === 'ELIMINADA' ? '2026-12-01T13:00:00Z' : null,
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

describe('FichasAsignadasSeccion · paginación real y CRUD', () => {
  it('navega entre páginas en fichas activas y papelera mostrando totales reales', async () => {
    const paginasActivas: Record<number, Pagina<FichaDocenteResumen>> = {
      0: { items: [crearFicha('f-1', 'Ficha Activa Página 1')], page: 0, size: 10, totalElements: 11, totalPages: 2 },
      1: { items: [crearFicha('f-2', 'Ficha Activa Página 2')], page: 1, size: 10, totalElements: 11, totalPages: 2 },
    }
    const paginasPapelera: Record<number, Pagina<FichaDocenteResumen>> = {
      0: { items: [crearFicha('e-1', 'Ficha Eliminada 1', 'ELIMINADA')], page: 0, size: 10, totalElements: 12, totalPages: 2 },
      1: { items: [crearFicha('e-2', 'Ficha Eliminada 2', 'ELIMINADA')], page: 1, size: 10, totalElements: 12, totalPages: 2 },
    }

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/api/docente/catalogo-anatomia')) return respuestaJson({ unidades: [] })
      if (url.includes('/fichas/papelera')) {
        const page = Number(new URL(url, 'http://localhost').searchParams.get('page') ?? '0')
        return respuestaJson(paginasPapelera[page])
      }
      if (url.includes('/fichas')) {
        const page = Number(new URL(url, 'http://localhost').searchParams.get('page') ?? '0')
        return respuestaJson(paginasActivas[page])
      }
      return respuestaJson({}, 404)
    })
    vi.stubGlobal('fetch', fetchMock)

    render(
      <FichasAsignadasSeccion
        inscripcionId={INSCRIPCION_ID}
        estudianteNombre="Estudiante Prueba"
        estudianteEmail="est@example.test"
        cursoNombre="Oftalmología 1M"
        inscripcionActiva
      />,
    )

    expect(await screen.findByText('Ficha Activa Página 1')).toBeDefined()
    expect(screen.getByText('Página 1 de 2 (11 fichas)')).toBeDefined()

    const navActivas = screen.getByRole('navigation', { name: 'Paginación de fichas activas' })
    fireEvent.click(within(navActivas).getByRole('button', { name: 'Siguiente' }))
    expect(await screen.findByText('Ficha Activa Página 2')).toBeDefined()
    expect(screen.getByText('Página 2 de 2 (11 fichas)')).toBeDefined()

    fireEvent.click(screen.getByRole('tab', { name: /Papelera de fichas/i }))
    expect(await screen.findByText('Ficha Eliminada 1')).toBeDefined()
    const navPapelera = screen.getByRole('navigation', { name: 'Paginación de papelera de fichas' })
    fireEvent.click(within(navPapelera).getByRole('button', { name: 'Siguiente' }))
    expect(await screen.findByText('Ficha Eliminada 2')).toBeDefined()
  })

  it('retrocede automáticamente a la página anterior al eliminar el último elemento de la página actual', async () => {
    let eliminada = false

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/api/auth/csrf')) {
        return respuestaJson({ headerName: 'X-CSRF-TOKEN', token: 'csrf-test' })
      }
      if (url.includes('/api/docente/catalogo-anatomia')) {
        return respuestaJson({ unidades: [] })
      }
      if (init?.method === 'DELETE' && url.includes('/api/docente/fichas/f-ultima')) {
        eliminada = true
        return { ok: true, status: 204, json: async () => null }
      }
      if (url.includes('/fichas/papelera')) {
        return respuestaJson({
          items: eliminada ? [crearFicha('f-ultima', 'Última Ficha Página 2', 'ELIMINADA')] : [],
          page: 0,
          size: 10,
          totalElements: eliminada ? 1 : 0,
          totalPages: eliminada ? 1 : 0,
        })
      }
      if (url.includes('/fichas')) {
        const page = Number(new URL(url, 'http://localhost').searchParams.get('page') ?? '0')
        if (!eliminada) {
          if (page === 0) {
            return respuestaJson({
              items: [crearFicha('f-1', 'Ficha Página 1')],
              page: 0,
              size: 10,
              totalElements: 11,
              totalPages: 2,
            })
          }
          return respuestaJson({
            items: [crearFicha('f-ultima', 'Última Ficha Página 2')],
            page: 1,
            size: 10,
            totalElements: 11,
            totalPages: 2,
          })
        }
        if (page === 1) {
          return respuestaJson({ items: [], page: 1, size: 10, totalElements: 10, totalPages: 1 })
        }
        return respuestaJson({
          items: [crearFicha('f-1', 'Ficha Página 1')],
          page: 0,
          size: 10,
          totalElements: 10,
          totalPages: 1,
        })
      }
      return respuestaJson({}, 404)
    })
    vi.stubGlobal('fetch', fetchMock)

    render(
      <FichasAsignadasSeccion
        inscripcionId={INSCRIPCION_ID}
        estudianteNombre="Estudiante Prueba"
        estudianteEmail="est@example.test"
        cursoNombre="Oftalmología 1M"
        inscripcionActiva
      />,
    )

    expect(await screen.findByText('Ficha Página 1')).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect(await screen.findByText('Última Ficha Página 2')).toBeDefined()

    fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }))
    const confirmacion = screen.getByRole('region', { name: 'Confirmar eliminación lógica de ficha' })
    fireEvent.click(within(confirmacion).getByRole('button', { name: /Enviar a papelera|Eliminar/i }))

    await waitFor(() => expect(screen.getByText('Ficha Página 1')).toBeDefined())
    expect(screen.queryByText('Última Ficha Página 2')).toBeNull()
    expect(screen.queryByRole('navigation', { name: 'Paginación de fichas activas' })).toBeNull()
  })

  it('muestra estados vacíos y alerta ante error de carga', async () => {
    const fetchVacio = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/api/docente/catalogo-anatomia')) return respuestaJson({ unidades: [] })
      return respuestaJson({ items: [], page: 0, size: 10, totalElements: 0, totalPages: 0 })
    })
    vi.stubGlobal('fetch', fetchVacio)

    render(
      <FichasAsignadasSeccion
        inscripcionId={INSCRIPCION_ID}
        estudianteNombre="Estudiante Prueba"
        estudianteEmail="est@example.test"
        cursoNombre="Oftalmología 1M"
        inscripcionActiva
      />,
    )

    expect(await screen.findByText('Sin fichas asignadas')).toBeDefined()
    fireEvent.click(screen.getByRole('tab', { name: /Papelera de fichas/i }))
    expect(await screen.findByText('Papelera de fichas vacía')).toBeDefined()

    cleanup()
    const fetchError = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/api/docente/catalogo-anatomia')) return respuestaJson({ unidades: [] })
      return respuestaJson({ detail: 'No fue posible consultar las fichas.' }, 403)
    })
    vi.stubGlobal('fetch', fetchError)

    render(
      <FichasAsignadasSeccion
        inscripcionId={INSCRIPCION_ID}
        estudianteNombre="Estudiante Prueba"
        estudianteEmail="est@example.test"
        cursoNombre="Oftalmología 1M"
        inscripcionActiva
      />,
    )

    expect((await screen.findByRole('alert')).textContent).toContain('No fue posible consultar las fichas.')
  })
})

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { borrarCsrf, type AdminVideo, type Pagina } from '../../lib/api'
import { VideosEstructuraPanel } from './VideosEstructuraPanel'

const UNIDAD_OJO_ID = '00000000-0000-0000-0000-000000000001'

function crearVideo(id: string, titulo: string, estructuraNombre: string | null = 'Córnea'): AdminVideo {
  return {
    id,
    titulo,
    descripcion: `Descripción de ${titulo}`,
    estado: 'PUBLICADA',
    unidadId: UNIDAD_OJO_ID,
    unidadNombre: 'Ojo humano',
    unidadSlug: 'ojo-humano',
    modeloId: '00000000-0000-0000-0000-000000000101',
    modeloVersion: '1.1.0-review',
    estructuraId: estructuraNombre ? '00000000-0000-0000-0000-000000000202' : null,
    estructuraNombre,
    urlExterna: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    youtubeVideoId: 'dQw4w9WgXcQ',
    fuente: 'Canal Anatómico',
    licencia: 'CC BY 4.0',
    version: 1,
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

describe('VideosEstructuraPanel (Explorador) · filtrado por estructura y paginación progresiva', () => {
  it('filtra por unidad y estructura y permite acceder a videos posteriores al primer límite de página', async () => {
    const urlsConsultadas: string[] = []
    const paginas: Record<number, Pagina<AdminVideo>> = {
      0: {
        items: [crearVideo('v-1', 'Córnea Video 1'), crearVideo('v-2', 'Córnea Video 2')],
        page: 0,
        size: 2,
        totalElements: 4,
        totalPages: 2,
      },
      1: {
        items: [crearVideo('v-3', 'Córnea Video 3 (Página 2)'), crearVideo('v-4', 'Córnea Video 4 (Página 2)')],
        page: 1,
        size: 2,
        totalElements: 4,
        totalPages: 2,
      },
    }

    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      urlsConsultadas.push(url)
      const parsed = new URL(url, 'http://localhost')
      const page = Number(parsed.searchParams.get('page') ?? '0')
      return respuestaJson(paginas[page])
    }))

    const onReproducir = vi.fn()
    render(
      <VideosEstructuraPanel
        unidadId={UNIDAD_OJO_ID}
        estructuraMeshKey="cornea"
        onReproducir={onReproducir}
        pageSize={2}
      />,
    )

    expect(await screen.findByText('Córnea Video 1')).toBeDefined()
    expect(screen.getByText('Video 1 de 4')).toBeDefined()
    expect(urlsConsultadas[0]).toContain(`unidadId=${UNIDAD_OJO_ID}`)
    expect(urlsConsultadas[0]).toContain('estructuraMeshKey=cornea')
    expect(urlsConsultadas[0]).toContain('page=0&size=2')
    expect(urlsConsultadas[0]).not.toContain('size=50')

    // Avanza dentro de página 0 -> Video 2
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect(screen.getByText('Córnea Video 2')).toBeDefined()
    expect(screen.getByText('Video 2 de 4')).toBeDefined()

    // Cruza el límite de la primera página -> solicita page=1 bajo demanda
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect(await screen.findByText('Córnea Video 3 (Página 2)')).toBeDefined()
    expect(screen.getByText('Video 3 de 4')).toBeDefined()
    expect(urlsConsultadas.some(u => u.includes('page=1&size=2'))).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: /Video explicativo/i }))
    expect(onReproducir).toHaveBeenCalledWith(expect.objectContaining({ id: 'v-3', titulo: 'Córnea Video 3 (Página 2)' }))

    // Regresa a la página anterior
    fireEvent.click(screen.getByRole('button', { name: 'Anterior' }))
    expect(await screen.findByText('Córnea Video 2')).toBeDefined()
    expect(screen.getByText('Video 2 de 4')).toBeDefined()
  })

  it('recurre a videos generales de la unidad cuando la estructura no tiene videos propios', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('estructuraMeshKey=pupila')) {
        return respuestaJson({ items: [], page: 0, size: 6, totalElements: 0, totalPages: 0 })
      }
      if (url.includes('soloGenerales=true')) {
        return respuestaJson({
          items: [crearVideo('v-gen-1', 'Introducción General al Ojo', null)],
          page: 0,
          size: 6,
          totalElements: 1,
          totalPages: 1,
        })
      }
      return respuestaJson({}, 404)
    }))

    render(
      <VideosEstructuraPanel
        unidadId={UNIDAD_OJO_ID}
        estructuraMeshKey="pupila"
        onReproducir={vi.fn()}
      />,
    )

    expect(await screen.findByText('Introducción General al Ojo')).toBeDefined()
    expect(screen.queryByRole('navigation', { name: 'Navegación de videos explicativos' })).toBeNull()
  })

  it('muestra estado vacío y permite reintentar ante error de red', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => respuestaJson({ items: [], page: 0, size: 6, totalElements: 0, totalPages: 0 })))

    render(
      <VideosEstructuraPanel
        unidadId={UNIDAD_OJO_ID}
        estructuraMeshKey="limbo"
        onReproducir={vi.fn()}
      />,
    )
    expect(await screen.findByLabelText('Video explicativo próximamente')).toBeDefined()

    cleanup()
    let intento = 0
    vi.stubGlobal('fetch', vi.fn(async () => {
      intento++
      if (intento === 1) {
        return respuestaJson({ detail: 'Servicio temporalmente no disponible.' }, 400)
      }
      return respuestaJson({
        items: [crearVideo('v-ok', 'Video Recuperado')],
        page: 0,
        size: 6,
        totalElements: 1,
        totalPages: 1,
      })
    }))

    render(
      <VideosEstructuraPanel
        unidadId={UNIDAD_OJO_ID}
        estructuraMeshKey="iris"
        onReproducir={vi.fn()}
      />,
    )

    expect((await screen.findByRole('alert')).textContent).toContain('Servicio temporalmente no disponible.')
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText('Video Recuperado')).toBeDefined()
  })
})

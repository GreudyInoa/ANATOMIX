import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { borrarCsrf } from '../../lib/api'
import { AdminActividades } from './AdminActividades'
import { AdminPapelera } from './AdminPapelera'
import { AdminVideos } from './AdminVideos'

const emptyPage = { items: [], page: 0, size: 10, totalElements: 0, totalPages: 0 }
const unidadId = '00000000-0000-0000-0000-000000000001'
const catalogo = { unidades: [{ id: unidadId, nombre: 'Ojo humano', slug: 'ojo-humano', estado: 'PUBLICADA', actividadesPublicadas: 0, videosPublicados: 0, modelos: [] }] }

function response(data: unknown, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => data }
}

beforeEach(() => borrarCsrf())
afterEach(() => { cleanup(); borrarCsrf(); vi.unstubAllGlobals() })

it('conecta actividades generales al catálogo y listado administrativos', async () => {
  const urls: string[] = []
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    urls.push(url)
    if (url.startsWith('/api/admin/catalogo')) return response(catalogo)
    if (url.startsWith('/api/admin/actividades')) return response(emptyPage)
    throw new Error(`Ruta inesperada: ${url}`)
  }))
  render(<AdminActividades />)
  expect(await screen.findByRole('heading', { name: 'Actividades educativas' })).toBeDefined()
  await waitFor(() => expect(urls.some(url => url.startsWith('/api/admin/actividades'))).toBe(true))
  expect(urls.some(url => url.startsWith('/api/docente'))).toBe(false)
})

it('abre el editor administrativo como pantalla y conserva la ruta de regreso', async () => {
  const ir = vi.fn()
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url === '/api/admin/catalogo') return response(catalogo)
    throw new Error(`Ruta inesperada: ${url}`)
  }))
  render(<AdminActividades ruta="/admin/actividades/nueva" ir={ir} />)
  expect(screen.getByRole('heading', { name: 'Nueva actividad' })).toBeDefined()
  expect(screen.getByRole('button', { name: /Información de la actividad/ })).toBeDefined()
  expect(screen.getByRole('button', { name: /Información de la actividad/ }).getAttribute('aria-expanded')).toBe('false')
  fireEvent.click(screen.getByRole('button', { name: /Información de la actividad/ }))
  expect(screen.getByRole('button', { name: /Información de la actividad/ }).getAttribute('aria-expanded')).toBe('true')
  fireEvent.click(screen.getByRole('button', { name: /Información de la actividad/ }))
  expect(screen.getByRole('button', { name: /Información de la actividad/ }).getAttribute('aria-expanded')).toBe('false')
  expect(screen.getByRole('heading', { name: 'Preguntas (0/20)' })).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Guardar actividad' }))
  expect(screen.getByRole('button', { name: /Información de la actividad/ }).getAttribute('aria-expanded')).toBe('true')
  expect(screen.queryByText('Alternativas')).toBeNull()
  expect(screen.queryByRole('dialog', { name: 'Nueva actividad' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Salir del editor' }))
  expect(ir).toHaveBeenCalledWith('/admin/actividades')
})

it('lista cinco columnas y lleva a la edición solo cuando el recurso lo permite', async () => {
  const id = '11111111-1111-4111-8111-111111111111'
  const ir = vi.fn()
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url === '/api/admin/catalogo') return response(catalogo)
    if (url.startsWith('/api/admin/actividades?')) return response({
      items: [{ id, titulo: 'Actividad general', descripcion: 'Descripción', estado: 'BORRADOR', tipoPractica: 'QUIZ',
        modeloId: null, modeloSlug: 'ojo-humano', modeloNombre: null, cantidadPreguntas: 0,
        cantidadCursosVinculados: 0, preguntas: [], puedeEditar: true, puedeEliminar: true, version: 1 }],
      page: 0, size: 5, totalElements: 1, totalPages: 1,
    })
    throw new Error(`Ruta inesperada: ${url}`)
  }))
  render(<AdminActividades ir={ir} />)
  expect(await screen.findByText('Actividad general')).toBeDefined()
  expect(screen.getAllByRole('columnheader').map(el => el.textContent?.trim())).toEqual([
    'Actividad', 'Modelo anatómico', 'Preguntas', 'Estado', 'Acciones',
  ])
  expect(screen.queryByText('Cursos')).toBeNull()
  expect(document.querySelector('.bibActThumb img')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Editar Actividad general' }))
  expect(ir).toHaveBeenCalledWith(`/admin/actividades/${id}/editar`)
})

it('protege una actividad publicada y confirma el regreso a borrador sin archivar', async () => {
  const id = '11111111-1111-4111-8111-111111111111'
  const cambios: string[] = []
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/admin/catalogo') return response(catalogo)
    if (url.startsWith('/api/admin/actividades?')) return response({ items: [{ id, titulo: 'Actividad publicada', descripcion: 'Descripción', estado: 'PUBLICADA', tipoPractica: 'QUIZ', modeloId: null, modeloSlug: 'ojo-humano', modeloNombre: null, cantidadPreguntas: 1, cantidadCursosVinculados: 0, preguntas: [], puedeEditar: false, puedeEliminar: true, version: 1 }], page: 0, size: 5, totalElements: 1, totalPages: 1 })
    if (url === '/api/auth/csrf') return response({ headerName: 'X-CSRF-TOKEN', token: 'prueba' })
    if (url === `/api/admin/actividades/${id}/estado` && init?.method === 'PATCH') { cambios.push(JSON.parse(String(init.body)).accion); return response({ id, estado: 'BORRADOR' }) }
    throw new Error(`Ruta inesperada: ${url}`)
  }))
  render(<AdminActividades />)
  fireEvent.click(await screen.findByRole('button', { name: 'Más acciones para Actividad publicada' }))
  expect(screen.queryByRole('menuitem', { name: 'Archivar' })).toBeNull()
  expect(screen.getByRole('menuitem', { name: 'Enviar a papelera' })).toBeDefined()
  fireEvent.click(screen.getByRole('menuitem', { name: 'Volver a borrador' }))
  expect(cambios).toHaveLength(0)
  expect(screen.getByRole('dialog', { name: 'Volver a borrador' })).toBeDefined()
  fireEvent.click(screen.getByRole('dialog', { name: 'Volver a borrador' }).querySelector('.axModalPie button:last-child')!)
  await waitFor(() => expect(cambios).toEqual(['BORRADOR']))
})

it('abre el editor de videos en una pantalla independiente', async () => {
  const ir = vi.fn()
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url.startsWith('/api/admin/videos?')) return response(emptyPage)
    void init
    throw new Error(`Ruta inesperada: ${url}`)
  }))
  render(<AdminVideos ir={ir} />)
  fireEvent.click(screen.getByRole('button', { name: 'Nuevo video' }))
  expect(ir).toHaveBeenCalledWith('/admin/videos/nuevo')
  expect(screen.queryByRole('dialog', { name: 'Nuevo video' })).toBeNull()
})

it('restaura desde la papelera mediante el contrato administrativo', async () => {
  const id = '11111111-1111-4111-8111-111111111111'
  const paths: string[] = []
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    paths.push(url)
    if (url.startsWith('/api/admin/papelera?')) return response({ ...emptyPage, items: [{ id, tipo: 'VIDEO_GENERAL', nombre: 'Video eliminado', estado: 'ELIMINADA', unidadNombre: 'Ojo humano', eliminadoEn: null, eliminadoPorNombre: null, version: 1 }], totalElements: 1 })
    if (url === '/api/auth/csrf') return response({ headerName: 'X-CSRF-TOKEN', token: 'prueba' })
    if (url === `/api/admin/papelera/VIDEO_GENERAL/${id}/restaurar` && init?.method === 'POST') return response({ id, estado: 'BORRADOR' })
    throw new Error(`Ruta inesperada: ${url}`)
  }))
  render(<AdminPapelera />)
  fireEvent.click(await screen.findByRole('button', { name: 'Restaurar Video eliminado' }))
  fireEvent.click(screen.getByRole('dialog').querySelector('.papModalBtn.principal')!)
  await waitFor(() => expect(paths).toContain(`/api/admin/papelera/VIDEO_GENERAL/${id}/restaurar`))
})

it('vuelve a la página anterior si la restauración vacía la última página', async () => {
  const id = '11111111-1111-4111-8111-111111111111'
  const item = { id, tipo: 'VIDEO_GENERAL', nombre: 'Video eliminado', estado: 'ELIMINADA', unidadNombre: 'Ojo humano', eliminadoEn: null, eliminadoPorNombre: null, version: 1 }
  const paginasConsultadas: number[] = []
  let restaurado = false
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url.startsWith('/api/admin/papelera?')) {
      const pagina = Number(new URL(url, 'http://localhost').searchParams.get('page'))
      paginasConsultadas.push(pagina)
      if (restaurado) return response({ ...emptyPage, page: pagina, totalPages: 1 })
      return response({ ...emptyPage, page: pagina, items: pagina === 1 ? [item] : [{ ...item, id: 'otro', nombre: 'Otro video' }], totalElements: 2, totalPages: 2 })
    }
    if (url === '/api/auth/csrf') return response({ headerName: 'X-CSRF-TOKEN', token: 'prueba' })
    if (url === `/api/admin/papelera/VIDEO_GENERAL/${id}/restaurar` && init?.method === 'POST') {
      restaurado = true
      return response({ id, estado: 'BORRADOR' })
    }
    throw new Error(`Ruta inesperada: ${url}`)
  }))
  render(<AdminPapelera />)
  fireEvent.click(await screen.findByRole('button', { name: 'Siguiente' }))
  await screen.findByText('Video eliminado')
  fireEvent.click(screen.getByRole('button', { name: 'Restaurar Video eliminado' }))
  fireEvent.click(screen.getByRole('dialog').querySelector('.papModalBtn.principal')!)
  await waitFor(() => expect(paginasConsultadas.slice(-2)).toEqual([1, 0]))
})

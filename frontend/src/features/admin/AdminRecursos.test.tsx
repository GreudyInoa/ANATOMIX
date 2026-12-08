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
  expect(await screen.findByRole('heading', { name: 'Actividades generales' })).toBeDefined()
  await waitFor(() => expect(urls.some(url => url.startsWith('/api/admin/actividades'))).toBe(true))
  expect(urls.some(url => url.startsWith('/api/docente'))).toBe(false)
})

it('crea un video general con los campos requeridos y CSRF', async () => {
  let creado: { path: string; body: Record<string, unknown>; csrf: string | null } | null = null
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/admin/catalogo') return response(catalogo)
    if (url.startsWith('/api/admin/videos?')) return response(emptyPage)
    if (url === '/api/auth/csrf') return response({ headerName: 'X-CSRF-TOKEN', token: 'prueba' })
    if (url === '/api/admin/videos' && init?.method === 'POST') {
      creado = { path: url, body: JSON.parse(String(init.body)), csrf: new Headers(init.headers).get('X-CSRF-TOKEN') }
      return response({ id: 'video-prueba' }, 201)
    }
    throw new Error(`Ruta inesperada: ${url}`)
  }))
  render(<AdminVideos />)
  fireEvent.click(screen.getByRole('button', { name: 'Nuevo video' }))
  const dialog = screen.getByRole('dialog', { name: 'Nuevo video' })
  await waitFor(() => expect(dialog.querySelector('option[value="' + unidadId + '"]')).not.toBeNull())
  fireEvent.change(dialog.querySelector('select')!, { target: { value: unidadId } })
  fireEvent.change(dialog.querySelector('input[maxlength="200"]')!, { target: { value: 'Video del ojo' } })
  fireEvent.change(dialog.querySelector('textarea')!, { target: { value: 'Descripción educativa.' } })
  fireEvent.change(dialog.querySelector('input[type="url"]')!, { target: { value: 'https://www.youtube.com/watch?v=M7lc1UVf-VE' } })
  const inputs = dialog.querySelectorAll('input[maxlength="200"]')
  fireEvent.change(inputs[1], { target: { value: 'Fuente de prueba' } })
  fireEvent.click(screen.getByRole('button', { name: 'Guardar video' }))
  await waitFor(() => expect(creado).not.toBeNull())
  expect(creado).toMatchObject({ path: '/api/admin/videos', csrf: 'prueba', body: { titulo: 'Video del ojo', unidadId, fuente: 'Fuente de prueba', publicar: false } })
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
  fireEvent.click(await screen.findByRole('button', { name: 'Restaurar' }))
  fireEvent.click(screen.getByRole('dialog').querySelector('.adminRecursoBtn.principal')!)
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
  fireEvent.click(screen.getByRole('button', { name: 'Restaurar' }))
  fireEvent.click(screen.getByRole('dialog').querySelector('.adminRecursoBtn.principal')!)
  await waitFor(() => expect(paginasConsultadas.slice(-2)).toEqual([1, 0]))
})

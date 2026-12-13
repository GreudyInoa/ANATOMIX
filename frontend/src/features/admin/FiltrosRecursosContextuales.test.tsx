import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { AdminActividades } from './AdminActividades'
import { AdminVideos } from './AdminVideos'

const modeloId = '00000000-0000-0000-0000-000000000101'
const pagina = { items: [], page: 0, size: 5, totalElements: 0, totalPages: 0 }
const catalogo = { unidades: [{ id: '00000000-0000-0000-0000-000000000001', nombre: 'Ojo humano', slug: 'ojo-humano', estado: 'DISPONIBLE', modelos: [{ id: modeloId, versionActivo: '1.0', estado: 'EN_REVISION', estructuras: [] }] }] }

afterEach(() => { cleanup(); vi.unstubAllGlobals(); history.replaceState(null, '', '/') })

function prepararFetch() {
  const consultas: string[] = []
  vi.stubGlobal('fetch', vi.fn(async (ruta: string) => {
    consultas.push(ruta)
    return { ok: true, json: async () => ruta === '/api/admin/catalogo' ? catalogo : pagina }
  }))
  return consultas
}

it('mantiene modelo y estado de actividades en URL y permite cambiarlos después', async () => {
  history.replaceState(null, '', `/admin/actividades?modeloId=${modeloId}&estado=PUBLICADA`)
  const consultas = prepararFetch()
  const vista = render(<AdminActividades />)
  await waitFor(() => expect(consultas.some(ruta => ruta.startsWith('/api/admin/actividades?') && ruta.includes(`modeloId=${modeloId}`) && ruta.includes('estado=PUBLICADA'))).toBe(true))
  expect(screen.getByRole('combobox', { name: 'Filtrar por estado' }).textContent).toContain('Publicada')
  fireEvent.click(screen.getByRole('combobox', { name: 'Filtrar por estado' }))
  fireEvent.click(screen.getByRole('option', { name: 'Borrador' }))
  await waitFor(() => expect(location.search).toContain('estado=BORRADOR'))
  vista.unmount()
  render(<AdminActividades />)
  expect(screen.getByRole('combobox', { name: 'Filtrar por estado' }).textContent).toContain('Borrador')
  history.replaceState(null, '', '/admin/actividades')
  cleanup()
  const generales = prepararFetch()
  render(<AdminActividades />)
  await waitFor(() => expect(generales.some(ruta => ruta.startsWith('/api/admin/actividades?'))).toBe(true))
  expect(generales.find(ruta => ruta.startsWith('/api/admin/actividades?'))).not.toContain('modeloId=')
  expect(screen.getByRole('combobox', { name: 'Filtrar por estado' }).textContent).toContain('Todos')
})

it('aplica modelo, estado y orden a videos y los conserva al recargar', async () => {
  history.replaceState(null, '', `/admin/videos?modeloId=${modeloId}&estado=PUBLICADA&q=iris&page=2`)
  const consultas = prepararFetch()
  const vista = render(<AdminVideos />)
  await waitFor(() => expect(consultas.some(ruta => ruta.startsWith('/api/admin/videos?') && ruta.includes(`modeloId=${modeloId}`) && ruta.includes('estado=PUBLICADA') && ruta.includes('q=iris') && ruta.includes('page=2'))).toBe(true))
  expect((screen.getByRole('searchbox', { name: 'Buscar videos' }) as HTMLInputElement).value).toBe('iris')
  expect(screen.getByRole('combobox', { name: 'Filtrar por modelo anatómico' }).textContent).toContain('Ojo humano')
  fireEvent.click(screen.getByRole('combobox', { name: 'Ordenar recursos' }))
  fireEvent.click(screen.getByRole('option', { name: 'Título A–Z' }))
  await waitFor(() => expect(location.search).toContain('sort=titulo%2Casc'))
  vista.unmount()
  render(<AdminVideos />)
  expect(screen.getByRole('combobox', { name: 'Ordenar recursos' }).textContent).toContain('Título A–Z')
  history.replaceState(null, '', '/admin/videos')
  cleanup()
  const generales = prepararFetch()
  render(<AdminVideos />)
  await waitFor(() => expect(generales.some(ruta => ruta.startsWith('/api/admin/videos?'))).toBe(true))
  expect(generales.find(ruta => ruta.startsWith('/api/admin/videos?'))).not.toContain('modeloId=')
  expect(screen.getByRole('combobox', { name: 'Filtrar por estado' }).textContent).toContain('Todos')
})

it('muestra los cinco modelos compartidos y bloquea los futuros en ambos módulos', async () => {
  history.replaceState(null, '', '/admin/actividades')
  prepararFetch()
  const vista = render(<AdminActividades />)
  await waitFor(() => expect(screen.getByRole('combobox', { name: 'Filtrar por modelo anatómico' }).textContent).toContain('Todos'))
  fireEvent.click(screen.getByRole('combobox', { name: 'Filtrar por modelo anatómico' }))
  await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(6))
  expect(screen.getByRole('option', { name: /Corazón.*Próximamente/ }).getAttribute('aria-disabled')).toBe('true')
  expect(screen.getByRole('option', { name: /Oído humano.*Próximamente/ }).getAttribute('aria-disabled')).toBe('true')
  expect(screen.getByRole('option', { name: /Pulmones.*Próximamente/ }).getAttribute('aria-disabled')).toBe('true')
  expect(screen.getByRole('option', { name: /Cráneo.*Próximamente/ }).getAttribute('aria-disabled')).toBe('true')
  vista.unmount()
  render(<AdminVideos />)
  fireEvent.click(screen.getByRole('combobox', { name: 'Filtrar por modelo anatómico' }))
  await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(6))
})

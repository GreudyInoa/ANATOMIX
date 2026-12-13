import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { RecursosModeloResumen } from './RecursosModeloResumen'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
})

const modeloId = '00000000-0000-0000-0000-000000000201'

it('muestra solo tres actividades publicadas, el total real y abre su visor sin crear intentos', async () => {
  const consultas: string[] = []
  vi.stubGlobal('fetch', vi.fn(async (ruta: string) => {
    consultas.push(ruta)
    if (ruta.includes('/api/admin/actividades?')) return { ok: true, json: async () => ({ items: [1, 2, 3].map(n => ({ id: `actividad-${n}`, titulo: `Actividad ${n}`, cantidadPreguntas: n, preguntas: [], estado: 'PUBLICADA' })), totalElements: 7, page: 0, totalPages: 3 }) }
    return { ok: true, json: async () => ({ id: 'actividad-1', titulo: 'Actividad 1', cantidadPreguntas: 1, preguntas: [], estado: 'PUBLICADA' }) }
  }))
  const ir = vi.fn()
  render(<RecursosModeloResumen tipo="actividades" modeloId={modeloId} ir={ir} />)
  fireEvent.click(screen.getByText('Actividades educativas'))
  expect(await screen.findByText('Actividad 1')).toBeDefined()
  expect(screen.getAllByRole('button', { name: 'Ver actividad' })).toHaveLength(3)
  expect(screen.getByText('Mostrando 3 de 7')).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Ver todas' }))
  expect(ir).toHaveBeenCalledWith(`/admin/actividades?modeloId=${modeloId}&estado=PUBLICADA`)
  fireEvent.click(screen.getAllByRole('button', { name: 'Ver actividad' })[0])
  await waitFor(() => expect(consultas.some(ruta => ruta.endsWith('/actividad-1'))).toBe(true))
  expect(consultas.every(ruta => !ruta.includes('/intentos'))).toBe(true)
  expect(consultas[0]).toContain(`modeloId=${modeloId}`)
  expect(consultas[0]).toContain('estado=PUBLICADA')
  fireEvent.click(await screen.findByRole('button', { name: 'Cerrar previsualización' }))
})

it('muestra estado vacío para videos publicados del modelo', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ items: [], totalElements: 0, page: 0, totalPages: 0 }) })))
  render(<RecursosModeloResumen tipo="videos" modeloId={modeloId} ir={vi.fn()} />)
  fireEvent.click(screen.getByText('Videos educativos'))
  expect(await screen.findByText('No hay videos educativos publicados para este modelo.')).toBeDefined()
  expect(within(screen.getByText('Videos educativos').closest('details')!).queryByText(/Mostrando/)).toBeNull()
})

it('muestra tres recursos sin el resumen de paginación cuando el total es tres', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ items: [1, 2, 3].map(numero => ({ id: `video-${numero}`, titulo: `Video ${numero}`, descripcion: '', estado: 'PUBLICADA', youtubeVideoId: null, archivoLocal: true, version: 1 })), totalElements: 3, page: 0, totalPages: 1 }) })))
  render(<RecursosModeloResumen tipo="videos" modeloId={modeloId} ir={vi.fn()} />)
  fireEvent.click(screen.getByText('Videos educativos'))
  expect(await screen.findByText('Video 1')).toBeDefined()
  expect(screen.getAllByRole('button', { name: 'Ver video' })).toHaveLength(3)
  expect(screen.queryByText(/Mostrando/)).toBeNull()
})

it('muestra la miniatura y abre el reproductor del video publicado', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ items: [{ id: 'video-1', titulo: 'Video del ojo', descripcion: '', estado: 'PUBLICADA', youtubeVideoId: 'dQw4w9WgXcQ', urlExterna: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', archivoLocal: false, version: 1 }], totalElements: 1, page: 0, totalPages: 1 }) })))
  render(<RecursosModeloResumen tipo="videos" modeloId={modeloId} ir={vi.fn()} />)
  fireEvent.click(screen.getByText('Videos educativos'))
  expect(await screen.findByText('Video del ojo')).toBeDefined()
  expect(document.querySelector('.adminCatalogoRecursoMiniatura img')?.getAttribute('src')).toContain('dQw4w9WgXcQ')
  fireEvent.click(screen.getByRole('button', { name: 'Ver video' }))
  expect(await screen.findByRole('dialog')).toBeDefined()
})

it('aísla recursos de modelos distintos al cambiar de contexto', async () => {
  const otroModelo = '00000000-0000-0000-0000-000000000102'
  vi.stubGlobal('fetch', vi.fn(async (ruta: string) => {
    const nombre = ruta.includes(`modeloId=${otroModelo}`) ? 'Actividad del corazón' : 'Actividad del ojo'
    return { ok: true, json: async () => ({ items: [{ id: nombre, titulo: nombre, cantidadPreguntas: 1, estado: 'PUBLICADA' }], totalElements: 1, page: 0, totalPages: 1 }) }
  }))
  const vista = render(<RecursosModeloResumen tipo="actividades" modeloId={modeloId} ir={vi.fn()} />)
  fireEvent.click(screen.getByText('Actividades educativas'))
  expect(await screen.findByText('Actividad del ojo')).toBeDefined()
  vista.rerender(<RecursosModeloResumen tipo="actividades" modeloId={otroModelo} ir={vi.fn()} />)
  expect(screen.queryByText('Actividad del ojo')).toBeNull()
  expect(await screen.findByText('Actividad del corazón')).toBeDefined()
})

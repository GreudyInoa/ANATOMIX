import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { borrarCsrf } from '../../lib/api'
import { PasoMateriales } from './MaterialesCurso'

const respuesta = (datos: unknown) => ({ ok: true, status: 200, json: async () => datos })
const pagina = { items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 }

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
})
afterEach(() => { cleanup(); borrarCsrf(); vi.unstubAllGlobals() })

it('crea un video general del curso sin pedir estructura anatómica', async () => {
  const guardar = vi.fn()
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/auth/csrf') return respuesta({ headerName: 'X-CSRF-TOKEN', token: 'prueba' })
    if (url.startsWith('/api/docente/cursos/curso/recursos?')) return respuesta(pagina)
    if (url === '/api/docente/cursos/curso/recursos/videos' && init?.method === 'POST') {
      guardar(JSON.parse(String(init.body)))
      return respuesta({ id: 'video' })
    }
    throw new Error(`Ruta inesperada: ${url}`)
  }))
  render(<PasoMateriales cursoId="curso" selecciones={[]} itemsCatalogo={[]} onCambioResumen={vi.fn()} onCambioSucio={vi.fn()} />)
  fireEvent.click(screen.getByRole('button', { name: /Agregar material/ }))
  fireEvent.click(screen.getByRole('menuitem', { name: /Agregar video de YouTube/ }))
  fireEvent.change(screen.getByLabelText(/Título \*/), { target: { value: 'Video de apoyo' } })
  fireEvent.change(screen.getByLabelText(/Enlace HTTPS de YouTube/), { target: { value: 'https://www.youtube.com/watch?v=abc123' } })
  expect(screen.queryByLabelText(/Estructura anatómica/)).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Agregar video' }))
  await waitFor(() => expect(guardar).toHaveBeenCalledWith(expect.objectContaining({ modeloId: null, estructuraId: null })))
})

it('mantiene la estructura específica de un video existente al editar sus datos', async () => {
  const recurso = { id: 'video', cursoId: 'curso', subtipo: 'VIDEO_YOUTUBE', titulo: 'Video del iris', descripcion: 'Descripción', estado: 'ACTIVO', version: 2, modeloId: 'ojo', modeloNombre: 'Ojo humano', estructuraId: 'iris', estructuraNombre: 'Iris', urlExterna: 'https://www.youtube.com/watch?v=abc123', youtubeVideoId: 'abc123', nombreOriginal: null, mimeType: null, tamanoBytes: null, creadoEn: '2026-12-01T00:00:00Z', actualizadoEn: '2026-12-01T00:00:00Z' }
  const guardar = vi.fn()
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/auth/csrf') return respuesta({ headerName: 'X-CSRF-TOKEN', token: 'prueba' })
    if (url.startsWith('/api/docente/cursos/curso/recursos?')) return respuesta({ items: [recurso], page: 0, size: 20, totalElements: 1, totalPages: 1 })
    if (url === '/api/docente/cursos/curso/recursos/video/video' && init?.method === 'PUT') { guardar(JSON.parse(String(init.body))); return respuesta(recurso) }
    throw new Error(`Ruta inesperada: ${url}`)
  }))
  render(<PasoMateriales cursoId="curso" selecciones={[{ modeloId: 'ojo', estructuraIds: ['iris'] }]} itemsCatalogo={[]} onCambioResumen={vi.fn()} onCambioSucio={vi.fn()} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Editar Video del iris' }))
  expect(screen.queryByLabelText(/Estructura anatómica/)).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
  await waitFor(() => expect(guardar).toHaveBeenCalledWith(expect.objectContaining({ modeloId: 'ojo', estructuraId: 'iris', version: 2 })))
})

it('sube un archivo general del curso con el selector de archivo en español', async () => {
  const guardar = vi.fn()
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/auth/csrf') return respuesta({ headerName: 'X-CSRF-TOKEN', token: 'prueba' })
    if (url.startsWith('/api/docente/cursos/curso/recursos?')) return respuesta(pagina)
    if (url === '/api/docente/cursos/curso/recursos/archivos' && init?.method === 'POST') { guardar(init.body); return respuesta({ id: 'archivo' }) }
    throw new Error(`Ruta inesperada: ${url}`)
  }))
  render(<PasoMateriales cursoId="curso" selecciones={[]} itemsCatalogo={[]} onCambioResumen={vi.fn()} onCambioSucio={vi.fn()} />)
  fireEvent.click(screen.getByRole('button', { name: /Agregar material/ }))
  fireEvent.click(screen.getByRole('menuitem', { name: /Subir archivo/ }))
  fireEvent.change(screen.getByLabelText(/Título \*/), { target: { value: 'Guía' } })
  expect(screen.getByText('Seleccionar archivo')).toBeDefined()
  fireEvent.change(screen.getByLabelText('Archivo *'), { target: { files: [new File(['%PDF-1.4'], 'guia.pdf', { type: 'application/pdf' })] } })
  fireEvent.click(screen.getByRole('button', { name: 'Subir archivo' }))
  await waitFor(() => expect(guardar).toHaveBeenCalledOnce())
  const cuerpo = guardar.mock.calls[0][0] as FormData
  expect(cuerpo.has('datos')).toBe(true)
  expect((cuerpo.get('archivo') as File).name).toBe('guia.pdf')
})

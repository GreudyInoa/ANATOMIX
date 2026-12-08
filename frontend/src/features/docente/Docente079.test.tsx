import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { borrarCsrf } from '../../lib/api'
import { Perfil } from '../perfil/Perfil'
import { Cursos } from './Cursos'
import { EspacioDocente } from './Docente'

const sesion = { usuarioId: '00000000-0000-0000-0000-000000000001', nombre: 'Camila Prueba', capacidades: ['ESTUDIANTE', 'DOCENTE'] }
const curso = { id: '11111111-1111-4111-8111-111111111111', nombre: 'Anatomía del ojo', descripcion: 'Descripción conservada', estado: 'BORRADOR', docenteId: sesion.usuarioId, version: 1, creadoEn: '2026-12-01T10:00:00Z', actualizadoEn: '2026-12-04T10:00:00Z', eliminadoEn: null, restauradoEn: null, duracionSemanas: null, seleccionesAnatomicas: [], cantidadInscritos: 2 }
const pagina = { items: [curso], page: 0, size: 8, totalElements: 1, totalPages: 1 }
const respuesta = (datos: unknown, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => datos })

afterEach(() => { cleanup(); borrarCsrf(); vi.unstubAllGlobals() })

it('muestra Inicio con datos reales y abre el formulario existente para crear curso', async () => {
  const ir = vi.fn()
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url === '/api/me/solicitud-docente') return respuesta({}, 404)
    if (url.startsWith('/api/docente/cursos?')) return respuesta(pagina)
    if (url.startsWith('/api/docente/actividades?')) return respuesta({ ...pagina, items: [], totalElements: 4 })
    if (url.startsWith('/api/docente/estudiantes?')) return respuesta({ resumen: { estudiantesUnicos: 2 }, items: [] })
    throw new Error(`Ruta inesperada: ${url}`)
  }))
  render(<EspacioDocente ruta="/docente" sesion={sesion} ir={ir} salir={vi.fn()} actualizarSesion={vi.fn()} />)
  expect(await screen.findByText('Anatomía del ojo')).toBeDefined()
  expect(screen.getByText(/Hola, Camila/)).toBeDefined()
  expect(screen.getByText('4')).toBeDefined()
  expect(screen.queryByText('Actividad reciente')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Mi solicitud' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: /Crear curso/ }))
  expect(ir).toHaveBeenCalledWith('/docente/cursos/nuevo')
})

it('mantiene las operaciones de Cursos en la lista compacta y el acceso a Papelera', async () => {
  const patch = vi.fn()
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url.startsWith('/api/docente/cursos?')) return respuesta(pagina)
    if (url === '/api/auth/csrf') return respuesta({ headerName: 'X-CSRF-TOKEN', token: 'prueba' })
    if (url === `/api/docente/cursos/${curso.id}/estado` && init?.method === 'PATCH') { patch(JSON.parse(String(init.body))); return respuesta({ ...curso, estado: 'PUBLICADO' }) }
    throw new Error(`Ruta inesperada: ${url}`)
  }))
  const papelera = vi.fn()
  render(<Cursos onAbrirPapelera={papelera} />)
  expect(await screen.findByText('Anatomía del ojo')).toBeDefined()
  expect(screen.getByText('2 estudiantes')).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Papelera' }))
  expect(papelera).toHaveBeenCalledOnce()
  fireEvent.click(screen.getByRole('button', { name: /Más acciones para Anatomía del ojo/ }))
  fireEvent.click(screen.getByRole('menuitem', { name: 'Publicar' }))
  await waitFor(() => expect(patch).toHaveBeenCalledWith({ version: 1, estado: 'PUBLICADO' }))
})

it('conserva la consulta de solicitud desde el perfil docente aprobado', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url === '/api/me') return respuesta({ usuarioId: sesion.usuarioId, nombre: sesion.nombre, email: 'docente@example.test', capacidades: sesion.capacidades })
    throw new Error(`Ruta inesperada: ${url}`)
  }))
  const ir = vi.fn()
  render(<Perfil sesion={sesion} contexto="docente" estado="APROBADA" ir={ir} salir={vi.fn()} actualizarSesion={vi.fn()} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Ver solicitud' }))
  expect(ir).toHaveBeenCalledWith('/docente/solicitud')
})

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { NotificacionesProvider } from '../../components/Notificaciones'
import { borrarCsrf, type Curso } from '../../lib/api'
import { Cursos } from './Cursos'
import { FlujoCurso } from './FlujoCurso'

const curso: Curso = {
  id: '11111111-1111-4111-8111-111111111111', docenteId: '22222222-2222-4222-8222-222222222222',
  nombre: 'Curso del ojo', descripcion: 'Descripción', duracionSemanas: 2, estado: 'BORRADOR', version: 1,
  versionReglaEducativa: 3,
  creadoEn: '2026-12-01T00:00:00Z', actualizadoEn: '2026-12-01T00:00:00Z', eliminadoEn: null, restauradoEn: null,
  cantidadInscritos: 0, seleccionesAnatomicas: [{ modeloId: 'ojo', estructuraIds: ['iris'] }],
}
const catalogo = { unidades: [
  { id: 'unidad-ojo', nombre: 'Ojo humano', slug: 'ojo', modelos: [{ id: 'ojo', versionActivo: '1', estado: 'DISPONIBLE', revision: '', autor: '', licencia: '', estructuras: [{ id: 'iris', meshKey: 'iris', nombre: 'Iris', orden: 1 }, { id: 'retina', meshKey: 'retina', nombre: 'Retina', orden: 2 }] }] },
  { id: 'unidad-oido', nombre: 'Oído humano', slug: 'oido', modelos: [{ id: 'oido', versionActivo: '1', estado: 'DISPONIBLE', revision: '', autor: '', licencia: '', estructuras: [{ id: 'coclea', meshKey: 'coclea', nombre: 'Cóclea', orden: 1 }, { id: 'timpano', meshKey: 'timpano', nombre: 'Tímpano', orden: 2 }] }] },
] }
const respuesta = (datos: unknown) => ({ ok: true, status: 200, json: async () => datos })

afterEach(() => { cleanup(); borrarCsrf(); vi.unstubAllGlobals() })

it('Enter en datos básicos no avanza ni guarda el curso', async () => {
  const escritura = vi.fn()
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method && init.method !== 'GET') escritura(url)
    if (url === '/api/docente/catalogo-anatomia') return respuesta(catalogo)
    if (url.endsWith('/recursos?page=0&size=1')) return respuesta({ totalElements: 0 })
    if (url.endsWith('/practicas?page=0&size=1')) return respuesta({ totalElements: 0 })
    if (url.endsWith('/examen')) return respuesta({ configurado: false, cantidadPreguntas: 0, puntajeTotal: 0, tiempoLimiteMinutos: 40, intentosPermitidos: 1, porcentajeAprobacion: 70 })
    throw new Error(`Ruta inesperada: ${url}`)
  }))
  render(<NotificacionesProvider><FlujoCurso curso={curso} cancelar={vi.fn()} guardado={vi.fn()} /></NotificacionesProvider>)
  fireEvent.submit(screen.getByLabelText(/Nombre del curso/).closest('form')!)
  expect(screen.getByRole('button', { name: '1. Datos básicos' }).getAttribute('aria-current')).toBe('step')
  expect(escritura).not.toHaveBeenCalled()
})

it('guarda un modelo nuevo con todas sus estructuras y conserva las del curso existente', async () => {
  const guardar = vi.fn()
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/auth/csrf') return respuesta({ headerName: 'X-CSRF-TOKEN', token: 'prueba' })
    if (url === '/api/docente/catalogo-anatomia') return respuesta(catalogo)
    if (url.endsWith('/recursos?page=0&size=1')) return respuesta({ totalElements: 0 })
    if (url.endsWith('/practicas?page=0&size=1')) return respuesta({ totalElements: 0 })
    if (url.endsWith('/examen')) return respuesta({ configurado: false, cantidadPreguntas: 0, puntajeTotal: 0, tiempoLimiteMinutos: 40, intentosPermitidos: 1, porcentajeAprobacion: 70 })
    if (url === `/api/docente/cursos/${curso.id}` && init?.method === 'PUT') {
      const body = JSON.parse(String(init.body))
      guardar(body)
      return respuesta({ ...curso, ...body, version: 2 })
    }
    throw new Error(`Ruta inesperada: ${url}`)
  }))
  const guardado = vi.fn()
  render(<NotificacionesProvider><FlujoCurso curso={curso} cancelar={vi.fn()} guardado={guardado} /></NotificacionesProvider>)
  fireEvent.click(screen.getByRole('button', { name: '2. Anatomía' }))
  fireEvent.click(await screen.findByRole('button', { name: /Añadir modelo/ }))
  fireEvent.click(screen.getByRole('button', { name: /Oído humanoSistema sensorial/ }))
  fireEvent.click(screen.getByRole('button', { name: /Guardar y salir/ }))
  await waitFor(() => expect(guardar).toHaveBeenCalledWith(expect.objectContaining({
    version: 1,
    seleccionesAnatomicas: [
      { modeloId: 'ojo', estructuraIds: ['iris'] },
      { modeloId: 'oido', estructuraIds: ['coclea', 'timpano'] },
    ],
  })))
  expect(guardado).toHaveBeenCalledOnce()
})

it('muestra advertencia flotante al intentar avanzar sin práctica y permite continuar al completarla', async () => {
  let conPractica = false
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url === '/api/docente/catalogo-anatomia') return respuesta(catalogo)
    if (url.endsWith('/recursos?page=0&size=1')) return respuesta({ totalElements: 0 })
    if (url.includes('/practicas?')) {
      const items = conPractica ? [{
        id: 'p1', cursoId: curso.id, titulo: 'Práctica', descripcion: 'Desc', tipoPractica: 'QUIZ', modo: 'CURSO',
        estado: 'BORRADOR', orden: 0, version: 1, modeloId: 'ojo', modeloNombre: 'Ojo humano', modeloSlug: 'ojo',
        estructuras: [], cantidadPreguntas: 5, preguntasObjetivo: 5, origenIncorporacion: 'CREADA', disponibleBiblioteca: true,
        exclusivaDelCurso: true, compartida: false, cantidadCursosVinculados: 1, tieneIntentos: false,
        puedeEditar: true, puedeEliminar: true, creadoEn: '2026-12-01T00:00:00Z', actualizadoEn: '2026-12-01T00:00:00Z', agregadoEn: '2026-12-01T00:00:00Z', preguntas: [],
      }] : []
      return respuesta({ items, page: 0, size: 20, totalElements: items.length, totalPages: items.length ? 1 : 0 })
    }
    if (url.endsWith('/examen')) return respuesta({ configurado: false, titulo: 'Examen final', instrucciones: '', estado: 'BORRADOR', tiempoLimiteMinutos: 40, intentosPermitidos: 1, porcentajeAprobacion: 70, cantidadPreguntas: 0, puntajeTotal: 0, tieneIntentos: false, puedeEditar: true, version: 0, preguntas: [] })
    throw new Error(`Ruta inesperada: ${url}`)
  }))

  render(<NotificacionesProvider><FlujoCurso curso={curso} cancelar={vi.fn()} guardado={vi.fn()} /></NotificacionesProvider>)
  fireEvent.click(screen.getByRole('button', { name: '4. Prácticas' }))
  await screen.findByText(/Este curso aún no tiene práctica/i)

  fireEvent.click(screen.getByRole('button', { name: 'Siguiente →' }))
  expect(await screen.findByText('Añade la práctica de Ojo humano antes de continuar.')).toBeDefined()

  conPractica = true
  fireEvent.click(screen.getByRole('button', { name: 'Siguiente →' }))
  expect(await screen.findByRole('heading', { name: 'Examen final' })).toBeDefined()
})

it('muestra notificación flotante clara cuando se rechaza la publicación del curso', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/auth/csrf') return respuesta({ headerName: 'X-CSRF-TOKEN', token: 'prueba' })
    if (url.startsWith('/api/docente/cursos?')) {
      return respuesta({ items: [curso], page: 0, size: 8, totalElements: 1, totalPages: 1 })
    }
    if (url === `/api/docente/cursos/${curso.id}/estado` && init?.method === 'PATCH') {
      return {
        ok: false,
        status: 400,
        json: async () => ({ title: 'Solicitud inválida', detail: 'Falta la práctica del modelo Ojo humano.' }),
      }
    }
    throw new Error(`Ruta inesperada: ${url}`)
  }))

  render(<NotificacionesProvider><Cursos /></NotificacionesProvider>)
  expect(await screen.findByText('Curso del ojo')).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Más acciones para Curso del ojo' }))
  fireEvent.click(screen.getByRole('menuitem', { name: 'Publicar' }))

  expect(await screen.findByText('No se puede publicar el curso. Falta la práctica del modelo Ojo humano.')).toBeDefined()
})

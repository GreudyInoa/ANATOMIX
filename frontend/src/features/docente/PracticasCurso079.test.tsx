import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { borrarCsrf, type PracticaCurso } from '../../lib/api'
import { NotificacionesProvider } from '../../components/Notificaciones'
import { PasoPracticas } from './PracticasCurso'
import type { ItemCatalogo } from './AnatomiaCurso'

const practica: PracticaCurso = {
  id: 'practica', cursoId: 'curso', titulo: 'Práctica del ojo', descripcion: 'Repasa el ojo', tipoPractica: 'QUIZ', modo: 'PRIVADA_CURSO', estado: 'BORRADOR', orden: 0, version: 1,
  modeloId: 'ojo', modeloNombre: 'Ojo humano', modeloSlug: 'ojo', estructuras: [{ id: 'iris', nombre: 'Iris' }], cantidadPreguntas: 1,
  exclusivaDelCurso: true, compartida: false, cantidadCursosVinculados: 1, tieneIntentos: false, puedeEditar: true, puedeEliminar: true,
  creadoEn: '2026-12-01T00:00:00Z', actualizadoEn: '2026-12-01T00:00:00Z', agregadoEn: '2026-12-01T00:00:00Z',
  preguntas: [{ id: 'pregunta', tipo: 'ALTERNATIVAS', enunciado: '¿Qué parte regula la luz?', explicacion: 'El iris.', puntos: 1, orden: 0, seleccionMultiple: false,
    opciones: [{ id: 'a', texto: 'Iris', orden: 0, correcta: true }, { id: 'b', texto: 'Retina', orden: 1, correcta: false }, { id: 'c', texto: 'Córnea', orden: 2, correcta: false }, { id: 'd', texto: 'Cristalino', orden: 3, correcta: false }] }],
}
const item: ItemCatalogo = { clave: 'ojo', modeloId: 'ojo', nombre: 'Ojo humano', slug: 'ojo', sistema: 'Sistema sensorial', imagen: '/ojo.webp', disponible: true,
  estructuras: [{ id: 'iris', meshKey: 'iris', nombre: 'Iris', orden: 0 }, { id: 'retina', meshKey: 'retina', nombre: 'Retina', orden: 1 }] }
const respuesta = (datos: unknown) => ({ ok: true, status: 200, json: async () => datos })

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
})
afterEach(() => { cleanup(); borrarCsrf(); vi.unstubAllGlobals() })

it('conserva la asociación específica de una práctica existente al editarla sin selector de estructuras', async () => {
  const guardar = vi.fn()
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/auth/csrf') return respuesta({ headerName: 'X-CSRF-TOKEN', token: 'prueba' })
    if (url.startsWith('/api/docente/cursos/curso/practicas?')) return respuesta({ items: [practica], page: 0, size: 20, totalElements: 1, totalPages: 1 })
    if (url === '/api/docente/cursos/curso/practicas/practica' && init?.method === 'PUT') { guardar(JSON.parse(String(init.body))); return respuesta(practica) }
    if (url === '/api/docente/cursos/curso/practicas/practica') return respuesta(practica)
    throw new Error(`Ruta inesperada: ${url}`)
  }))
  render(<PasoPracticas cursoId="curso" selecciones={[{ modeloId: 'ojo', estructuraIds: ['iris', 'retina'] }]} itemsCatalogo={[item]} onCambioResumen={vi.fn()} onCambioSucio={vi.fn()} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Editar Práctica del ojo' }))
  expect(await screen.findByRole('button', { name: 'Guardar cambios' })).toBeDefined()
  expect(screen.queryByText(/Estructuras \(/)).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
  await waitFor(() => expect(guardar).toHaveBeenCalledWith(expect.objectContaining({ modeloId: 'ojo', estructuraIds: ['iris'] })))
})

it('reutiliza una actividad de la biblioteca mediante vínculo, sin crear una copia', async () => {
  const asociar = vi.fn()
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/auth/csrf') return respuesta({ headerName: 'X-CSRF-TOKEN', token: 'prueba' })
    if (url.startsWith('/api/docente/cursos/curso/practicas/disponibles?')) return respuesta({ items: [{ id: 'actividad-existente', titulo: 'Repaso', descripcion: 'Repaso', tipoPractica: 'QUIZ', modo: 'PUBLICA', estado: 'BORRADOR', modeloId: null, modeloNombre: null, modeloSlug: null, cantidadPreguntas: 1, cantidadEstructuras: 0, cantidadCursosVinculados: 0, compatibleConCurso: true, motivoIncompatibilidad: null, actualizadoEn: '2026-12-01T00:00:00Z' }], page: 0, size: 8, totalElements: 1, totalPages: 1 })
    if (url.startsWith('/api/docente/cursos/curso/practicas?')) return respuesta({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 })
    if (url === '/api/docente/cursos/curso/practicas/asociar' && init?.method === 'POST') { asociar(JSON.parse(String(init.body))); return respuesta([]) }
    throw new Error(`Ruta inesperada: ${url}`)
  }))
  render(<PasoPracticas cursoId="curso" selecciones={[]} itemsCatalogo={[]} onCambioResumen={vi.fn()} onCambioSucio={vi.fn()} />)
  fireEvent.click(screen.getByRole('button', { name: 'Desde mi biblioteca' }))
  fireEvent.click(await screen.findByRole('checkbox'))
  fireEvent.click(screen.getByRole('button', { name: 'Añadir (1)' }))
  await waitFor(() => expect(asociar).toHaveBeenCalledWith({ actividadIds: ['actividad-existente'] }))
})

it('en un curso nuevo con práctica muestra consulta y edición sin ofrecer otra alta', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.startsWith('/api/docente/cursos/curso/practicas?')) return respuesta({ items: [practica], page: 0, size: 20, totalElements: 1, totalPages: 1 })
    if (url === '/api/docente/cursos/curso/practicas/practica') return respuesta(practica)
    throw new Error(`Ruta inesperada: ${url}`)
  }))
  render(<PasoPracticas cursoId="curso" reglaEducativaNueva selecciones={[]} itemsCatalogo={[]} onCambioResumen={vi.fn()} onCambioSucio={vi.fn()} />)
  expect(await screen.findByText('Práctica del ojo')).toBeDefined()
  expect(screen.queryByRole('button', { name: 'Crear práctica' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Desde mi biblioteca' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Más acciones para Práctica del ojo' }))
  expect(screen.getByRole('menuitem', { name: 'Previsualizar' })).toBeDefined()
  expect(screen.getByRole('button', { name: 'Editar Práctica del ojo' })).toBeDefined()
})

it('retira una práctica en borrador, notifica y vuelve a mostrar Crear práctica y Desde mi biblioteca', async () => {
  let retirada = false
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/auth/csrf') return respuesta({ headerName: 'X-CSRF-TOKEN', token: 'prueba' })
    if (url === '/api/docente/cursos/curso/practicas/practica' && init?.method === 'DELETE') {
      retirada = true
      return respuesta(null)
    }
    if (url.startsWith('/api/docente/cursos/curso/practicas?')) {
      const items = retirada ? [] : [{ ...practica, modeloId: 'ojo' }]
      return respuesta({ items, page: 0, size: 20, totalElements: items.length, totalPages: items.length ? 1 : 0 })
    }
    throw new Error(`Ruta inesperada: ${url}`)
  }))

  render(
    <NotificacionesProvider>
      <PasoPracticas
        cursoId="curso"
        cursoPublicado={false}
        reglaEducativaNueva
        reglaPorModelo
        selecciones={[{ modeloId: 'ojo', estructuraIds: [] }]}
        itemsCatalogo={[]}
        onCambioResumen={vi.fn()}
        onCambioSucio={vi.fn()}
      />
    </NotificacionesProvider>,
  )

  expect(await screen.findByText('Práctica del ojo')).toBeDefined()
  expect(screen.queryByRole('button', { name: 'Crear práctica' })).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: 'Más acciones para Práctica del ojo' }))
  fireEvent.click(screen.getByRole('menuitem', { name: 'Retirar del curso' }))
  fireEvent.click(screen.getByRole('button', { name: 'Retirar práctica' }))

  expect(await screen.findByText('Práctica retirada del curso.')).toBeDefined()
  expect(await screen.findByRole('button', { name: 'Crear práctica' })).toBeDefined()
  expect(screen.getByRole('button', { name: 'Desde mi biblioteca' })).toBeDefined()
})

it('bloquea Retirar del curso con explicación clara cuando el curso está publicado', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.startsWith('/api/docente/cursos/curso/practicas?')) {
      return respuesta({ items: [{ ...practica, modeloId: 'ojo' }], page: 0, size: 20, totalElements: 1, totalPages: 1 })
    }
    throw new Error(`Ruta inesperada: ${url}`)
  }))

  render(
    <NotificacionesProvider>
      <PasoPracticas
        cursoId="curso"
        cursoPublicado
        reglaEducativaNueva
        reglaPorModelo
        selecciones={[{ modeloId: 'ojo', estructuraIds: [] }]}
        itemsCatalogo={[]}
        onCambioResumen={vi.fn()}
        onCambioSucio={vi.fn()}
      />
    </NotificacionesProvider>,
  )

  expect(await screen.findByText('Práctica del ojo')).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Más acciones para Práctica del ojo' }))
  const botonRetirar = screen.getByRole('menuitem', { name: 'Retirar del curso' })
  expect(botonRetirar.hasAttribute('disabled')).toBe(true)
  expect(screen.getByText(/Pasa el curso a borrador desde Cursos para retirar esta práctica/i)).toBeDefined()
})

it('permite crear copia editable desde Mi biblioteca sin casilla de guardado en biblioteca', async () => {
  const asociar = vi.fn()
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/auth/csrf') return respuesta({ headerName: 'X-CSRF-TOKEN', token: 'prueba' })
    if (url.startsWith('/api/docente/cursos/curso/practicas/disponibles?')) {
      return respuesta({
        items: [{
          id: 'act-bib', titulo: 'Ojo base', descripcion: 'Base', tipoPractica: 'QUIZ', modo: 'PUBLICA', estado: 'BORRADOR',
          modeloId: 'ojo', modeloNombre: 'Ojo humano', modeloSlug: 'ojo', cantidadPreguntas: 5, cantidadEstructuras: 0,
          cantidadCursosVinculados: 1, compatibleConCurso: true, motivoIncompatibilidad: null, actualizadoEn: '2026-12-01T00:00:00Z',
        }],
        page: 0, size: 8, totalElements: 1, totalPages: 1,
      })
    }
    if (url.startsWith('/api/docente/cursos/curso/practicas?')) return respuesta({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 })
    if (url === '/api/docente/cursos/curso/practicas/asociar' && init?.method === 'POST') {
      asociar(JSON.parse(String(init.body)))
      return respuesta([])
    }
    throw new Error(`Ruta inesperada: ${url}`)
  }))

  render(
    <NotificacionesProvider>
      <PasoPracticas cursoId="curso" reglaEducativaNueva reglaPorModelo selecciones={[{ modeloId: 'ojo', estructuraIds: [] }]} itemsCatalogo={[item]} onCambioResumen={vi.fn()} onCambioSucio={vi.fn()} />
    </NotificacionesProvider>,
  )

  fireEvent.click(await screen.findByRole('button', { name: 'Desde mi biblioteca' }))
  fireEvent.click(await screen.findByRole('radio', { name: /Ojo base/i }))
  fireEvent.click(screen.getByRole('radio', { name: /Crear copia editable/i }))
  expect(screen.queryByRole('checkbox', { name: /Guardar también en Mi biblioteca/i })).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: 'Crear copia editable' }))
  await waitFor(() => expect(asociar).toHaveBeenCalledWith({
    actividadIds: ['act-bib'],
    modoIncorporacion: 'COPIA',
    guardarEnBiblioteca: false,
  }))
  expect(await screen.findByText('Copia editable creada para este curso.')).toBeDefined()
})

it('muestra Guardar en Mi biblioteca solo en copias exclusivas y permite promoverlas con notificación', async () => {
  let enBiblioteca = false
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/auth/csrf') return respuesta({ headerName: 'X-CSRF-TOKEN', token: 'prueba' })
    if (url === '/api/docente/cursos/curso/practicas/practica/biblioteca' && init?.method === 'PATCH') {
      enBiblioteca = true
      return respuesta({ ...practica, disponibleBiblioteca: true })
    }
    if (url.startsWith('/api/docente/cursos/curso/practicas?')) {
      return respuesta({
        items: [{ ...practica, disponibleBiblioteca: enBiblioteca }],
        page: 0, size: 20, totalElements: 1, totalPages: 1,
      })
    }
    throw new Error(`Ruta inesperada: ${url}`)
  }))

  render(
    <NotificacionesProvider>
      <PasoPracticas cursoId="curso" reglaEducativaNueva reglaPorModelo selecciones={[{ modeloId: 'ojo', estructuraIds: [] }]} itemsCatalogo={[item]} onCambioResumen={vi.fn()} onCambioSucio={vi.fn()} />
    </NotificacionesProvider>,
  )

  expect(await screen.findByText('Práctica del ojo')).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Más acciones para Práctica del ojo' }))
  fireEvent.click(screen.getByRole('menuitem', { name: 'Guardar en Mi biblioteca' }))
  fireEvent.click(screen.getByRole('button', { name: 'Guardar actividad' }))

  expect(await screen.findByText('Actividad guardada en Mi biblioteca.')).toBeDefined()
  await waitFor(() => {
    const btn = screen.getByRole('button', { name: 'Más acciones para Práctica del ojo' })
    if (btn.getAttribute('aria-expanded') !== 'true') fireEvent.click(btn)
    expect(screen.queryByRole('menuitem', { name: 'Guardar en Mi biblioteca' })).toBeNull()
  })
})

it('oculta Editar en prácticas vinculadas y permite personalizar para este curso', async () => {
  const copiar = vi.fn()
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/auth/csrf') return respuesta({ headerName: 'X-CSRF-TOKEN', token: 'prueba' })
    if (url === '/api/docente/cursos/curso/practicas/practica/copiar' && init?.method === 'POST') {
      copiar(JSON.parse(String(init.body)))
      return respuesta({ ...practica, id: 'copia-1', origenIncorporacion: 'COPIA', compartida: false, puedeEditar: true, disponibleBiblioteca: false })
    }
    if (url.startsWith('/api/docente/cursos/curso/practicas?')) {
      return respuesta({
        items: [{ ...practica, origenIncorporacion: 'VINCULADA', compartida: false, puedeEditar: false, cantidadCursosVinculados: 1, disponibleBiblioteca: true }],
        page: 0, size: 20, totalElements: 1, totalPages: 1,
      })
    }
    throw new Error(`Ruta inesperada: ${url}`)
  }))

  render(
    <NotificacionesProvider>
      <PasoPracticas cursoId="curso" reglaEducativaNueva reglaPorModelo selecciones={[{ modeloId: 'ojo', estructuraIds: [] }]} itemsCatalogo={[item]} onCambioResumen={vi.fn()} onCambioSucio={vi.fn()} />
    </NotificacionesProvider>,
  )

  expect(await screen.findByText('Práctica del ojo')).toBeDefined()
  expect(screen.queryByRole('button', { name: 'Editar Práctica del ojo' })).toBeNull()
  expect(screen.getByText(/Actividad original de Mi biblioteca/i)).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Más acciones para Práctica del ojo' }))
  fireEvent.click(screen.getByRole('menuitem', { name: 'Personalizar para este curso' }))
  expect(screen.queryByRole('checkbox', { name: /Guardar también en Mi biblioteca/i })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Crear copia' }))

  await waitFor(() => expect(copiar).toHaveBeenCalledWith({ guardarEnBiblioteca: false }))
  expect(await screen.findByText('Copia editable creada para este curso.')).toBeDefined()
})

it('ofrece guardar en Mi biblioteca o eliminar copia al retirar una copia exclusiva', async () => {
  const retirarUrl = vi.fn()
  let retirada = false
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/auth/csrf') return respuesta({ headerName: 'X-CSRF-TOKEN', token: 'prueba' })
    if (url.startsWith('/api/docente/cursos/curso/practicas/practica') && init?.method === 'DELETE') {
      retirarUrl(url)
      retirada = true
      return respuesta(null)
    }
    if (url.startsWith('/api/docente/cursos/curso/practicas?')) {
      const items = retirada ? [] : [{ ...practica, disponibleBiblioteca: false }]
      return respuesta({ items, page: 0, size: 20, totalElements: items.length, totalPages: items.length ? 1 : 0 })
    }
    throw new Error(`Ruta inesperada: ${url}`)
  }))

  render(
    <NotificacionesProvider>
      <PasoPracticas cursoId="curso" reglaEducativaNueva reglaPorModelo selecciones={[{ modeloId: 'ojo', estructuraIds: [] }]} itemsCatalogo={[item]} onCambioResumen={vi.fn()} onCambioSucio={vi.fn()} />
    </NotificacionesProvider>,
  )

  expect(await screen.findByText('Práctica del ojo')).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Más acciones para Práctica del ojo' }))
  fireEvent.click(screen.getByRole('menuitem', { name: 'Retirar del curso' }))
  expect(screen.getByRole('button', { name: 'Eliminar copia' })).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Guardar y retirar' }))

  await waitFor(() => expect(retirarUrl).toHaveBeenCalledWith('/api/docente/cursos/curso/practicas/practica?guardarEnBiblioteca=true'))
  expect(await screen.findByText('Actividad guardada en Mi biblioteca y retirada del curso.')).toBeDefined()
})

it('permite resolver conflicto de nombre duplicado directamente en el modal Guardar en Mi biblioteca', async () => {
  const payloads: unknown[] = []
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/auth/csrf') return respuesta({ headerName: 'X-CSRF-TOKEN', token: 'prueba' })
    if (url === '/api/docente/cursos/curso/practicas/practica/biblioteca' && init?.method === 'PATCH') {
      const body = JSON.parse(String(init.body))
      payloads.push(body)
      if (body.titulo === 'Práctica del ojo') {
        return {
          ok: false,
          status: 409,
          json: async () => ({
            title: 'Conflicto',
            detail: 'Ya existe una actividad con este nombre. Elige otro.',
          }),
        }
      }
      return respuesta({ ...practica, titulo: body.titulo, disponibleBiblioteca: true })
    }
    if (url.startsWith('/api/docente/cursos/curso/practicas?')) {
      return respuesta({
        items: [{ ...practica, origenIncorporacion: 'COPIA', disponibleBiblioteca: false }],
        page: 0, size: 20, totalElements: 1, totalPages: 1,
      })
    }
    throw new Error(`Ruta inesperada: ${url}`)
  }))

  render(
    <NotificacionesProvider>
      <PasoPracticas cursoId="curso" reglaEducativaNueva reglaPorModelo selecciones={[{ modeloId: 'ojo', estructuraIds: [] }]} itemsCatalogo={[item]} onCambioResumen={vi.fn()} onCambioSucio={vi.fn()} />
    </NotificacionesProvider>,
  )

  expect(await screen.findByText('Práctica del ojo')).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Más acciones para Práctica del ojo' }))
  fireEvent.click(screen.getByRole('menuitem', { name: 'Guardar en Mi biblioteca' }))
  fireEvent.click(screen.getByRole('button', { name: 'Guardar actividad' }))

  expect(await screen.findByText('Ya existe una actividad con este nombre. Elige otro.')).toBeDefined()
  const inputNombre = screen.getByLabelText('Nombre de la actividad')
  fireEvent.change(inputNombre, { target: { value: 'Práctica del ojo 1°A' } })
  fireEvent.click(screen.getByRole('button', { name: 'Guardar actividad' }))

  expect(await screen.findByText('Actividad guardada en Mi biblioteca.')).toBeDefined()
  expect(payloads).toEqual([{ titulo: 'Práctica del ojo' }, { titulo: 'Práctica del ojo 1°A' }])
})

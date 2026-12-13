import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NotificacionesProvider } from '../../components/Notificaciones'
import { borrarCsrf, type Actividad } from '../../lib/api'
import { BibliotecaActividades } from './BibliotecaActividades'

const respuesta = (datos: unknown) => ({ ok: true, status: 200, json: async () => datos })

const actividadDemo: Actividad = {
  id: 'act-ojo-1',
  titulo: 'Explorando el ojo humano',
  descripcion: 'Responde sobre la anatomía y función del ojo humano.',
  estado: 'BORRADOR',
  tipoPractica: 'MIXTA',
  modo: 'PRIVADA_CURSO',
  unidadId: 'u-ojo',
  modeloId: 'm-ojo',
  modeloNombre: 'Ojo humano',
  modeloSlug: 'ojo',
  estructuras: [],
  cantidadPreguntas: 2,
  cantidadCursosVinculados: 1,
  tieneIntentos: false,
  puedeEditar: true,
  puedeEliminar: false,
  docenteId: 'doc-1',
  version: 1,
  preguntas: [
    {
      id: 'p1',
      tipo: 'ALTERNATIVAS',
      enunciado: 'Selecciona estructuras del segmento anterior del ojo',
      explicacion: 'Córnea e iris pertenecen al segmento anterior.',
      puntos: 2,
      orden: 0,
      seleccionMultiple: true,
      opciones: [
        { id: 'o1', texto: 'Córnea', orden: 0, correcta: true },
        { id: 'o2', texto: 'Iris', orden: 1, correcta: true },
        { id: 'o3', texto: 'Nervio óptico', orden: 2, correcta: false },
      ],
    },
    {
      id: 'p2',
      tipo: 'VERDADERO_FALSO',
      enunciado: 'La retina convierte la luz en impulsos nerviosos.',
      explicacion: 'Los fotorreceptores de la retina transforman la luz en señales eléctricas.',
      puntos: 1,
      orden: 1,
      seleccionMultiple: false,
      opciones: [
        { id: 'o4', texto: 'Verdadero', orden: 0, correcta: true },
        { id: 'o5', texto: 'Falso', orden: 1, correcta: false },
      ],
    },
  ],
}

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
})

afterEach(() => {
  cleanup()
  borrarCsrf()
  vi.unstubAllGlobals()
})

describe('Mi biblioteca docente (079.4)', () => {
  it('muestra las ocho modalidades en administración con seis próximas deshabilitadas', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === '/api/admin/catalogo') return respuesta({ unidades: [] })
      throw new Error(`Ruta inesperada: ${url}`)
    }))
    render(<NotificacionesProvider><BibliotecaActividades ambito="admin" rutaAdmin="/admin/actividades/nueva" irAdmin={vi.fn()} /></NotificacionesProvider>)
    expect(await screen.findByRole('heading', { name: 'Nueva actividad' })).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: /Agregar pregunta/i }))
    const grupo = screen.getByRole('group', { name: 'Tipos de pregunta disponibles' })
    const opciones = Array.from(grupo.querySelectorAll('button'))
    expect(opciones).toHaveLength(8)
    expect(opciones.filter(opcion => opcion.disabled)).toHaveLength(6)
    expect(screen.getByRole('button', { name: /Continuar/ })).toBeDefined()
  })

  it('sale tras guardar una actividad administrativa sin abrir el protector de cambios', async () => {
    const salidas: string[] = []
    const irAdmin = (destino: string) => {
      if (window.dispatchEvent(new CustomEvent('anatomix:antes-navegar-admin', { cancelable: true, detail: destino }))) salidas.push(destino)
    }
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/admin/catalogo') return respuesta({ unidades: [] })
      if (url === '/api/auth/csrf') return respuesta({ headerName: 'X-CSRF-TOKEN', token: 'prueba' })
      if (url === '/api/admin/actividades' && init?.method === 'POST') return respuesta({ ...actividadDemo, titulo: 'Actividad guardada' })
      throw new Error(`Ruta inesperada: ${url}`)
    }))
    render(<NotificacionesProvider><BibliotecaActividades ambito="admin" rutaAdmin="/admin/actividades/nueva" irAdmin={irAdmin} /></NotificacionesProvider>)
    expect(await screen.findByRole('heading', { name: 'Nueva actividad' })).toBeDefined()
    fireEvent.change(screen.getByLabelText(/Título/i), { target: { value: 'Actividad guardada' } })
    fireEvent.change(screen.getByLabelText(/Descripción o instrucciones/i), { target: { value: 'Contenido de repaso.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar actividad' }))
    await waitFor(() => expect(salidas).toEqual(['/admin/actividades']))
    expect(screen.queryByRole('dialog', { name: 'Cambios sin guardar' })).toBeNull()
  })

  it('confirma la salida del editor con el modal compartido y conserva el borrador al cancelar', async () => {
    const escritura = vi.fn()
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method && init.method !== 'GET') escritura(url)
      if (url === '/api/docente/catalogo-anatomia') return respuesta({ unidades: [] })
      if (url.startsWith('/api/docente/actividades?')) return respuesta({ items: [], page: 0, size: 8, totalElements: 0, totalPages: 0 })
      throw new Error(`Ruta inesperada: ${url}`)
    }))
    render(<NotificacionesProvider><BibliotecaActividades /></NotificacionesProvider>)
    fireEvent.click(await screen.findByRole('button', { name: /Nueva actividad/i }))
    fireEvent.change(screen.getByLabelText(/Título/i), { target: { value: 'Actividad pendiente' } })
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.getByRole('heading', { name: 'Cambios sin guardar' })).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'Continuar editando' }))
    expect((screen.getByLabelText(/Título/i) as HTMLInputElement).value).toBe('Actividad pendiente')
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Descartar y salir' }))
    expect(screen.queryByLabelText(/Título/i)).toBeNull()
    expect(escritura).not.toHaveBeenCalled()
  })

  it('renderiza tabla de 6 columnas, omite filtro de tipo y no duplica Nueva actividad en estado vacío', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === '/api/docente/catalogo-anatomia') return respuesta({ unidades: [] })
      if (url.startsWith('/api/docente/actividades?')) {
        return respuesta({ items: [], page: 0, size: 8, totalElements: 0, totalPages: 0 })
      }
      throw new Error(`Ruta inesperada: ${url}`)
    }))

    render(<NotificacionesProvider><BibliotecaActividades /></NotificacionesProvider>)

    expect(await screen.findByRole('heading', { name: 'Mi biblioteca' })).toBeDefined()
    expect(screen.queryByLabelText('Tipo')).toBeNull()
    expect(screen.queryByLabelText('Estado')).toBeNull()
    expect(await screen.findByText('Aún no tienes actividades')).toBeDefined()
    expect(screen.getAllByRole('button', { name: /Nueva actividad/i })).toHaveLength(1)
  })

  it('muestra tabla alineada, permite previsualizar pregunta a pregunta y emite notificación al crear', async () => {
    const postSpy = vi.fn()
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/auth/csrf') return respuesta({ headerName: 'X-CSRF-TOKEN', token: 'tok' })
      if (url === '/api/docente/catalogo-anatomia') {
        return respuesta({
          unidades: [{
            id: 'u-ojo', nombre: 'Ojo humano', slug: 'ojo',
            modelos: [{ id: 'm-ojo', versionActivo: '1.1.0', estado: 'DISPONIBLE', revision: '1.1.0', autor: 'ANATOMIX', licencia: 'CC', estructuras: [] }],
          }],
        })
      }
      if (url.startsWith('/api/docente/actividades?')) {
        return respuesta({ items: [actividadDemo], page: 0, size: 8, totalElements: 1, totalPages: 1 })
      }
      if (url === '/api/docente/actividades/act-ojo-1') return respuesta(actividadDemo)
      if (url === '/api/docente/actividades' && init?.method === 'POST') {
        postSpy(JSON.parse(String(init.body)))
        return respuesta({ ...actividadDemo, id: 'act-nueva', titulo: 'Nueva práctica' })
      }
      throw new Error(`Ruta inesperada: ${url}`)
    }))

    render(<NotificacionesProvider><BibliotecaActividades /></NotificacionesProvider>)

    expect(await screen.findByText('Explorando el ojo humano')).toBeDefined()
    const encabezados = screen.getAllByRole('columnheader').map(el => el.textContent?.trim())
    expect(encabezados).toEqual(['Actividad', 'Modelo anatómico', 'Preguntas', 'Cursos', 'Acciones'])
    expect(screen.getByText('1 curso')).toBeDefined()

    // Previsualización pregunta a pregunta
    fireEvent.click(screen.getByRole('button', { name: 'Previsualizar Explorando el ojo humano' }))
    expect(await screen.findByText('Pregunta 1 de 2')).toBeDefined()
    expect(screen.queryByText(/La retina convierte la luz/i)).toBeNull()

    fireEvent.click(screen.getByLabelText('Córnea'))
    fireEvent.click(screen.getByRole('button', { name: 'Comprobar respuesta' }))
    expect(screen.getByText('Respuesta parcialmente correcta')).toBeDefined()

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect(screen.getByText('Pregunta 2 de 2')).toBeDefined()
    expect(screen.getAllByText(/La retina convierte la luz/i).length).toBeGreaterThan(0)

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar previsualización' }))

    // Crear borrador desde Nueva actividad -> notificación flotante
    fireEvent.click(screen.getByRole('button', { name: /Nueva actividad/i }))
    fireEvent.change(screen.getByLabelText(/Título/i), { target: { value: 'Práctica de repaso' } })
    fireEvent.change(screen.getByLabelText(/Descripción o instrucciones/i), { target: { value: 'Instrucciones breves.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar actividad' }))

    await waitFor(() => expect(postSpy).toHaveBeenCalledTimes(1))
    expect(await screen.findByText('Actividad creada.')).toBeDefined()
  })

  it('bloquea con candado la edición de actividades vinculadas y permite editar actividades sin vincular', async () => {
    const vinculada: Actividad = { ...actividadDemo, id: 'act-vinc', titulo: 'Práctica en uso', cantidadCursosVinculados: 1, puedeEditar: false }
    const libre: Actividad = { ...actividadDemo, id: 'act-libre', titulo: 'Práctica libre', cantidadCursosVinculados: 0, puedeEditar: true }

    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === '/api/docente/catalogo-anatomia') return respuesta({ unidades: [] })
      if (url.startsWith('/api/docente/actividades?')) {
        return respuesta({ items: [vinculada, libre], page: 0, size: 8, totalElements: 2, totalPages: 1 })
      }
      throw new Error(`Ruta inesperada: ${url}`)
    }))

    render(<NotificacionesProvider><BibliotecaActividades /></NotificacionesProvider>)

    expect(await screen.findByText('Práctica en uso')).toBeDefined()
    expect(screen.queryByRole('button', { name: 'Editar Práctica en uso' })).toBeNull()
    const candado = screen.getByRole('button', { name: /Práctica en uso: Esta actividad está vinculada a cursos/i })
    expect(candado.getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(candado)
    expect(await screen.findByText('Esta actividad está vinculada a cursos y no puede editarse desde Mi biblioteca.')).toBeDefined()

    const editarLibre = screen.getByRole('button', { name: 'Editar Práctica libre' })
    expect(editarLibre.hasAttribute('disabled')).toBe(false)
  })
})

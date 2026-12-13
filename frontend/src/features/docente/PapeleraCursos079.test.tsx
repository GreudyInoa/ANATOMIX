import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NotificacionesProvider } from '../../components/Notificaciones'
import {
  PapeleraCursos,
  calcularTiempoRestantePapelera,
  formatearEliminacionPartes,
} from './PapeleraCursos'

const apiMock = vi.fn()

vi.mock('../../lib/api', async () => {
  const real = await vi.importActual<typeof import('../../lib/api')>('../../lib/api')
  return { ...real, api: (...args: unknown[]) => apiMock(...args) }
})

function cursoPapelera(overrides: Record<string, unknown> = {}) {
  const ahora = Date.now()
  return {
    id: 'curso-pap-1',
    nombre: 'Anatomía del sistema nervioso',
    descripcion: 'Descripción que no debe mostrarse en papelera',
    estado: 'ELIMINADO',
    docenteId: 'doc-1',
    version: 3,
    creadoEn: new Date(ahora - 10 * 86_400_000).toISOString(),
    actualizadoEn: new Date(ahora - 2 * 86_400_000).toISOString(),
    eliminadoEn: new Date(ahora - 2 * 86_400_000).toISOString(),
    expiraEn: new Date(ahora + 5 * 86_400_000).toISOString(),
    restauracionVencida: false,
    restauradoEn: null,
    duracionSemanas: 4,
    seleccionesAnatomicas: [],
    cantidadInscritos: 0,
    ...overrides,
  }
}

describe('PapeleraCursos (079.6)', () => {
  beforeEach(() => {
    apiMock.mockReset()
  })

  afterEach(() => {
    cleanup()
  })

  it('calcula tiempo restante, niveles semánticos y vencimiento sin valores negativos', () => {
    const base = new Date('2026-12-07T12:00:00Z').getTime()

    const normal = calcularTiempoRestantePapelera({
      eliminadoEn: null,
      expiraEn: new Date(base + (5 * 24 + 3) * 3_600_000).toISOString(),
      restauracionVencida: false,
    }, base)
    expect(normal).toEqual({ vencido: false, nivel: 'normal', etiqueta: '5 días y 3 h' })

    const diasExactos = calcularTiempoRestantePapelera({
      eliminadoEn: null,
      expiraEn: new Date(base + 2 * 24 * 3_600_000).toISOString(),
      restauracionVencida: false,
    }, base)
    expect(diasExactos.etiqueta).toBe('2 días')

    const ambar = calcularTiempoRestantePapelera({
      eliminadoEn: null,
      expiraEn: new Date(base + 18 * 3_600_000).toISOString(),
      restauracionVencida: false,
    }, base)
    expect(ambar).toEqual({ vencido: false, nivel: 'ambar', etiqueta: '18 horas' })

    const urgente = calcularTiempoRestantePapelera({
      eliminadoEn: null,
      expiraEn: new Date(base + 45 * 60_000).toISOString(),
      restauracionVencida: false,
    }, base)
    expect(urgente).toEqual({ vencido: false, nivel: 'urgente', etiqueta: '45 minutos' })

    const menosDeUnMin = calcularTiempoRestantePapelera({
      eliminadoEn: null,
      expiraEn: new Date(base + 30_000).toISOString(),
      restauracionVencida: false,
    }, base)
    expect(menosDeUnMin).toEqual({ vencido: false, nivel: 'urgente', etiqueta: 'Menos de 1 minuto' })

    const vencido = calcularTiempoRestantePapelera({
      eliminadoEn: null,
      expiraEn: new Date(base - 60_000).toISOString(),
      restauracionVencida: false,
    }, base)
    expect(vencido).toEqual({ vencido: true, nivel: 'vencido', etiqueta: 'Plazo vencido' })
  })

  it('formatea fecha de eliminación en DD/MM/AAAA y 12 horas AM/PM', () => {
    const partes = formatearEliminacionPartes('2026-12-05T19:10:00Z')
    expect(partes.fecha).toBe('05/12/2026')
    expect(partes.hora).toMatch(/04:10\s*p\.\s*m\./i)
  })

  it('confirma restauración, evita duplicados y navega con Volver', async () => {
    const onVolver = vi.fn()
    const resolverRef: { fn: ((valor: unknown) => void) | null } = { fn: null }
    let restaurado = false

    apiMock.mockImplementation((ruta: string, init?: RequestInit) => {
      if (ruta.startsWith('/api/docente/cursos/papelera?')) {
        return Promise.resolve({
          items: restaurado
            ? []
            : [
                cursoPapelera(),
                cursoPapelera({
                  id: 'curso-vencido',
                  nombre: 'Curso con plazo expirado',
                  expiraEn: new Date(Date.now() - 10_000).toISOString(),
                  restauracionVencida: true,
                }),
              ],
          page: 0,
          size: 5,
          totalElements: restaurado ? 0 : 2,
          totalPages: restaurado ? 0 : 1,
        })
      }
      if (ruta === '/api/docente/cursos/curso-pap-1/restaurar' && init?.method === 'POST') {
        return new Promise(resolve => {
          resolverRef.fn = resolve
        })
      }
      return Promise.resolve({})
    })

    render(<NotificacionesProvider><PapeleraCursos onVolver={onVolver} /></NotificacionesProvider>)

    expect(await screen.findByText('Anatomía del sistema nervioso')).toBeTruthy()
    expect(screen.queryByText('Descripción que no debe mostrarse en papelera')).toBeNull()
    expect(apiMock).toHaveBeenCalledWith(expect.stringContaining('sort=eliminadoEn%2Casc'))

    const botonesRestaurar = screen.getAllByRole('button', { name: /Restaurar Anatomía|Restaurar Curso/i })
    expect((botonesRestaurar[1] as HTMLButtonElement).disabled).toBe(true)

    fireEvent.click(botonesRestaurar[0])
    expect(apiMock.mock.calls.filter(c => String(c[0]).includes('/restaurar'))).toHaveLength(0)
    fireEvent.click(screen.getByRole('dialog').querySelector('.axModalPie button:last-child')!)

    const llamadasPost = apiMock.mock.calls.filter(c => String(c[0]).includes('/restaurar'))
    expect(llamadasPost).toHaveLength(1)

    restaurado = true
    resolverRef.fn?.({ id: 'curso-pap-1', estado: 'BORRADOR' })

    expect(await screen.findByText('Curso restaurado.')).toBeTruthy()
    expect(await screen.findByText('La papelera está vacía')).toBeTruthy()
    expect(screen.getByText('No tienes cursos eliminados.')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Volver/i }))
    expect(onVolver).toHaveBeenCalledTimes(1)
  })

  it('muestra error flotante cuando falla la restauración y estado vacío diferenciado para búsqueda sin coincidencias', async () => {
    apiMock.mockImplementation((ruta: string, init?: RequestInit) => {
      if (ruta.startsWith('/api/docente/cursos/papelera?')) {
        if (ruta.includes('q=inexistente')) {
          return Promise.resolve({ items: [], page: 0, size: 5, totalElements: 0, totalPages: 0 })
        }
        return Promise.resolve({ items: [cursoPapelera()], page: 0, size: 5, totalElements: 1, totalPages: 1 })
      }
      if (ruta.includes('/restaurar') && init?.method === 'POST') {
        return Promise.reject(new Error('Ya existe un curso activo con ese nombre.'))
      }
      return Promise.resolve({})
    })

    render(<NotificacionesProvider><PapeleraCursos /></NotificacionesProvider>)

    expect(await screen.findByText('Anatomía del sistema nervioso')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Restaurar Anatomía del sistema nervioso' }))
    fireEvent.click(screen.getByRole('dialog').querySelector('.axModalPie button:last-child')!)

    expect(await screen.findByText('Ya existe un curso activo con ese nombre.')).toBeTruthy()
    expect(screen.getAllByText('Anatomía del sistema nervioso').length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('dialog').querySelector('.axModalPie button:first-child')!)

    fireEvent.change(screen.getByPlaceholderText('Buscar curso...'), { target: { value: 'inexistente' } })
    expect(await screen.findByText('No encontramos cursos que coincidan con tu búsqueda.')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Limpiar búsqueda' }))
    await waitFor(() => expect(screen.getByText('Anatomía del sistema nervioso')).toBeTruthy())
  })

  it('cancelar la eliminación no escribe y confirmar envía la versión del curso', async () => {
    apiMock.mockImplementation((ruta: string) => ruta.startsWith('/api/docente/cursos/papelera?')
      ? Promise.resolve({ items: [cursoPapelera()], page: 0, size: 5, totalElements: 1, totalPages: 1 })
      : Promise.resolve({}))
    render(<NotificacionesProvider><PapeleraCursos /></NotificacionesProvider>)
    expect(await screen.findByText('Anatomía del sistema nervioso')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar permanentemente Anatomía del sistema nervioso' }))
    fireEvent.click(screen.getByRole('dialog').querySelector('.axModalPie button:first-child')!)
    expect(apiMock.mock.calls.filter(c => String(c[0]).includes('/eliminar-definitivamente'))).toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar permanentemente Anatomía del sistema nervioso' }))
    fireEvent.click(screen.getByRole('dialog').querySelector('.axModalPie button:last-child')!)
    await waitFor(() => expect(apiMock).toHaveBeenCalledWith('/api/docente/cursos/curso-pap-1/eliminar-definitivamente',
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ version: 3 }) })))
  })
})

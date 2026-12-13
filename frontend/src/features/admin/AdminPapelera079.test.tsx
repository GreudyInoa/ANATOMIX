import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NotificacionesProvider } from '../../components/Notificaciones'
import { AdminPapelera } from './AdminPapelera'

const apiMock = vi.fn()
vi.mock('../../lib/api', async () => {
  const real = await vi.importActual<typeof import('../../lib/api')>('../../lib/api')
  return { ...real, api: (...args: unknown[]) => apiMock(...args) }
})

const item = { id: 'video-1', tipo: 'VIDEO_GENERAL', nombre: 'Video del ojo', estado: 'ELIMINADA', unidadNombre: 'Ojo humano', eliminadoEn: '2026-12-05T19:10:00Z', expiraEn: '2026-12-12T19:10:00Z', version: 4, eliminadoPorNombre: null }

describe('Papelera administrativa', () => {
  beforeEach(() => {
    apiMock.mockReset()
    apiMock.mockImplementation((ruta: string) => ruta.startsWith('/api/admin/papelera?')
      ? Promise.resolve({ items: [item], page: 0, size: 5, totalElements: 1, totalPages: 1 })
      : Promise.resolve({}))
  })
  afterEach(cleanup)

  it('mantiene confirmación y versión en la eliminación permanente', async () => {
    render(<NotificacionesProvider><AdminPapelera /></NotificacionesProvider>)
    expect(await screen.findByText('Video del ojo')).toBeTruthy()
    expect(apiMock).toHaveBeenCalledWith(expect.stringContaining('size=5'))
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar permanentemente Video del ojo' }))
    fireEvent.click(screen.getByRole('dialog').querySelector('.axModalPie button:first-child')!)
    expect(apiMock.mock.calls.filter(call => String(call[0]).includes('eliminar-definitivamente'))).toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar permanentemente Video del ojo' }))
    fireEvent.click(screen.getByRole('dialog').querySelector('.axModalPie button:last-child')!)
    await waitFor(() => expect(apiMock).toHaveBeenCalledWith('/api/admin/papelera/VIDEO_GENERAL/video-1/eliminar-definitivamente',
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ version: 4 }) })))
  })

  it('regresa a la última página válida tras eliminar su único recurso', async () => {
    let eliminado = false
    apiMock.mockImplementation((ruta: string) => {
      if (ruta.includes('eliminar-definitivamente')) { eliminado = true; return Promise.resolve({}) }
      if (ruta.startsWith('/api/admin/papelera?')) {
        const page = Number(new URLSearchParams(ruta.split('?')[1]).get('page'))
        return Promise.resolve(eliminado
          ? { items: page === 0 ? [item] : [], page, size: 5, totalElements: 1, totalPages: 1 }
          : { items: [item], page, size: 5, totalElements: 6, totalPages: 2 })
      }
      return Promise.resolve({})
    })
    render(<NotificacionesProvider><AdminPapelera /></NotificacionesProvider>)
    expect(await screen.findByText('Página 1')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect(await screen.findByText('Página 2')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar permanentemente Video del ojo' }))
    fireEvent.click(screen.getByRole('dialog').querySelector('.axModalPie button:last-child')!)
    await waitFor(() => expect(apiMock.mock.calls.filter(call => String(call[0]).includes('page=0')).length).toBeGreaterThanOrEqual(2))
    await waitFor(() => expect(screen.queryByText('Página 2')).toBeNull())
  })

  it('usa vencimientos del servidor, deja actividades sin plazo y separa fecha y hora', async () => {
    const actividad = { ...item, id: 'actividad-1', tipo: 'ACTIVIDAD_GENERAL', nombre: 'Actividad del ojo', expiraEn: null }
    apiMock.mockImplementation((ruta: string) => ruta.startsWith('/api/admin/papelera?')
      ? Promise.resolve({ items: [item, actividad], page: 0, size: 5, totalElements: 2, totalPages: 1 })
      : Promise.resolve({}))
    render(<NotificacionesProvider><AdminPapelera /></NotificacionesProvider>)
    expect(await screen.findByText('Actividad del ojo')).toBeTruthy()
    expect(screen.getByText('Sin vencimiento')).toBeTruthy()
    expect(screen.getByText('Pendiente de purga')).toBeTruthy()
    const fecha = screen.getAllByText('05/12/2026')[0]
    expect(fecha.nextElementSibling?.textContent).toMatch(/p\. m\./)
    expect(fecha.parentElement?.className).toContain('papFechaTexto')
    expect(screen.queryByText(/Mostrando \d+ de/)).toBeNull()
  })

  it('ordena próximos a vencer mediante el servidor', async () => {
    render(<NotificacionesProvider><AdminPapelera /></NotificacionesProvider>)
    expect(await screen.findByText('Video del ojo')).toBeTruthy()
    fireEvent.click(screen.getByRole('combobox', { name: 'Ordenar papelera' }))
    fireEvent.click(screen.getByRole('option', { name: 'Próximos a vencer' }))
    await waitFor(() => expect(apiMock.mock.calls.some(call => String(call[0]).includes('sort=vencimiento%2Casc'))).toBe(true))
  })
})

import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AdminAuditoria } from './AdminAuditoria'

const apiMock = vi.fn()
vi.mock('../../lib/api', async () => {
  const real = await vi.importActual<typeof import('../../lib/api')>('../../lib/api')
  return { ...real, api: (...args: unknown[]) => apiMock(...args) }
})

const evento = {
  id: 'evento-1', ocurridoEn: '2026-12-07T18:30:00Z', actorId: null, actorNombre: null,
  actorSistema: 'SCHEDULER_D18', accion: 'PURGADO_D18', recursoTipo: 'PAPELERA_CURSO',
  recursoId: null, recursoNombre: 'Curso docente', estadoAnterior: null,
  estadoNuevo: 'PURGADO_D18', observacion: null, origenRegistro: 'AUDITORIA_PAPELERA_CURSO',
}

describe('Auditoría administrativa', () => {
  beforeEach(() => {
    apiMock.mockReset()
    apiMock.mockImplementation((ruta: string) => Promise.resolve({
      items: [evento], page: Number(new URLSearchParams(ruta.split('?')[1]).get('page')),
      size: 5, totalElements: 6, totalPages: 2,
    }))
  })
  afterEach(cleanup)

  it('traduce mantenimiento y muestra detalle mínimo en modal compartido', async () => {
    render(<AdminAuditoria />)
    expect(await screen.findByText('Eliminación automática de curso')).toBeTruthy()
    expect(screen.getByText('Sistema')).toBeTruthy()
    const fecha = screen.getByText('07/12/2026')
    expect(fecha.nextElementSibling?.textContent).toMatch(/p\. m\./)
    expect(screen.queryByText('SCHEDULER_D18')).toBeNull()
    expect(screen.queryByText('PURGADO_D18')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Ver detalle' }))
    const dialogo = screen.getByRole('dialog')
    expect(within(dialogo).getByText('Responsable autorizado')).toBeTruthy()
    expect(within(dialogo).getByText('Curso docente')).toBeTruthy()
    expect(within(dialogo).queryByText('Observación')).toBeNull()
    expect(within(dialogo).queryByText('Identificador del evento')).toBeNull()
  })

  it('pide cinco registros, pagina fuera de la tabla y aplica filtros', async () => {
    render(<AdminAuditoria />)
    expect(await screen.findByText('Página 1')).toBeTruthy()
    expect(apiMock).toHaveBeenCalledWith(expect.stringContaining('size=5'))
    const paginacion = screen.getByRole('navigation', { name: 'Paginación de papelera' })
    expect(paginacion.closest('table')).toBeNull()
    fireEvent.click(within(paginacion).getByRole('button', { name: 'Siguiente' }))
    await waitFor(() => expect(apiMock).toHaveBeenCalledWith(expect.stringContaining('page=1')))
    expect(screen.getByText('Página 2')).toBeTruthy()
    fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar en auditoría' }), { target: { value: 'video' } })
    await waitFor(() => expect(apiMock.mock.calls.some(call => String(call[0]).includes('q=video'))).toBe(true))
    fireEvent.click(screen.getByRole('combobox', { name: 'Filtrar por tipo de recurso' }))
    fireEvent.click(screen.getByRole('option', { name: 'Videos educativos' }))
    await waitFor(() => expect(apiMock.mock.calls.some(call => String(call[0]).includes('recursoTipo=VIDEO_GENERAL'))).toBe(true))
  })

  it('usa el selector chileno de fechas y evita consultas con fechas incompletas', async () => {
    render(<AdminAuditoria />)
    expect(await screen.findByText('Página 1')).toBeTruthy()
    const consultasPrevias = apiMock.mock.calls.length
    fireEvent.change(screen.getAllByRole('textbox', { name: 'Día' })[0], { target: { value: '07' } })
    expect(screen.getByRole('alert').textContent).toContain('DD/MM/AAAA')
    expect(apiMock).toHaveBeenCalledTimes(consultasPrevias)
    fireEvent.change(screen.getAllByRole('textbox', { name: 'Mes' })[0], { target: { value: '12' } })
    fireEvent.change(screen.getAllByRole('textbox', { name: 'Año' })[0], { target: { value: '2026' } })
    await waitFor(() => expect(apiMock.mock.calls.some(call => String(call[0]).includes('desde='))).toBe(true))
  })

  it('muestra Eliminado para purgas históricas confirmadas y conserva vacío cuando no hay estado posterior', async () => {
    const videoHistorico = { ...evento, id: 'video-historico', accion: 'VIDEO_PURGADO', recursoTipo: 'VIDEO_GENERAL', recursoNombre: 'Video antiguo', actorSistema: null, actorNombre: 'Administración', estadoNuevo: null }
    const sinEstado = { ...evento, id: 'sin-estado', accion: 'RECUPERACION_ADMIN', recursoTipo: 'CUENTA_ADMIN', recursoNombre: 'Cuenta', estadoNuevo: null }
    apiMock.mockResolvedValue({ items: [videoHistorico, sinEstado], page: 0, size: 5, totalElements: 2, totalPages: 1 })
    render(<AdminAuditoria />)
    const filaVideo = (await screen.findByText('Video antiguo')).closest('tr')!
    expect(within(filaVideo).getByText('Eliminado').className).toContain('eliminada')
    const filaSinEstado = screen.getByText('Cuenta').closest('tr')!
    expect(within(filaSinEstado).getByText('—')).toBeTruthy()
    fireEvent.click(within(filaVideo).getByRole('button', { name: 'Ver detalle' }))
    expect(within(screen.getByRole('dialog')).getByText('Estado posterior')).toBeTruthy()
    expect(within(screen.getByRole('dialog')).getByText('Eliminado')).toBeTruthy()
  })

  it('reutiliza la búsqueda con lupa y muestra etiquetas de fecha breves', async () => {
    render(<AdminAuditoria />)
    expect(await screen.findByText('Página 1')).toBeTruthy()
    const busqueda = screen.getByRole('searchbox', { name: 'Buscar en auditoría' })
    expect(busqueda.closest('.papBuscadorWrap')?.querySelector('.papBuscadorIcono svg')).toBeTruthy()
    expect(screen.getByText('Desde')).toBeTruthy()
    expect(screen.getByText('Hasta')).toBeTruthy()
    expect(screen.getAllByPlaceholderText('DD')).toHaveLength(2)
  })
})

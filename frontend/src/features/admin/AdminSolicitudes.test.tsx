import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clasificarRuta } from '../../app/router'
import { NotificacionesProvider } from '../../components/Notificaciones'
import { borrarCsrf, type AdminResumenSolicitudes, type AdminSolicitud } from '../../lib/api'
import { AdminSolicitudes } from './AdminSolicitudes'
import { AdminSolicitudDetalle } from './AdminSolicitudDetalle'

const ID_PENDIENTE = '11111111-1111-4111-8111-111111111111'
const ID_APROBADA = '22222222-2222-4222-8222-222222222222'

const resumenDemo: AdminResumenSolicitudes = {
  total: 3,
  pendientes: 1,
  correccionSolicitada: 1,
  aprobadas: 1,
  rechazadas: 0,
}

const solicitudPendiente: AdminSolicitud = {
  id: ID_PENDIENTE,
  solicitanteId: '00000000-0000-4000-8000-000000000010',
  solicitanteNombre: 'Valentina Muñoz',
  solicitanteEmail: 'valentina@correo.cl',
  institucion: 'Liceo Bicentenario Sur',
  motivo: 'Imparto Biología en 1.º medio.\nRequiero acceso para crear cursos.',
  correoInstitucional: 'vmunoz@liceosur.cl',
  estado: 'PENDIENTE',
  creadoEn: '2026-12-06T15:30:00Z',
  decididoPor: null,
  decididoPorNombre: null,
  decididoEn: null,
  motivoDecision: null,
  historialPrevio: [],
}

const solicitudAprobada: AdminSolicitud = {
  id: ID_APROBADA,
  solicitanteId: '00000000-0000-4000-8000-000000000011',
  solicitanteNombre: 'Camila Rojas',
  solicitanteEmail: 'camila@demo.anatomix.cl',
  institucion: 'Liceo Demostrativo ANATOMIX',
  motivo: 'Docencia en ciencias naturales.',
  correoInstitucional: 'crojas@liceodemo.cl',
  estado: 'APROBADA',
  creadoEn: '2026-12-04T14:14:08Z',
  decididoPor: '00000000-0000-4000-8000-000000000003',
  decididoPorNombre: 'Admin Demo',
  decididoEn: '2026-12-04T15:00:00Z',
  motivoDecision: 'Comprobante institucional validado.',
  historialPrevio: [],
}

function respuestaJson(data: unknown, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => data }
}

beforeEach(() => {
  sessionStorage.clear()
  borrarCsrf()
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
})

afterEach(() => {
  cleanup()
  sessionStorage.clear()
  borrarCsrf()
  vi.unstubAllGlobals()
})

describe('AdminSolicitudes (listado 079.9.2)', () => {
  it('prioriza el filtro Pendientes de un acceso directo sobre la sesión anterior', async () => {
    const rutaAnterior = `${location.pathname}${location.search}`
    sessionStorage.setItem('anatomix-admin-solicitudes-filtros', JSON.stringify({ estado: 'APROBADA', busqueda: '', orden: 'creadoEn,desc', pagina: 2 }))
    history.replaceState(null, '', '/admin/solicitudes?estado=PENDIENTE')
    const urls: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      urls.push(url)
      if (url === '/api/admin/solicitudes-docente/resumen') return respuestaJson(resumenDemo)
      return respuestaJson({ items: [solicitudPendiente], page: 0, size: 10, totalPages: 1, totalElements: 1 })
    }))
    try {
      render(<NotificacionesProvider><AdminSolicitudes ir={vi.fn()} /></NotificacionesProvider>)
      await waitFor(() => expect(urls.some(url => url.includes('estado=PENDIENTE') && url.includes('page=0'))).toBe(true))
      expect(screen.getAllByText('Valentina Muñoz').length).toBeGreaterThan(0)
    } finally {
      history.replaceState(null, '', rutaAnterior)
    }
  })

  it('clasifica la ruta de detalle /admin/solicitudes/:id como ruta administrativa', () => {
    expect(clasificarRuta(`/admin/solicitudes/${ID_PENDIENTE}`).esRutaAdmin).toBe(true)
    expect(clasificarRuta('/admin/solicitudes/no-es-uuid').esRutaAdmin).toBe(false)
  })

  it('muestra pestañas con contadores reales, inicia en Pendientes, persiste filtros y navega al expediente', async () => {
    const urls: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      urls.push(url)
      if (url === '/api/admin/solicitudes-docente/resumen') {
        return respuestaJson(resumenDemo)
      }
      if (url.startsWith('/api/admin/solicitudes-docente?')) {
        const estado = new URL(url, 'http://localhost').searchParams.get('estado')
        const items = estado === 'APROBADA' ? [solicitudAprobada] : [solicitudPendiente]
        return respuestaJson({ items, page: 0, size: 10, totalElements: items.length, totalPages: 1 })
      }
      throw new Error(`Ruta inesperada: ${url}`)
    }))

    const ir = vi.fn()
    const onPendientes = vi.fn()
    render(<AdminSolicitudes ir={ir} onPendientesActualizadas={onPendientes} />)

    expect(screen.getByRole('heading', { level: 1, name: 'Solicitudes docentes' })).toBeDefined()
    expect(screen.getByText('Gestiona las solicitudes de acceso docente.')).toBeDefined()

    const tablist = screen.getByRole('tablist', { name: 'Filtrar solicitudes por estado' })
    const tabPendientes = within(tablist).getByRole('tab', { name: /Pendientes/ })
    expect(tabPendientes.getAttribute('aria-selected')).toBe('true')
    await waitFor(() => expect(within(tablist).getByRole('tab', { name: /Todas/ }).textContent).toContain('3'))
    expect(onPendientes).toHaveBeenCalledWith(1)

    expect((await screen.findAllByText('Valentina Muñoz')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('06/12/2026').length).toBeGreaterThan(0)
    expect(screen.queryByText('vmunoz@liceosur.cl')).toBeNull()

    fireEvent.click(screen.getAllByRole('button', { name: 'Revisar' })[0])
    expect(ir).toHaveBeenCalledWith(`/admin/solicitudes/${ID_PENDIENTE}`)

    fireEvent.click(within(tablist).getByRole('tab', { name: /Aprobadas/ }))
    expect((await screen.findAllByText('Camila Rojas')).length).toBeGreaterThan(0)
    fireEvent.click(screen.getAllByRole('button', { name: 'Ver detalle' })[0])
    expect(ir).toHaveBeenCalledWith(`/admin/solicitudes/${ID_APROBADA}`)

    cleanup()
    render(<AdminSolicitudes ir={ir} />)
    expect(screen.getByRole('tab', { name: /Aprobadas/ }).getAttribute('aria-selected')).toBe('true')
  })
})

describe('AdminSolicitudDetalle (expediente, visor y decisiones 079.9.2)', () => {
  it('carga el expediente pendiente sin autodescargar comprobante, valida motivo obligatorio y aprueba actualizando estado', async () => {
    const urls: string[] = []
    let aprobada = false
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      urls.push(url)
      if (url === `/api/admin/solicitudes-docente/${ID_PENDIENTE}`) {
        return respuestaJson(solicitudPendiente)
      }
      if (url === '/api/auth/csrf') {
        return respuestaJson({ headerName: 'X-CSRF-TOKEN', token: 'csrf-demo' })
      }
      if (url === `/api/admin/solicitudes-docente/${ID_PENDIENTE}/aprobar` && init?.method === 'POST') {
        aprobada = true
        return respuestaJson({
          ...solicitudPendiente,
          estado: 'APROBADA',
          decididoPorNombre: 'Admin Demo',
          decididoEn: '2026-12-07T16:00:00Z',
          motivoDecision: 'Verificada correctamente.',
        })
      }
      if (url === '/api/admin/solicitudes-docente/resumen') {
        return respuestaJson({ ...resumenDemo, pendientes: aprobada ? 0 : 1, aprobadas: aprobada ? 2 : 1 })
      }
      if (url === `/api/admin/solicitudes-docente/${ID_PENDIENTE}/documento?inline=true`) {
        return { ok: true, status: 200, blob: async () => new Blob(['png'], { type: 'image/png' }) }
      }
      throw new Error(`Ruta inesperada: ${url}`)
    }))

    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => 'blob:comprobante-test'),
      revokeObjectURL: vi.fn(),
    })

    const ir = vi.fn()
    const onPendientes = vi.fn()
    render(
      <NotificacionesProvider>
        <AdminSolicitudDetalle solicitudId={ID_PENDIENTE} ir={ir} onPendientesActualizadas={onPendientes} />
      </NotificacionesProvider>,
    )

    expect((await screen.findAllByText('Valentina Muñoz')).length).toBeGreaterThan(0)
    expect(screen.getByText('vmunoz@liceosur.cl')).toBeDefined()
    expect(urls.some(u => u.includes('/documento'))).toBe(false)

    // Previsualizar comprobante abre VisorRecurso bajo demanda
    fireEvent.click(screen.getByRole('button', { name: 'Previsualizar' }))
    await waitFor(() => expect(urls.some(u => u.includes('/documento?inline=true'))).toBe(true))
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar visor' }))

    // Validación obligatoria en Rechazar
    fireEvent.click(screen.getByRole('button', { name: 'Rechazar' }))
    const dialogoRechazar = screen.getByRole('dialog', { name: 'Rechazar solicitud' })
    fireEvent.click(within(dialogoRechazar).getByRole('button', { name: 'Rechazar solicitud' }))
    expect(within(dialogoRechazar).getByRole('alert').textContent).toContain('Ingresa el motivo del rechazo')
    fireEvent.click(within(dialogoRechazar).getByRole('button', { name: 'Cancelar' }))

    // Aprobar docente actualiza el expediente, el contador y muestra toast
    fireEvent.click(screen.getByRole('button', { name: 'Aprobar docente' }))
    const dialogoAprobar = screen.getByRole('dialog', { name: 'Aprobar docente' })
    fireEvent.change(within(dialogoAprobar).getByRole('textbox'), { target: { value: 'Verificada correctamente.' } })
    fireEvent.click(within(dialogoAprobar).getByRole('button', { name: 'Aprobar docente' }))

    await waitFor(() => expect(screen.getByText('Resolución')).toBeDefined())
    expect(screen.getByText('Verificada correctamente.')).toBeDefined()
    expect(screen.queryByRole('button', { name: 'Aprobar docente' })).toBeNull()
    await waitFor(() => expect(onPendientes).toHaveBeenCalledWith(0))

    fireEvent.click(screen.getByRole('button', { name: '← Volver' }))
    expect(ir).toHaveBeenCalledWith('/admin/solicitudes')
  })

  it('muestra bloque Resolución y oculta acciones de decisión en una solicitud ya aprobada', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === `/api/admin/solicitudes-docente/${ID_APROBADA}`) {
        return respuestaJson(solicitudAprobada)
      }
      throw new Error(`Ruta inesperada: ${url}`)
    }))

    render(
      <NotificacionesProvider>
        <AdminSolicitudDetalle solicitudId={ID_APROBADA} ir={vi.fn()} />
      </NotificacionesProvider>,
    )

    expect((await screen.findAllByText('Camila Rojas')).length).toBeGreaterThan(0)
    expect(screen.getByText('Resolución')).toBeDefined()
    expect(screen.getByText('Admin Demo')).toBeDefined()
    expect(screen.getByText('Comprobante institucional validado.')).toBeDefined()
    expect(screen.queryByRole('button', { name: 'Aprobar docente' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Rechazar' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Solicitar corrección' })).toBeNull()
  })
})

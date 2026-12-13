import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AdminUsuarioDetalle, AdminUsuarioItem } from '../../lib/api'
import { AdminUsuarios } from './AdminUsuarios'

const ID_DOCENTE = '11111111-1111-4111-8111-111111111111'
const ID_DOCENTE_SIN_ANT = '44444444-4444-4444-8444-444444444444'
const ID_ESTUDIANTE_CON_SOL = '55555555-5555-4555-8555-555555555555'
const ID_ESTUDIANTE_SIN_SOL = '22222222-2222-4222-8222-222222222222'
const ID_SOLICITUD = '33333333-3333-4333-8333-333333333333'

const usuariosPagina0: AdminUsuarioItem[] = [
  {
    id: ID_DOCENTE,
    nombre: 'Camila Rojas',
    email: 'docente.demo@demo.anatomix.cl',
    roles: ['DOCENTE', 'ESTUDIANTE'],
    estado: 'ACTIVO',
    creadoEn: '2026-12-04T14:14:08Z',
    tieneSolicitudDocente: true,
    estadoUltimaSolicitud: 'APROBADA',
  },
  {
    id: ID_DOCENTE_SIN_ANT,
    nombre: 'Docente Sin Antecedentes',
    email: 'docente.sin@example.invalid',
    roles: ['DOCENTE'],
    estado: 'ACTIVO',
    creadoEn: '2026-12-05T10:00:00Z',
    tieneSolicitudDocente: false,
    estadoUltimaSolicitud: null,
  },
  {
    id: ID_ESTUDIANTE_CON_SOL,
    nombre: 'Valentina Muñoz',
    email: 'solicitante.demo@demo.anatomix.cl',
    roles: ['ESTUDIANTE'],
    estado: 'ACTIVO',
    creadoEn: '2026-12-05T11:00:00Z',
    tieneSolicitudDocente: true,
    estadoUltimaSolicitud: 'PENDIENTE',
  },
  {
    id: ID_ESTUDIANTE_SIN_SOL,
    nombre: 'Sofía Castro',
    email: 'estudiante.demo@demo.anatomix.cl',
    roles: ['ESTUDIANTE'],
    estado: 'ACTIVO',
    creadoEn: '2026-12-05T12:00:00Z',
    tieneSolicitudDocente: false,
    estadoUltimaSolicitud: null,
  },
]

const detalleDocente: AdminUsuarioDetalle = {
  id: ID_DOCENTE,
  nombre: 'Camila Rojas',
  email: 'docente.demo@demo.anatomix.cl',
  roles: ['DOCENTE', 'ESTUDIANTE'],
  estado: 'ACTIVO',
  creadoEn: '2026-12-04T14:14:08Z',
  institucionDocente: 'Liceo Demostrativo ANATOMIX',
  docenteAprobadoEn: '2026-12-04T14:14:09Z',
  solicitudesDocente: [
    {
      id: ID_SOLICITUD,
      institucion: 'Liceo Demostrativo ANATOMIX',
      correoInstitucional: 'crojas@liceodemo.cl',
      estado: 'APROBADA',
      creadoEn: '2026-12-04T14:14:08Z',
      decididoEn: '2026-12-04T14:14:09Z',
      motivoDecision: 'Verificada',
    },
  ],
}

function respuestaJson(data: unknown, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => data }
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('AdminUsuarios (079.9.3.1: encabezado compartido, desplegable contextual sin repeticiones)', () => {
  it('usa título Usuarios sin subtítulo, muestra chevron solo con antecedentes, omite datos repetidos y navega a la solicitud', async () => {
    const urls: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      urls.push(url)
      if (url.startsWith('/api/admin/usuarios?')) {
        const page = Number(new URL(url, 'http://localhost').searchParams.get('page'))
        return respuestaJson({
          items: page === 0 ? usuariosPagina0 : [usuariosPagina0[1]],
          page,
          size: 5,
          totalElements: 39,
          totalPages: 8,
        })
      }
      if (url === `/api/admin/usuarios/${ID_DOCENTE}`) {
        return respuestaJson(detalleDocente)
      }
      throw new Error(`Ruta inesperada: ${url}`)
    }))

    const ir = vi.fn()
    render(<AdminUsuarios ir={ir} />)

    expect(screen.getByRole('heading', { level: 1, name: 'Usuarios' })).toBeDefined()
    expect(screen.queryByText(/Consulta las cuentas registradas/i)).toBeNull()
    expect((await screen.findAllByText('Camila Rojas')).length).toBeGreaterThan(0)
    expect(urls.some(u => u.includes('size=5'))).toBe(true)

    // Sin conteos tipo "1-5 de 39" ni "Página 1 de 8"
    expect(screen.queryByText(/39/)).toBeNull()
    expect(screen.queryByText(/Página 1 de/i)).toBeNull()
    expect(screen.getByText('Página 1')).toBeDefined()

    // Chevron solo para cuentas con tieneSolicitudDocente (incluye estudiante con solicitud, excluye docente sin antecedentes)
    expect(screen.getAllByRole('button', { name: 'Ver antecedentes de Camila Rojas' }).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('button', { name: 'Ver antecedentes de Valentina Muñoz' }).length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /Docente Sin Antecedentes/i })).toBeNull()
    expect(screen.queryByRole('button', { name: /Sofía Castro/i })).toBeNull()

    // Expandir desplegable contextual
    fireEvent.click(screen.getAllByRole('button', { name: 'Ver antecedentes de Camila Rojas' })[0])
    expect((await screen.findAllByText('Institución educativa')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('Solicitud docente').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Docencia aprobada el 04\/12\/2026/).length).toBeGreaterThan(0)

    // No repite etiquetas de la fila principal en el desplegable
    expect(screen.queryByText('Correo')).toBeNull()
    expect(screen.queryByText('Fecha de registro')).toBeNull()

    // Navegar hacia el expediente de solicitud docente
    fireEvent.click(screen.getAllByRole('button', { name: 'Ver solicitud →' })[0])
    expect(ir).toHaveBeenCalledWith(`/admin/solicitudes/${ID_SOLICITUD}`)

    // Contraer desplegable y avanzar página
    fireEvent.click(screen.getAllByRole('button', { name: 'Ocultar antecedentes de Camila Rojas' })[0])
    expect(screen.queryByText('Institución educativa')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente →' }))
    await waitFor(() => expect(screen.getByText('Página 2')).toBeDefined())
  })

  it('muestra error con botón Reintentar cuando falla la consulta sin inventar usuarios', async () => {
    let fallo = true
    vi.stubGlobal('fetch', vi.fn(async () => {
      if (fallo) return respuestaJson({ detail: 'Error de conexión.' }, 503)
      return respuestaJson({ items: usuariosPagina0, page: 0, size: 5, totalElements: 2, totalPages: 1 })
    }))

    render(<AdminUsuarios ir={vi.fn()} />)
    expect(await screen.findByText('Error de conexión.')).toBeDefined()
    expect(screen.queryByText('Camila Rojas')).toBeNull()

    fallo = false
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect((await screen.findAllByText('Camila Rojas')).length).toBeGreaterThan(0)
  })
})

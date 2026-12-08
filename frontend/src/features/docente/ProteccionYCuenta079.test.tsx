import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { NotificacionesProvider } from '../../components/Notificaciones'
import { MenuUsuarioDocente } from '../../components/PerfilMenu'
import { Cursos } from './Cursos'
import { MiSolicitud } from './MiSolicitud'
import { ModalCerrarSesionDocente, ModalMiSolicitudDocente } from './ModalesCuentaDocente'
import { PerfilDocente } from './PerfilDocente'
import type { Curso, Sesion, SolicitudDocente } from '../../lib/api'

const mockApi = vi.fn()

vi.mock('../../lib/api', async () => {
  const real = await vi.importActual<typeof import('../../lib/api')>('../../lib/api')
  return {
    ...real,
    api: (...args: unknown[]) => mockApi(...args),
  }
})

function cursoBase(parcial: Partial<Curso>): Curso {
  return {
    id: '00000000-0000-0000-0000-000000000001',
    nombre: 'Anatomía ocular',
    descripcion: 'Curso de prueba',
    estado: 'PUBLICADO',
    docenteId: '00000000-0000-0000-0000-000000000099',
    version: 2,
    versionReglaEducativa: 3,
    creadoEn: '2026-12-01T12:00:00Z',
    actualizadoEn: '2026-12-02T12:00:00Z',
    eliminadoEn: null,
    restauradoEn: null,
    duracionSemanas: 4,
    seleccionesAnatomicas: [],
    cantidadInscritos: 0,
    tieneHistorialAcademico: false,
    puedeVolverABorrador: true,
    protegidoAcademicamente: false,
    finalizado: false,
    ...parcial,
  }
}

const sesionDocente: Sesion = {
  usuarioId: '00000000-0000-0000-0000-000000000099',
  nombre: 'María Fernanda Valenzuela Soto',
  capacidades: ['ESTUDIANTE', 'DOCENTE'],
}

const solicitudAprobada: SolicitudDocente = {
  id: '00000000-0000-0000-0000-000000000777',
  solicitanteId: '00000000-0000-0000-0000-000000000099',
  estado: 'APROBADA',
  institucion: 'Liceo Bicentenario de Ciencias',
  correoInstitucional: 'm.valenzuela@liceobicentenario.cl',
  motivo: 'Implementar prácticas 3D de biología en primero medio.',
  motivoDecision: 'Antecedentes verificados correctamente.',
  decididoPor: '00000000-0000-0000-0000-000000000001',
  creadoEn: '2026-11-15T15:30:00Z',
  decididoEn: '2026-11-16T18:45:00Z',
}

beforeEach(() => {
  mockApi.mockReset()
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  })
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open')
  })
})

afterEach(() => {
  cleanup()
})

describe('Prompt 079.7 — Protección académica, perfil docente y coherencia de cuenta', () => {
  it('bloquea volver a borrador con notificación ámbar según causa real sin mutar el curso', async () => {
    const items = [
      cursoBase({
        id: '11111111-1111-1111-1111-111111111111',
        nombre: 'Curso con inscritos',
        estado: 'PUBLICADO',
        cantidadInscritos: 3,
        puedeVolverABorrador: false,
        protegidoAcademicamente: true,
      }),
      cursoBase({
        id: '22222222-2222-2222-2222-222222222222',
        nombre: 'Curso con historial',
        estado: 'PUBLICADO',
        cantidadInscritos: 0,
        tieneHistorialAcademico: true,
        puedeVolverABorrador: false,
        protegidoAcademicamente: true,
      }),
      cursoBase({
        id: '33333333-3333-3333-3333-333333333333',
        nombre: 'Curso finalizado',
        estado: 'FINALIZADO',
        finalizado: true,
        puedeVolverABorrador: false,
        protegidoAcademicamente: true,
      }),
    ]

    mockApi.mockResolvedValue({
      items,
      page: 0,
      size: 8,
      totalElements: items.length,
      totalPages: 1,
    })

    render(
      <NotificacionesProvider>
        <Cursos />
      </NotificacionesProvider>,
    )

    expect(await screen.findByText('Curso con inscritos')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Más acciones para Curso con inscritos' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Volver a borrador' }))
    expect(await screen.findByText('No puedes devolver a borrador un curso con estudiantes inscritos.')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Más acciones para Curso con inscritos' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Eliminar' }))
    expect(await screen.findByText('No puedes eliminar un curso con estudiantes inscritos.')).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Enviar a la papelera' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Más acciones para Curso con historial' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Volver a borrador' }))
    expect(await screen.findByText('Este curso conserva historial académico y no puede volver a borrador.')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Más acciones para Curso finalizado' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Volver a borrador' }))
    expect(await screen.findByText('No puedes devolver a borrador un curso finalizado.')).toBeTruthy()

    expect(mockApi).toHaveBeenCalledTimes(1)
  })

  it('renderiza PerfilDocente limpio, edita información personal y cambia contraseña con controles accesibles', async () => {
    const ir = vi.fn()
    const onAbrirSolicitud = vi.fn()
    const actualizarSesion = vi.fn()

    mockApi.mockImplementation(async (url: string, opts?: RequestInit) => {
      if (url === '/api/me' && !opts?.method) {
        return {
          usuarioId: sesionDocente.usuarioId,
          nombre: sesionDocente.nombre,
          email: 'docente@anatomix.cl',
          capacidades: sesionDocente.capacidades,
        }
      }
      if (url === '/api/me' && opts?.method === 'PUT') {
        return {
          usuarioId: sesionDocente.usuarioId,
          nombre: 'María Valenzuela',
          email: 'docente@anatomix.cl',
          capacidades: sesionDocente.capacidades,
        }
      }
      if (url === '/api/me/password' && opts?.method === 'PATCH') {
        return undefined
      }
      throw new Error(`Ruta inesperada ${url}`)
    })

    render(
      <NotificacionesProvider>
        <PerfilDocente
          sesion={sesionDocente}
          solicitud={solicitudAprobada}
          ir={ir}
          onAbrirSolicitud={onAbrirSolicitud}
          actualizarSesion={actualizarSesion}
        />
      </NotificacionesProvider>,
    )

    expect(await screen.findByText('docente@anatomix.cl')).toBeTruthy()
    expect(screen.getByText('MS')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Volver' })).toBeNull()
    expect(screen.getByText('Gestiona la contraseña de tu cuenta.')).toBeTruthy()
    expect(screen.queryByText(/Notificaciones por correo/i)).toBeNull()
    expect(screen.queryByText(/Privacidad/i)).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Ver solicitud' }))
    expect(onAbrirSolicitud).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: 'Editar perfil' }))
    const inputNombre = screen.getByLabelText('Nombre completo')
    fireEvent.change(inputNombre, { target: { value: 'María Valenzuela' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    await waitFor(() => {
      expect(actualizarSesion).toHaveBeenCalledWith({ nombre: 'María Valenzuela' })
    })
    expect(await screen.findByText('Información personal actualizada.')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }))
    const passActual = screen.getByLabelText('Contraseña actual') as HTMLInputElement
    expect(passActual.type).toBe('password')
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar contraseña actual' }))
    expect(passActual.type).toBe('text')

    fireEvent.change(passActual, { target: { value: 'ActualClaveSegura123' } })
    fireEvent.change(screen.getByLabelText('Nueva contraseña'), { target: { value: 'NuevaClaveSegura456' } })
    fireEvent.change(screen.getByLabelText('Confirmar nueva contraseña'), { target: { value: 'NuevaClaveSegura456' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar contraseña' }))

    expect(await screen.findByText('Contraseña actualizada correctamente.')).toBeTruthy()
  })

  it('muestra menú de usuario docente accesible y modal de cierre de sesión coherente', async () => {
    const ir = vi.fn()
    const onAbrirSolicitud = vi.fn()
    const onCerrarSesion = vi.fn()
    const onConfirmarSalida = vi.fn()

    render(
      <>
        <MenuUsuarioDocente
          nombre="María Fernanda Valenzuela Soto"
          esDocente
          ir={ir}
          onAbrirSolicitud={onAbrirSolicitud}
          onCerrarSesion={onCerrarSesion}
        />
        <ModalMiSolicitudDocente
          abierto
          solicitud={solicitudAprobada}
          esDocente
          onCerrar={vi.fn()}
        />
        <ModalCerrarSesionDocente
          abierto
          onCerrar={vi.fn()}
          onConfirmar={onConfirmarSalida}
        />
      </>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Menú de cuenta docente' }))
    expect(screen.getByText('María Fernanda Valenzuela Soto')).toBeTruthy()
    expect(screen.getByText('Cuenta docente')).toBeTruthy()

    fireEvent.click(screen.getByRole('menuitem', { name: 'Mi solicitud' }))
    expect(onAbrirSolicitud).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('heading', { name: 'Mi solicitud docente' })).toBeTruthy()
    expect(screen.getAllByText('Aprobada')).toHaveLength(1)
    expect(screen.getByText('Liceo Bicentenario de Ciencias')).toBeTruthy()

    expect(screen.getByText('¿Quieres cerrar tu sesión de ANATOMIX?')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }))
    expect(onConfirmarSalida).toHaveBeenCalledTimes(1)
  })

  it('muestra MiSolicitud simplificada con estado único y formato DD/MM/AAAA 12h AM/PM', () => {
    const onVolver = vi.fn()
    render(
      <MiSolicitud
        sesion={sesionDocente}
        solicitud={solicitudAprobada}
        esDocente
        esElegible
        setSolicitud={vi.fn()}
        onVolver={onVolver}
      />,
    )

    expect(screen.getByRole('heading', { name: 'Mi solicitud' })).toBeTruthy()
    expect(screen.getAllByText('Aprobada')).toHaveLength(1)
    expect(screen.getByText('Liceo Bicentenario de Ciencias')).toBeTruthy()
    expect(screen.getByText('Antecedentes verificados correctamente.')).toBeTruthy()
    expect(screen.getByText(/15\/11\/2026.*p\. m\.|15\/11\/2026.*a\. m\./i)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Volver' }))
    expect(onVolver).toHaveBeenCalledTimes(1)
  })
})

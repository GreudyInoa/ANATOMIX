import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { NotificacionesProvider } from '../../components/Notificaciones'
import { borrarCsrf } from '../../lib/api'
import { Perfil } from './Perfil'

const sesion = { usuarioId: '00000000-0000-0000-0000-000000000031', nombre: 'Mateo Silva', capacidades: ['ESTUDIANTE'] }
const perfil = { ...sesion, email: 'mateo.silva@example.test' }

function renderPerfil(props: Parameters<typeof Perfil>[0]) {
  return render(
    <NotificacionesProvider>
      <Perfil {...props} />
    </NotificacionesProvider>,
  )
}

afterEach(() => {
  cleanup()
  borrarCsrf()
  vi.unstubAllGlobals()
})

it('muestra dos tarjetas horizontales (identidad y seguridad) sin Acceso docente ni elementos obsoletos', async () => {
  const fetchMock = vi.fn(async (url: RequestInfo | URL) => {
    if (String(url) === '/api/me') return { ok: true, status: 200, json: async () => perfil }
    throw new Error(`Ruta inesperada: ${String(url)}`)
  })
  vi.stubGlobal('fetch', fetchMock)

  const { container } = renderPerfil({ sesion, actualizarSesion: vi.fn() })

  expect(await screen.findByRole('heading', { name: 'Mi perfil' })).toBeDefined()
  expect(screen.getByText('Gestiona tu cuenta y tu seguridad.')).toBeDefined()
  expect(await screen.findByText('mateo.silva@example.test')).toBeDefined()
  expect(screen.getByText('Estudiante')).toBeDefined()
  expect(container.querySelector('.perfilDocAvatar')?.textContent).toBe('MS')
  expect(container.querySelector('.perfilDocFilaSecundaria.unaColumna')).not.toBeNull()
  expect(container.querySelector('.perfilDocSeccionHorizontal')).not.toBeNull()
  expect(screen.getByRole('heading', { name: 'Seguridad de la cuenta' })).toBeDefined()

  expect(screen.queryByRole('heading', { name: 'Acceso docente' })).toBeNull()
  expect(screen.queryByRole('button', { name: /Solicitar rol docente|Ver solicitud/i })).toBeNull()
  expect(screen.queryByText('Cuenta personal')).toBeNull()
  expect(screen.queryByText('Preferencias')).toBeNull()
  expect(screen.queryByText(/Notificaciones por correo/i)).toBeNull()
  expect(screen.queryByText('Privacidad')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).toBeNull()
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

it('edita nombre y correo propios reutilizando el modal compartido y el contrato PUT /api/me', async () => {
  const fetch = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    const ruta = String(url)
    if (ruta === '/api/me' && (!init?.method || init.method === 'GET')) return { ok: true, status: 200, json: async () => perfil }
    if (ruta === '/api/auth/csrf') return { ok: true, status: 200, json: async () => ({ headerName: 'X-CSRF-TOKEN', token: 'prueba' }) }
    if (ruta === '/api/me' && init?.method === 'PUT') return { ok: true, status: 200, json: async () => ({ ...perfil, nombre: 'Nombre actualizado' }) }
    throw new Error(`Ruta inesperada: ${ruta}`)
  })
  vi.stubGlobal('fetch', fetch)
  const actualizarSesion = vi.fn()
  renderPerfil({ sesion, actualizarSesion })

  await screen.findByText('mateo.silva@example.test')
  fireEvent.click(screen.getByRole('button', { name: 'Editar perfil' }))
  fireEvent.change(screen.getByLabelText('Nombre completo'), { target: { value: 'Nombre actualizado' } })
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Guardar cambios' }))

  await waitFor(() => expect(actualizarSesion).toHaveBeenCalledWith(expect.objectContaining({ nombre: 'Nombre actualizado' })))
  expect(screen.getByRole('heading', { name: 'Nombre actualizado' })).toBeDefined()
})

it('impide enviar contraseñas nuevas que no coinciden en el modal compartido', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url: RequestInfo | URL) => {
    if (String(url) === '/api/me') return { ok: true, status: 200, json: async () => perfil }
    throw new Error(`Ruta inesperada: ${String(url)}`)
  }))
  renderPerfil({ sesion, actualizarSesion: vi.fn() })

  await screen.findByText('mateo.silva@example.test')
  fireEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }))
  fireEvent.change(screen.getByLabelText('Contraseña actual'), { target: { value: 'Clave-actual-031' } })
  fireEvent.change(screen.getByLabelText('Nueva contraseña'), { target: { value: 'Clave-nueva-031' } })
  fireEvent.change(screen.getByLabelText('Confirmar nueva contraseña'), { target: { value: 'Otra-clave-031' } })
  const btnGuardar = within(screen.getByRole('dialog')).getByRole('button', { name: 'Guardar contraseña' }) as HTMLButtonElement
  expect(btnGuardar.disabled).toBe(true)
})

it('soporta nombres y correos largos sin romper la tarjeta de identidad', async () => {
  const largo = {
    ...sesion,
    nombre: 'María Fernanda Constanza Valdivia Santamaría del Valle',
    email: 'maria.fernanda.constanza.valdivia.santamaria@institucion-educativa.anatomix.cl',
  }
  vi.stubGlobal('fetch', vi.fn(async (url: RequestInfo | URL) => {
    if (String(url) === '/api/me') return { ok: true, status: 200, json: async () => largo }
    throw new Error(`Ruta inesperada: ${String(url)}`)
  }))
  renderPerfil({ sesion: largo, actualizarSesion: vi.fn() })

  expect(await screen.findByRole('heading', { name: largo.nombre })).toBeDefined()
  expect(screen.getByText(largo.email)).toBeDefined()
})

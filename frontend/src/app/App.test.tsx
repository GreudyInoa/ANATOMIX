import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { App } from './App'
import { borrarCsrf } from '../lib/api'

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
})

afterEach(() => {
  cleanup()
  borrarCsrf()
  sessionStorage.clear()
  vi.unstubAllGlobals()
})

it('presenta el registro aprobado sin opciones de roles privilegiados', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 401, json: async () => ({}) }))
  history.replaceState(null, '', '/registro')
  render(<App />)

  expect(await screen.findByRole('heading', { name: 'Crear cuenta' })).toBeDefined()
  expect(screen.getByLabelText('Nombre completo')).toBeDefined()
  expect(screen.getByLabelText('Correo electrónico')).toBeDefined()
  expect(screen.getByLabelText('Contraseña')).toBeDefined()
  expect(screen.getByLabelText('Confirmar contraseña')).toBeDefined()
  const ayudaDocente = screen.getByText('Para solicitar rol docente, primero crea tu cuenta.')
  fireEvent.click(ayudaDocente)
  expect(ayudaDocente.closest('details')?.open).toBe(true)
  expect(screen.getByText('Primero crea tu cuenta y luego solicita el acceso docente.')).toBeDefined()
  expect(screen.getByRole('link', { name: '¿Ya tienes cuenta? Inicia sesión' }).getAttribute('href')).toBe('/login')
  expect(screen.queryByRole('button', { name: 'Docente' })).toBeNull()
})

it('rechaza contraseñas diferentes antes de enviar el registro', async () => {
  const fetch = vi.fn().mockResolvedValue({ ok: false, status: 401, json: async () => ({}) })
  vi.stubGlobal('fetch', fetch)
  history.replaceState(null, '', '/registro')
  render(<App />)

  fireEvent.change(await screen.findByLabelText('Nombre completo'), { target: { value: 'Estudiante sintético' } })
  fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: 'estudiante@example.test' } })
  fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'Clave-segura-024' } })
  fireEvent.change(screen.getByLabelText('Confirmar contraseña'), { target: { value: 'Otra-clave-024' } })
  fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }))

  expect((await screen.findByRole('alert')).textContent).toContain('Las contraseñas no coinciden.')
  expect(fetch).toHaveBeenCalledTimes(1)
})

it('registra solo datos públicos y redirige al login sin autenticar automáticamente', async () => {
  const fetch = vi.fn()
    .mockResolvedValueOnce({ ok: false, status: 401, json: async () => ({}) })
    .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ headerName: 'X-CSRF-TOKEN', token: 'prueba' }) })
    .mockResolvedValueOnce({ ok: true, status: 201, json: async () => ({ usuarioId: '00000000-0000-0000-0000-000000000024' }) })
  vi.stubGlobal('fetch', fetch)
  sessionStorage.setItem('anatomix-retorno', '/explorador/ojo')
  history.replaceState(null, '', '/registro')
  render(<App />)

  fireEvent.change(await screen.findByLabelText('Nombre completo'), { target: { value: 'Estudiante sintético' } })
  fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: 'estudiante@example.test' } })
  fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'Clave-segura-024' } })
  fireEvent.change(screen.getByLabelText('Confirmar contraseña'), { target: { value: 'Clave-segura-024' } })
  fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }))

  await waitFor(() => expect(location.pathname).toBe('/login'))
  expect(sessionStorage.getItem('anatomix-retorno')).toBe('/explorador/ojo')
  expect(fetch).toHaveBeenCalledTimes(3)
  const cuerpo = JSON.parse(String((fetch.mock.calls[2]?.[1] as RequestInit | undefined)?.body)) as Record<string, string>
  expect(cuerpo).toEqual({ nombre: 'Estudiante sintético', email: 'estudiante@example.test', password: 'Clave-segura-024' })
  expect(cuerpo).not.toHaveProperty('rol')
  expect(cuerpo).not.toHaveProperty('confirmarPassword')
})

it('explica el conflicto cuando el correo de registro no está disponible', async () => {
  const fetch = vi.fn()
    .mockResolvedValueOnce({ ok: false, status: 401, json: async () => ({}) })
    .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ headerName: 'X-CSRF-TOKEN', token: 'prueba' }) })
    .mockResolvedValueOnce({ ok: false, status: 409, json: async () => ({ detail: 'No se pudo crear la cuenta con esos datos.' }) })
  vi.stubGlobal('fetch', fetch)
  history.replaceState(null, '', '/registro')
  render(<App />)

  fireEvent.change(await screen.findByLabelText('Nombre completo'), { target: { value: 'Estudiante sintético' } })
  fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: 'estudiante@example.test' } })
  fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'Clave-segura-024' } })
  fireEvent.change(screen.getByLabelText('Confirmar contraseña'), { target: { value: 'Clave-segura-024' } })
  fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }))

  expect((await screen.findByRole('alert')).textContent).toContain('El correo ya está registrado o no está disponible.')
})

it('presenta la portada pública y acceso a catálogo', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 401, json: async () => ({}) }))
  history.replaceState(null, '', '/')
  const { container } = render(<App />)
  expect(await screen.findByRole('heading', { name: /Explora el cuerpo humano/i })).toBeDefined()
  expect(screen.getByRole('link', { name: /Explorar anatomía/i })).toBeDefined()
  expect(screen.getByRole('link', { name: /Iniciar sesión/i })).toBeDefined()
  expect(container.querySelector('.portadaAnatomia')).toBeInstanceOf(HTMLImageElement)
})

it('presenta el login de Figma y cambia el perfil solo como preferencia visual', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 401, json: async () => ({}) }))
  history.replaceState(null, '', '/login')
  render(<App />)

  expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeDefined()
  expect(screen.getByRole('heading', { name: /Tu experiencia de anatomía, a tu ritmo/i })).toBeDefined()
  const selector = document.querySelector('.loginPerfiles') as HTMLElement
  const estudiante = within(selector).getByRole('button', { name: 'Estudiante / público' })
  const docente = within(selector).getByRole('button', { name: 'Docente' })
  expect(estudiante.getAttribute('aria-pressed')).toBe('true')
  expect(docente.getAttribute('aria-pressed')).toBe('false')

  fireEvent.click(docente)

  expect(estudiante.getAttribute('aria-pressed')).toBe('false')
  expect(docente.getAttribute('aria-pressed')).toBe('true')
  expect(screen.getByRole('link', { name: /Regístrate/i }).getAttribute('href')).toBe('/registro')
})

it('limpia correo y clave al cambiar el acceso elegido', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 401, json: async () => ({}) }))
  history.replaceState(null, '', '/login')
  render(<App />)
  fireEvent.change(await screen.findByLabelText('Correo electrónico'), { target: { value: 'anterior@example.test' } })
  fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'Clave-anterior-024' } })
  fireEvent.click(within(document.querySelector('.loginPerfiles') as HTMLElement).getByRole('button', { name: 'Docente' }))
  expect((screen.getByLabelText('Correo electrónico') as HTMLInputElement).value).toBe('')
  expect((screen.getByLabelText('Contraseña') as HTMLInputElement).value).toBe('')
})

it('abre el perfil educativo unificado con tarjetas de identidad y seguridad sin Acceso docente', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ usuarioId: '00000000-0000-0000-0000-000000000030', nombre: 'Estudiante sintético', email: 'est@example.test', capacidades: ['ESTUDIANTE'] }) }))
  history.replaceState(null, '', '/perfil')
  render(<App />)
  expect(await screen.findByRole('heading', { name: 'Mi perfil' })).toBeDefined()
  expect(screen.getByRole('heading', { name: 'Estudiante sintético' })).toBeDefined()
  expect(screen.getByRole('heading', { name: 'Seguridad de la cuenta' })).toBeDefined()
  expect(screen.queryByRole('heading', { name: 'Acceso docente' })).toBeNull()
  expect(location.pathname).toBe('/perfil')
})

it('conserva el modo docente y redirige una URL educativa sin cambiar la experiencia', async () => {
  sessionStorage.setItem('anatomix-experiencia', 'docente')
  const fetch = vi.fn()
    .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ usuarioId: '00000000-0000-0000-0000-000000000031', nombre: 'Docente sintético', capacidades: ['ESTUDIANTE'] }) })
    .mockResolvedValueOnce({ ok: false, status: 404, json: async () => ({ detail: 'Sin solicitud.' }) })
  vi.stubGlobal('fetch', fetch)
  history.replaceState(null, '', '/catalogo')

  render(<App />)

  await waitFor(() => expect(location.pathname).toBe('/docente/solicitud'))
  expect(sessionStorage.getItem('anatomix-experiencia')).toBe('docente')
  expect(await screen.findByRole('heading', { name: 'Mi solicitud' }, { timeout: 5000 })).toBeDefined()
})

it('impide volver a portada, login o registro con una sesión educativa', async () => {
  sessionStorage.setItem('anatomix-experiencia', 'educativa')
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({
    usuarioId: '00000000-0000-0000-0000-000000000032', nombre: 'Estudiante sintético', capacidades: ['ESTUDIANTE'],
  }) }))
  for (const ruta of ['/', '/login', '/registro']) {
    history.replaceState(null, '', ruta)
    const vista = render(<App />)
    await waitFor(() => expect(location.pathname).toBe('/catalogo'))
    expect(screen.getByRole('heading', { name: 'Módulos de aprendizaje' })).toBeDefined()
    vista.unmount()
  }
})

it('lleva una cuenta aprobada al inicio docente y permite elegir la experiencia educativa', async () => {
  const sesionDocente = { usuarioId: '00000000-0000-0000-0000-000000000033', nombre: 'Docente sintético', capacidades: ['ESTUDIANTE', 'DOCENTE'] }
  sessionStorage.setItem('anatomix-experiencia', 'docente')
  vi.stubGlobal('fetch', vi.fn(async (url: string) => ({ ok: true, status: 200, json: async () =>
    url.startsWith('/api/docente/cursos?') || url.startsWith('/api/docente/actividades?')
      ? { items: [], page: 0, size: 3, totalElements: 0, totalPages: 0 }
      : url.startsWith('/api/docente/estudiantes?') ? { resumen: { estudiantesUnicos: 0 }, items: [] } : sesionDocente,
  })))
  history.replaceState(null, '', '/catalogo')
  const vistaDocente = render(<App />)
  await waitFor(() => expect(location.pathname).toBe('/docente'))
  expect(await screen.findByRole('heading', { name: 'Inicio' })).toBeDefined()
  vistaDocente.unmount()

  sessionStorage.setItem('anatomix-experiencia', 'educativa')
  history.replaceState(null, '', '/catalogo')
  render(<App />)
  expect(await screen.findByRole('heading', { name: 'Módulos de aprendizaje' })).toBeDefined()
  expect(location.pathname).toBe('/catalogo')
})

it('cierra la sesión educativa hacia la portada y limpia solo el contexto privado', async () => {
  const sesion = { usuarioId: '00000000-0000-0000-0000-000000000034', nombre: 'Estudiante sintético', capacidades: ['ESTUDIANTE'] }
  const fetch = vi.fn(async (entrada: RequestInfo | URL) => {
    const path = String(entrada)
    if (path === '/api/auth/me') return { ok: true, status: 200, json: async () => sesion }
    if (path === '/api/me') return { ok: true, status: 200, json: async () => ({ ...sesion, email: 'estudiante@example.test' }) }
    if (path === '/api/me/solicitud-docente') return { ok: false, status: 404, json: async () => ({}) }
    if (path === '/api/auth/csrf') return { ok: true, status: 200, json: async () => ({ headerName: 'X-CSRF-TOKEN', token: 'prueba' }) }
    if (path === '/api/auth/logout') return { ok: true, status: 204 }
    return { ok: false, status: 404, json: async () => ({}) }
  })
  vi.stubGlobal('fetch', fetch)
  sessionStorage.setItem('anatomix-experiencia', 'educativa')
  sessionStorage.setItem('anatomix-retorno', '/explorador/ojo')
  sessionStorage.setItem('anatomix-curso-explorador', '{}')
  sessionStorage.setItem('anatomix-apunte-contextual', '{}')
  sessionStorage.setItem('preferencia-ajena', 'conservar')
  history.replaceState(null, '', '/perfil')
  const reemplazar = vi.spyOn(history, 'replaceState')

  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Menú de cuenta' }))
  fireEvent.click(screen.getByRole('menuitem', { name: 'Cerrar sesión' }))
  fireEvent.click(screen.getByRole('dialog', { name: 'Cerrar sesión' }).querySelector('.axCerrarSesionPrimario') as HTMLButtonElement)

  await waitFor(() => expect(location.pathname).toBe('/'))
  expect(await screen.findByRole('heading', { name: /Explora el cuerpo humano/i })).toBeDefined()
  expect(sessionStorage.getItem('anatomix-experiencia')).toBeNull()
  expect(sessionStorage.getItem('anatomix-retorno')).toBeNull()
  expect(sessionStorage.getItem('anatomix-curso-explorador')).toBeNull()
  expect(sessionStorage.getItem('anatomix-apunte-contextual')).toBeNull()
  expect(sessionStorage.getItem('preferencia-ajena')).toBe('conservar')
  expect(reemplazar).toHaveBeenCalledWith(null, '', '/')
  expect(screen.queryByText('Sesión cerrada.')).toBeNull()
  dispatchEvent(new CustomEvent('anatomix:sesion-expirada'))
  expect(location.pathname).toBe('/')
  history.pushState(null, '', '/explorador/ojo')
  dispatchEvent(new PopStateEvent('popstate'))
  expect(await screen.findByRole('heading', { name: 'Acceso requerido' })).toBeDefined()
})

it('conserva la sesión y explica el error si el backend rechaza el logout', async () => {
  const sesion = { usuarioId: '00000000-0000-0000-0000-000000000035', nombre: 'Estudiante sintético', capacidades: ['ESTUDIANTE'] }
  vi.stubGlobal('fetch', vi.fn(async (entrada: RequestInfo | URL) => {
    const path = String(entrada)
    if (path === '/api/auth/me') return { ok: true, status: 200, json: async () => sesion }
    if (path === '/api/me') return { ok: true, status: 200, json: async () => ({ ...sesion, email: 'estudiante@example.test' }) }
    if (path === '/api/me/solicitud-docente') return { ok: false, status: 404, json: async () => ({}) }
    if (path === '/api/auth/csrf') return { ok: true, status: 200, json: async () => ({ headerName: 'X-CSRF-TOKEN', token: 'prueba' }) }
    if (path === '/api/auth/logout') return { ok: false, status: 403, json: async () => ({ detail: 'No se pudo cerrar la sesión.' }) }
    return { ok: false, status: 404, json: async () => ({}) }
  }))
  sessionStorage.setItem('anatomix-experiencia', 'educativa')
  history.replaceState(null, '', '/perfil')

  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Menú de cuenta' }))
  fireEvent.click(screen.getByRole('menuitem', { name: 'Cerrar sesión' }))
  fireEvent.click(screen.getByRole('dialog', { name: 'Cerrar sesión' }).querySelector('.axCerrarSesionPrimario') as HTMLButtonElement)

  expect((await screen.findByRole('alert')).textContent).toContain('No se pudo cerrar la sesión.')
  expect(location.pathname).toBe('/perfil')
  expect(sessionStorage.getItem('anatomix-experiencia')).toBe('educativa')
})

it('envía a portada al cerrar una cuenta con roles docente y estudiante', async () => {
  const sesion = { usuarioId: '00000000-0000-0000-0000-000000000036', nombre: 'Docente en experiencia educativa', capacidades: ['ESTUDIANTE', 'DOCENTE'] }
  vi.stubGlobal('fetch', vi.fn(async (entrada: RequestInfo | URL) => {
    const path = String(entrada)
    if (path === '/api/auth/me') return { ok: true, status: 200, json: async () => sesion }
    if (path === '/api/me') return { ok: true, status: 200, json: async () => ({ ...sesion, email: 'docente@example.test' }) }
    if (path === '/api/me/solicitud-docente') return { ok: true, status: 200, json: async () => ({ estado: 'APROBADA' }) }
    if (path === '/api/auth/csrf') return { ok: true, status: 200, json: async () => ({ headerName: 'X-CSRF-TOKEN', token: 'prueba' }) }
    if (path === '/api/auth/logout') return { ok: true, status: 204 }
    return { ok: false, status: 404, json: async () => ({}) }
  }))
  sessionStorage.setItem('anatomix-experiencia', 'educativa')
  history.replaceState(null, '', '/perfil')

  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Menú de cuenta' }))
  fireEvent.click(screen.getByRole('menuitem', { name: 'Cerrar sesión' }))
  fireEvent.click(screen.getByRole('dialog', { name: 'Cerrar sesión' }).querySelector('.axCerrarSesionPrimario') as HTMLButtonElement)

  await waitFor(() => expect(location.pathname).toBe('/'))
  expect(screen.getByRole('heading', { name: /Explora el cuerpo humano/i })).toBeDefined()
})

it('mantiene abierto el diálogo estudiantil cuando falla el cierre de sesión', async () => {
  const sesion = { usuarioId: '00000000-0000-0000-0000-000000000038', nombre: 'Estudiante sintético', capacidades: ['ESTUDIANTE'] }
  vi.stubGlobal('fetch', vi.fn()
    .mockResolvedValueOnce({ ok: true, status: 200, json: async () => sesion })
    .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ headerName: 'X-CSRF-TOKEN', token: 'prueba' }) })
    .mockResolvedValueOnce({ ok: false, status: 403, json: async () => ({ detail: 'No se pudo cerrar la sesión.' }) }))
  sessionStorage.setItem('anatomix-experiencia', 'educativa')
  history.replaceState(null, '', '/catalogo')

  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Menú de cuenta' }))
  fireEvent.click(screen.getByRole('menuitem', { name: 'Cerrar sesión' }))
  fireEvent.click(screen.getByRole('dialog', { name: 'Cerrar sesión' }).querySelector('.axCerrarSesionPrimario') as HTMLButtonElement)

  expect((await screen.findByRole('alert')).textContent).toContain('No se pudo cerrar la sesión.')
  expect(screen.getByRole('dialog', { name: 'Cerrar sesión' })).toBeDefined()
  expect(screen.getByRole('button', { name: 'Menú de cuenta' })).toBeDefined()
  expect(location.pathname).toBe('/catalogo')
})

it.each([
  { experiencia: 'docente', ruta: '/docente/perfil', capacidades: ['ESTUDIANTE', 'DOCENTE'] },
  { experiencia: 'educativa', ruta: '/admin/perfil', capacidades: ['ADMIN'] },
])('conserva el destino actual de logout en $ruta', async ({ experiencia, ruta, capacidades }) => {
  const sesion = { usuarioId: '00000000-0000-0000-0000-000000000037', nombre: 'Cuenta de prueba', capacidades }
  vi.stubGlobal('fetch', vi.fn(async (entrada: RequestInfo | URL) => {
    const path = String(entrada)
    if (path === '/api/auth/me') return { ok: true, status: 200, json: async () => sesion }
    if (path === '/api/auth/csrf') return { ok: true, status: 200, json: async () => ({ headerName: 'X-CSRF-TOKEN', token: 'prueba' }) }
    if (path === '/api/auth/logout') return { ok: true, status: 204 }
    if (path === '/api/me') return { ok: true, status: 200, json: async () => ({ ...sesion, email: 'cuenta@example.test' }) }
    if (path === '/api/me/solicitud-docente') return { ok: true, status: 200, json: async () => ({ estado: 'APROBADA' }) }
    if (path === '/api/admin/solicitudes-docente/resumen') return { ok: true, status: 200, json: async () => ({ pendientes: 0 }) }
    return { ok: false, status: 404, json: async () => ({}) }
  }))
  sessionStorage.setItem('anatomix-experiencia', experiencia)
  history.replaceState(null, '', ruta)

  render(<App />)
  if (ruta === '/docente/perfil') {
    fireEvent.click(await screen.findByRole('button', { name: 'Menú de cuenta docente' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Cerrar sesión' }))
    fireEvent.click(screen.getByRole('dialog', { name: 'Cerrar sesión' }).querySelector('.axCerrarSesionPrimario') as HTMLButtonElement)
  } else {
    fireEvent.click(await screen.findByRole('button', { name: 'Menú de cuenta' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Cerrar sesión' }))
    fireEvent.click(screen.getByRole('dialog', { name: 'Cerrar sesión' }).querySelector('.axCerrarSesionPrimario') as HTMLButtonElement)
  }

  await waitFor(() => expect(location.pathname).toBe('/'))
  expect(await screen.findByRole('heading', { name: /Explora el cuerpo humano/i })).toBeDefined()
})

it('navega desde el catálogo a la edición anatómica y admite URL directa tras recargar', async () => {
  const modelo = '00000000-0000-0000-0000-000000000101'
  const estructura = '00000000-0000-0000-0000-000000000202'
  const detalleUrl = `/admin/catalogo/${modelo}/estructuras/${estructura}`
  const sesion = { usuarioId: '00000000-0000-0000-0000-000000000037', nombre: 'Administrador', capacidades: ['ADMIN'] }
  const contenido = { nombre: 'Córnea persistente', descripcion: 'Descripción', funcion: 'Función', capa: 'anterior', datosClave: [], informacionAmpliada: 'Ampliada', relacionAnatomica: 'Relación', enfermedadesIds: [] }
  const catalogo = { unidades: [{ id: '00000000-0000-0000-0000-000000000001', nombre: 'Ojo humano', slug: 'ojo', estado: 'DISPONIBLE', actividadesPublicadas: 0, videosPublicados: 0, modelos: [{ id: modelo, versionActivo: '1', estado: 'EN_REVISION', autor: 'Autor', licencia: 'Licencia', estructuras: [{ id: estructura, meshKey: 'cornea', nombre: 'Córnea', orden: 1 }] }] }] }
  vi.stubGlobal('fetch', vi.fn(async (entrada: RequestInfo | URL) => {
    const ruta = String(entrada)
    const datos = ruta === '/api/auth/me' ? sesion
      : ruta === '/api/admin/catalogo' ? catalogo
      : ruta === `/api/anatomia/modelos/${modelo}/educacion` ? { estructuras: { cornea: contenido }, enfermedades: {} }
      : ruta === `/api/admin/catalogo/estructuras/${estructura}/educacion` ? { estructuraId: estructura, meshKey: 'cornea', contenido, version: 0 }
      : ruta === '/api/admin/solicitudes-docente/resumen' ? { pendientes: 0 }
      : null
    return { ok: datos !== null, status: datos !== null ? 200 : 404, json: async () => datos }
  }))
  sessionStorage.setItem('anatomix-experiencia', 'educativa')
  history.replaceState(null, '', `/admin/catalogo/${modelo}`)
  const vista = render(<App />)
  fireEvent.click(await screen.findByText('Estructuras anatómicas'))
  fireEvent.click(await screen.findByRole('button', { name: /Córnea/ }))
  await waitFor(() => expect(location.pathname).toBe(detalleUrl))
  expect(await screen.findByRole('heading', { name: 'Córnea' })).toBeDefined()
  vista.unmount()
  render(<App />)
  expect(await screen.findByRole('heading', { name: 'Córnea' })).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: /Volver/ }))
  await waitFor(() => expect(location.pathname).toBe(`/admin/catalogo/${modelo}`))
  expect(screen.getByText('Estructuras anatómicas').closest('details')?.open).toBe(false)
})

it('impide a estudiantes abrir directamente el explorador administrativo del modelo', async () => {
  const modelo = '00000000-0000-0000-0000-000000000101'
  const fetchMock = vi.fn(async (ruta: RequestInfo | URL) => String(ruta) === '/api/auth/me'
    ? { ok: true, status: 200, json: async () => ({ usuarioId: '00000000-0000-0000-0000-000000000034', nombre: 'Estudiante', capacidades: ['ESTUDIANTE'] }) }
    : { ok: false, status: 403, json: async () => ({}) })
  vi.stubGlobal('fetch', fetchMock)
  sessionStorage.setItem('anatomix-experiencia', 'educativa')
  history.replaceState(null, '', `/admin/catalogo/${modelo}/explorar`)
  render(<App />)
  expect(await screen.findByRole('heading', { name: 'Acceso restringido' })).toBeDefined()
  expect(fetchMock.mock.calls.some(([ruta]) => String(ruta) === '/api/admin/catalogo')).toBe(false)
})

it('redirige directamente al login con aviso contextual cuando caduca la sesión de estudiante en una práctica y recupera el destino', async () => {
  const cursoId = '11111111-1111-4111-8111-111111111111'
  const rutaPractica = `/cursos/${cursoId}/practica`
  const fetchMock = vi.fn(async (ruta: RequestInfo | URL) => {
    const url = String(ruta)
    if (url === '/api/auth/me') return { ok: false, status: 401, json: async () => ({ detail: 'Se requiere una sesión válida.' }) }
    if (url === '/api/auth/csrf') return { ok: true, status: 200, json: async () => ({ headerName: 'X-CSRF-TOKEN', token: 'tok-1' }) }
    if (url === '/api/auth/login') {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          usuarioId: '00000000-0000-0000-0000-000000000041',
          nombre: 'Estudiante Demo',
          capacidades: ['ESTUDIANTE'],
          destino: rutaPractica,
        }),
      }
    }
    return { ok: false, status: 404, json: async () => ({}) }
  })
  vi.stubGlobal('fetch', fetchMock)
  sessionStorage.setItem('anatomix-experiencia', 'educativa')
  history.replaceState(null, '', rutaPractica)

  render(<App />)

  await waitFor(() => expect(location.pathname).toBe('/login'))
  expect(screen.queryByRole('heading', { name: 'Acceso requerido' })).toBeNull()
  expect(await screen.findByText('Tu sesión ha caducado')).toBeDefined()
  expect(screen.getByText('Vuelve a iniciar sesión para continuar donde lo dejaste.')).toBeDefined()
  expect(sessionStorage.getItem('anatomix-retorno')).toBe(rutaPractica)

  fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: 'est@demo.cl' } })
  fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'ClaveSegura123!' } })
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))

  await waitFor(() => expect(location.pathname).toBe(rutaPractica))
  expect(sessionStorage.getItem('anatomix-retorno')).toBeNull()
})

it('redirige directamente al login y recupera destino en caducidad de sesión de docente y administración', async () => {
  const fetchMock = vi.fn(async (ruta: RequestInfo | URL) => {
    const url = String(ruta)
    if (url === '/api/auth/me') return { ok: false, status: 401, json: async () => ({}) }
    if (url === '/api/auth/csrf') return { ok: true, status: 200, json: async () => ({ headerName: 'X-CSRF-TOKEN', token: 'tok-2' }) }
    if (url === '/api/auth/login') {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          usuarioId: '00000000-0000-0000-0000-000000000042',
          nombre: 'Docente Demo',
          capacidades: ['ESTUDIANTE', 'DOCENTE'],
          destino: '/catalogo',
        }),
      }
    }
    return { ok: true, status: 200, json: async () => ({ content: [], totalElements: 0, totalPages: 0, page: 0, size: 10 }) }
  })
  vi.stubGlobal('fetch', fetchMock)
  sessionStorage.setItem('anatomix-experiencia', 'docente')
  history.replaceState(null, '', '/docente/cursos')

  render(<App />)

  await waitFor(() => expect(location.pathname).toBe('/login'))
  expect(await screen.findByText('Tu sesión ha caducado')).toBeDefined()
  expect(sessionStorage.getItem('anatomix-retorno-rol')).toBe('/docente/cursos')

  fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: 'doc@demo.cl' } })
  fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'ClaveSegura123!' } })
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))

  await waitFor(() => expect(location.pathname).toBe('/docente/cursos'))
  expect(sessionStorage.getItem('anatomix-retorno-rol')).toBeNull()
})

it('no muestra aviso de sesión caducada ante credenciales incorrectas en login ni redirige a visitantes no autenticados', async () => {
  const fetchMock = vi.fn(async (ruta: RequestInfo | URL) => {
    const url = String(ruta)
    if (url === '/api/auth/me') return { ok: false, status: 401, json: async () => ({}) }
    if (url === '/api/auth/csrf') return { ok: true, status: 200, json: async () => ({ headerName: 'X-CSRF-TOKEN', token: 'tok-3' }) }
    if (url === '/api/auth/login') return { ok: false, status: 401, json: async () => ({ detail: 'No se pudo iniciar sesión con las credenciales entregadas.' }) }
    return { ok: false, status: 404, json: async () => ({}) }
  })
  vi.stubGlobal('fetch', fetchMock)
  history.replaceState(null, '', '/login')

  render(<App />)

  await screen.findByRole('heading', { name: 'Iniciar sesión' })
  expect(screen.queryByText('Tu sesión ha caducado')).toBeNull()

  fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: 'est@demo.cl' } })
  fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'ClaveIncorrecta1!' } })
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))

  expect(await screen.findByText('No se pudo iniciar sesión con las credenciales entregadas.')).toBeDefined()
  expect(screen.queryByText('Tu sesión ha caducado')).toBeNull()
})

it('recupera la sesión caducada de administración al recibir 403 CSRF_INVALIDO en una mutación', async () => {
  const sesionAdmin = { usuarioId: '00000000-0000-0000-0000-000000000043', nombre: 'Admin Demo', capacidades: ['ADMIN'] }
  let sesionActiva = true
  const fetchMock = vi.fn(async (ruta: RequestInfo | URL) => {
    const url = String(ruta)
    if (url === '/api/auth/me') {
      return sesionActiva
        ? { ok: true, status: 200, json: async () => sesionAdmin }
        : { ok: false, status: 401, json: async () => ({ detail: 'Sesión expirada.' }) }
    }
    if (url === '/api/admin/solicitudes-docente/resumen') return { ok: true, status: 200, json: async () => ({ pendientes: 0 }) }
    if (url.startsWith('/api/admin/usuarios')) return { ok: true, status: 200, json: async () => ({ items: [], totalElements: 0, totalPages: 0, page: 0, size: 5 }) }
    if (url === '/api/auth/csrf') return { ok: true, status: 200, json: async () => ({ headerName: 'X-CSRF-TOKEN', token: 'tok-admin' }) }
    if (url === '/api/auth/login') return { ok: true, status: 200, json: async () => ({ ...sesionAdmin, destino: '/catalogo' }) }
    return { ok: false, status: 404, json: async () => ({}) }
  })
  vi.stubGlobal('fetch', fetchMock)
  sessionStorage.setItem('anatomix-experiencia', 'educativa')
  history.replaceState(null, '', '/admin/usuarios')

  render(<App />)
  expect(await screen.findByRole('heading', { name: 'Usuarios' })).toBeDefined()

  sesionActiva = false
  dispatchEvent(new CustomEvent('anatomix:csrf-invalido'))

  await waitFor(() => expect(location.pathname).toBe('/login'))
  expect(await screen.findByText('Tu sesión ha caducado')).toBeDefined()
  expect(sessionStorage.getItem('anatomix-retorno-rol')).toBe('/admin/usuarios')

  sesionActiva = true
  fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: 'admin@demo.cl' } })
  fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'ClaveSegura123!' } })
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))

  await waitFor(() => expect(location.pathname).toBe('/admin/usuarios'))
  expect(sessionStorage.getItem('anatomix-retorno-rol')).toBeNull()
})

it('conserva acceso directo a /docente/solicitud con sesión nueva o sin sesión preseleccionando perfil docente', async () => {
  const sesionEst = { usuarioId: '00000000-0000-0000-0000-000000000044', nombre: 'Aspirante Docente', capacidades: ['ESTUDIANTE'] }
  vi.stubGlobal('fetch', vi.fn(async (ruta: RequestInfo | URL) => {
    const url = String(ruta)
    if (url === '/api/auth/me') return { ok: true, status: 200, json: async () => sesionEst }
    if (url === '/api/me/solicitud-docente') return { ok: false, status: 404, json: async () => ({ detail: 'Sin solicitud.' }) }
    return { ok: false, status: 404, json: async () => ({}) }
  }))
  history.replaceState(null, '', '/docente/solicitud')
  const vistaConSesion = render(<App />)
  expect(await screen.findByRole('heading', { name: 'Mi solicitud' }, { timeout: 5000 })).toBeDefined()
  expect(location.pathname).toBe('/docente/solicitud')
  expect(sessionStorage.getItem('anatomix-experiencia')).toBe('docente')
  vistaConSesion.unmount()

  sessionStorage.clear()
  vi.stubGlobal('fetch', vi.fn(async (ruta: RequestInfo | URL) => {
    const url = String(ruta)
    if (url === '/api/auth/me') return { ok: false, status: 401, json: async () => ({}) }
    if (url === '/api/auth/csrf') return { ok: true, status: 200, json: async () => ({ headerName: 'X-CSRF-TOKEN', token: 'tok-doc' }) }
    if (url === '/api/auth/login') return { ok: true, status: 200, json: async () => ({ ...sesionEst, destino: '/catalogo' }) }
    if (url === '/api/me/solicitud-docente') return { ok: false, status: 404, json: async () => ({ detail: 'Sin solicitud.' }) }
    return { ok: false, status: 404, json: async () => ({}) }
  }))
  history.replaceState(null, '', '/docente/solicitud')
  render(<App />)
  expect(await screen.findByRole('heading', { name: 'Acceso requerido' })).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: /Iniciar sesión/i }))

  await waitFor(() => expect(location.pathname).toBe('/login'))
  const selector = document.querySelector('.loginPerfiles') as HTMLElement
  expect(within(selector).getByRole('button', { name: 'Docente' }).getAttribute('aria-pressed')).toBe('true')
  expect(sessionStorage.getItem('anatomix-retorno-rol')).toBe('/docente/solicitud')

  fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: 'aspirante@demo.cl' } })
  fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'ClaveSegura123!' } })
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))

  await waitFor(() => expect(location.pathname).toBe('/docente/solicitud'))
})

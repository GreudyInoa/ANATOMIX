import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError, borrarCsrf, EVENTO_SESION_EXPIRADA } from './api'

beforeEach(() => {
  borrarCsrf()
  history.replaceState(null, '', '/catalogo')
})

afterEach(() => {
  borrarCsrf()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('cliente HTTP api()', () => {
  it('adjunta CSRF en mutaciones, reutiliza el token y lo renueva tras 403 CSRF_INVALIDO', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ headerName: 'X-CSRF-TOKEN', token: 'tok-1' }) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ ok: true }) })
      .mockResolvedValueOnce({
        ok: false,
        status: 403,
        json: async () => ({ status: 403, code: 'CSRF_INVALIDO', detail: 'Token CSRF inválido.' }),
      })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ headerName: 'X-CSRF-TOKEN', token: 'tok-2' }) })
      .mockResolvedValueOnce({ ok: true, status: 204 })

    vi.stubGlobal('fetch', fetchMock)

    const primero = await api<{ ok: boolean }>('/api/docente/cursos', { method: 'POST', body: JSON.stringify({ nombre: 'Ojo' }) })
    expect(primero).toEqual({ ok: true })

    const headersPrimero = (fetchMock.mock.calls[1]?.[1] as RequestInit).headers as Headers
    expect(headersPrimero.get('X-CSRF-TOKEN')).toBe('tok-1')
    expect(headersPrimero.get('Content-Type')).toBe('application/json')
    expect((fetchMock.mock.calls[1]?.[1] as RequestInit).credentials).toBe('same-origin')

    await expect(api('/api/docente/cursos/1', { method: 'DELETE' })).rejects.toMatchObject({
      status: 403,
      code: 'CSRF_INVALIDO',
    })

    const tercero = await api<void>('/api/docente/cursos/1', { method: 'DELETE' })
    expect(tercero).toBeUndefined()
    const headersTercero = (fetchMock.mock.calls[4]?.[1] as RequestInit).headers as Headers
    expect(headersTercero.get('X-CSRF-TOKEN')).toBe('tok-2')
  })

  it('emite evento de sesión expirada en 401 de rutas protegidas pero no en /api/auth/me ni /api/auth/login', async () => {
    const eventos: Event[] = []
    const listener = (ev: Event) => eventos.push(ev)
    addEventListener(EVENTO_SESION_EXPIRADA, listener)

    try {
      vi.stubGlobal('fetch', vi.fn()
        .mockResolvedValueOnce({ ok: false, status: 401, json: async () => ({ detail: 'No autenticado.' }) })
        .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ headerName: 'X-CSRF-TOKEN', token: 'tok-login' }) })
        .mockResolvedValueOnce({ ok: false, status: 401, json: async () => ({ detail: 'Credenciales inválidas.' }) })
        .mockResolvedValueOnce({ ok: false, status: 401, json: async () => ({ detail: 'Sesión expirada.' }) }))

      await expect(api('/api/auth/me')).rejects.toBeInstanceOf(ApiError)
      await expect(api('/api/auth/login', { method: 'POST', body: '{}' })).rejects.toBeInstanceOf(ApiError)
      expect(eventos).toHaveLength(0)

      await expect(api('/api/me/apuntes')).rejects.toBeInstanceOf(ApiError)
      expect(eventos).toHaveLength(1)
    } finally {
      removeEventListener(EVENTO_SESION_EXPIRADA, listener)
    }
  })

  it('propaga ProblemDetail con fieldErrors y conflictos 409 sin redirigir a /500', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ headerName: 'X-CSRF-TOKEN', token: 'tok' }) })
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({
          status: 400,
          code: 'ENTRADA_INVALIDA',
          detail: 'Revisa los datos ingresados.',
          fieldErrors: [{ field: 'titulo', message: 'Obligatorio.' }],
        }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: async () => ({ status: 409, code: 'CONFLICTO', detail: 'Versión desactualizada.' }),
      }))

    try {
      await api('/api/me/apuntes', { method: 'POST', body: '{}' })
      expect.unreachable('Debió fallar con 400')
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError)
      const apiError = error as ApiError
      expect(apiError.status).toBe(400)
      expect(apiError.code).toBe('ENTRADA_INVALIDA')
      expect(apiError.problema.fieldErrors).toEqual([{ field: 'titulo', message: 'Obligatorio.' }])
    }

    await expect(api('/api/me/apuntes/1', { method: 'PUT', body: '{}' })).rejects.toMatchObject({
      status: 409,
      code: 'CONFLICTO',
      message: 'Versión desactualizada.',
    })
    expect(location.pathname).toBe('/catalogo')
  })

  it('no redirige a /500 ante indisponibilidad documental MongoDB (503 SERVICIO_DOCUMENTAL_NO_DISPONIBLE)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 503,
      json: async () => ({
        status: 503,
        code: 'SERVICIO_DOCUMENTAL_NO_DISPONIBLE',
        detail: 'El registro de exploración no está disponible temporalmente.',
      }),
    }))

    await expect(api('/api/exploracion/eventos')).rejects.toMatchObject({
      status: 503,
      code: 'SERVICIO_DOCUMENTAL_NO_DISPONIBLE',
    })
    expect(location.pathname).toBe('/catalogo')
  })

  it('redirige a /500 ante errores 500 o 503 genéricos, salvo redirigirEn500: false', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        json: async () => ({ status: 503, code: 'ERROR_SERVICIO', detail: 'Servicio no disponible.' }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({ status: 500, detail: 'Error interno.' }),
      }))

    await expect(api('/api/me/cursos', { redirigirEn500: false })).rejects.toMatchObject({ status: 503 })
    expect(location.pathname).toBe('/catalogo')

    await expect(api('/api/me/cursos')).rejects.toMatchObject({ status: 500 })
    expect(location.pathname).toBe('/500')
  })
})

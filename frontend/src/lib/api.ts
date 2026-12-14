import type { Problema } from '../types/comun'
import { ApiError, CODIGO_CSRF_INVALIDO, CODIGO_SERVICIO_DOCUMENTAL_NO_DISPONIBLE } from './errores'

export * from '../types'
export { ApiError }

export const EVENTO_SESION_EXPIRADA = 'anatomix:sesion-expirada'
export const EVENTO_CSRF_INVALIDO = 'anatomix:csrf-invalido'

type TokenCsrf = { headerName: string; token: string }
export type OpcionesApi = RequestInit & {
  redirigirEn500?: boolean
}

const RUTAS_SIN_EXPIRACION_401 = new Set([
  '/api/auth/login',
  '/api/auth/logout',
  '/api/auth/registro',
  '/api/auth/csrf',
  '/api/auth/me',
])

const RUTAS_ROTACION_CSRF = new Set([
  '/api/auth/login',
  '/api/auth/logout',
])

let csrf: TokenCsrf | null = null

async function obtenerCsrf(): Promise<TokenCsrf> {
  if (csrf) return csrf
  const res = await fetch('/api/auth/csrf', { credentials: 'same-origin' }).catch(() => {
    throw new ApiError(0, { detail: 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo nuevamente.' })
  })
  if (!res.ok) {
    throw new ApiError(res.status, { detail: 'No se pudo preparar la solicitud segura.' })
  }
  csrf = await res.json() as TokenCsrf
  return csrf
}

function esErrorCsrf(status: number, problema: Problema): boolean {
  if (status !== 403) return false
  return problema.code === CODIGO_CSRF_INVALIDO || JSON.stringify(problema).includes(CODIGO_CSRF_INVALIDO)
}

function esErrorDocumentalRecuperable(status: number, problema: Problema): boolean {
  return status === 503 && problema.code === CODIGO_SERVICIO_DOCUMENTAL_NO_DISPONIBLE
}

export async function api<T>(ruta: string, init: OpcionesApi = {}): Promise<T> {
  const { redirigirEn500 = true, ...fetchInit } = init
  const metodo = fetchInit.method?.toUpperCase() || 'GET'
  const esMutacion = !['GET', 'HEAD'].includes(metodo)

  if (esMutacion && !csrf) {
    await obtenerCsrf()
  }

  const headers = new Headers(fetchInit.headers)
  if (fetchInit.body && !(fetchInit.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }
  if (csrf && esMutacion) {
    headers.set(csrf.headerName, csrf.token)
  }

  const res = await fetch(ruta, { ...fetchInit, headers, credentials: 'same-origin' }).catch(() => {
    throw new ApiError(0, { detail: 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo nuevamente.' })
  })

  if (!res.ok) {
    const problema = await res.json().catch(() => ({})) as Problema
    // 401 real en una solicitud autenticada: invalida sesión local. 403 conserva la sesión (operación prohibida).
    if (res.status === 401 && !RUTAS_SIN_EXPIRACION_401.has(ruta)) {
      csrf = null
      dispatchEvent(new CustomEvent(EVENTO_SESION_EXPIRADA))
    }
    if (esErrorCsrf(res.status, problema)) {
      csrf = null
      if (!RUTAS_SIN_EXPIRACION_401.has(ruta)) {
        dispatchEvent(new CustomEvent(EVENTO_CSRF_INVALIDO))
      }
    }
    // 503 SERVICIO_DOCUMENTAL_NO_DISPONIBLE (MongoDB) es degradación controlada local, nunca redirección a /500.
    if (res.status >= 500 && redirigirEn500 && !esErrorDocumentalRecuperable(res.status, problema) && location.pathname !== '/500') {
      history.pushState(null, '', '/500')
      dispatchEvent(new PopStateEvent('popstate'))
    }
    throw new ApiError(res.status, problema)
  }

  if (metodo === 'POST' && RUTAS_ROTACION_CSRF.has(ruta)) {
    csrf = null
  }
  return res.status === 204 ? undefined as T : await res.json() as T
}

export function borrarCsrf() {
  csrf = null
}

export async function apiMultipartConProgreso<T>(ruta: string, metodo: 'POST' | 'PUT', datos: FormData,
  onProgreso: (porcentaje: number) => void): Promise<T> {
  const token = await obtenerCsrf()
  return new Promise<T>((resolver, rechazar) => {
    const solicitud = new XMLHttpRequest()
    solicitud.open(metodo, ruta)
    solicitud.withCredentials = true
    solicitud.setRequestHeader(token.headerName, token.token)
    solicitud.upload.onprogress = evento => {
      if (evento.lengthComputable) onProgreso(Math.round(evento.loaded * 100 / evento.total))
    }
    solicitud.onload = () => {
      if (solicitud.status >= 200 && solicitud.status < 300) {
        try { resolver(JSON.parse(solicitud.responseText) as T) }
        catch { rechazar(new ApiError(solicitud.status, { detail: 'Respuesta inesperada del servidor.' })) }
      } else {
        let problema: Problema = {}
        try { problema = JSON.parse(solicitud.responseText) as Problema } catch { /* respuesta sin JSON */ }
        if (solicitud.status === 401) {
          csrf = null
          dispatchEvent(new CustomEvent(EVENTO_SESION_EXPIRADA))
        }
        if (esErrorCsrf(solicitud.status, problema)) {
          csrf = null
          dispatchEvent(new CustomEvent(EVENTO_CSRF_INVALIDO))
        }
        if (solicitud.status === 413 && !problema.detail) problema.detail = 'El archivo supera el límite de 100 MiB.'
        rechazar(new ApiError(solicitud.status, problema))
      }
    }
    solicitud.onerror = () => rechazar(new ApiError(0, { detail: 'No se pudo conectar con el servidor.' }))
    solicitud.send(datos)
  })
}

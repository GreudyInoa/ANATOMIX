export type Sesion = { usuarioId: string; nombre: string; capacidades: string[] }
export type Opcion = { id: string; texto: string; orden: number; correcta: boolean | null }
export type Pregunta = { id: string; enunciado: string; explicacion: string | null; puntos: number; orden: number; opciones: Opcion[] }
export type Actividad = { id: string; titulo: string; descripcion: string; estado: string; unidadId: string; docenteId: string; version: number; preguntas: Pregunta[] }
export type Pagina<T> = { items: T[]; page: number; size: number; totalElements: number; totalPages: number }
export type OpcionIn = { texto: string; correcta: boolean }
export type PreguntaIn = { enunciado: string; explicacion: string; puntos: number; opciones: OpcionIn[] }
export type ActividadIn = { titulo: string; descripcion: string; version: number; preguntas: PreguntaIn[] }
export type Resultado = { id: string; puntaje: number; maximo: number; respuestas: { preguntaId: string; correcta: boolean; puntos: number; opcionCorrectaId: string; explicacion: string }[] }
export type Problema = { detail?: string; fieldErrors?: { field: string; message: string }[] }

let csrf: { headerName: string; token: string } | null = null

export class ApiError extends Error {
  constructor(public status: number, public problema: Problema) {
    super(problema.detail || `Error HTTP ${status}`)
  }
}

export async function api<T>(ruta: string, init: RequestInit = {}): Promise<T> {
  const metodo = init.method?.toUpperCase() || 'GET'
  if (!['GET', 'HEAD'].includes(metodo) && !csrf) {
    const res = await fetch('/api/auth/csrf', { credentials: 'same-origin' })
    if (!res.ok) throw new ApiError(res.status, { detail: 'No se pudo preparar la solicitud segura.' })
    csrf = await res.json() as { headerName: string; token: string }
  }
  const headers = new Headers(init.headers)
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json')
  if (csrf && !['GET', 'HEAD'].includes(metodo)) headers.set(csrf.headerName, csrf.token)
  const res = await fetch(ruta, { ...init, headers, credentials: 'same-origin' })
  if (!res.ok) {
    const problema = await res.json().catch(() => ({})) as Problema
    if (res.status === 403 && JSON.stringify(problema).includes('CSRF_INVALIDO')) csrf = null
    if (res.status >= 500 && location.pathname !== '/500') {
      history.pushState(null, '', '/500')
      dispatchEvent(new PopStateEvent('popstate'))
    }
    throw new ApiError(res.status, problema)
  }
  if (metodo === 'POST' && ['/api/auth/login', '/api/auth/logout'].includes(ruta)) csrf = null
  return res.status === 204 ? undefined as T : await res.json() as T
}

export function borrarCsrf() { csrf = null }

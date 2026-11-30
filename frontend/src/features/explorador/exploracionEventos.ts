import { EVENTO_SESION_EXPIRADA } from '../../lib/api'

export type TipoEventoExploracion =
  | 'INICIO_EXPLORACION'
  | 'SELECCION_ESTRUCTURA'
  | 'CAMBIO_MODO_VISUAL'
  | 'AISLAMIENTO_ESTRUCTURA'
  | 'APERTURA_VISOR_AMPLIADO'
  | 'CIERRE_VISOR_AMPLIADO'
  | 'FIN_EXPLORACION'

export type MetadatosExploracion = {
  modoVisual?: string
  aislada?: boolean
  ampliado?: boolean
  grupoAnatomico?: string
  tiempoCargaMs?: number
  duracionSegundos?: number
  origenSeleccion?: 'lista' | 'modelo_3d' | 'visor_ampliado'
}

export type EntradaEventoExploracion = {
  sesionExploracionId: string
  unidadId: string
  organoSlug: string
  modeloVersion?: string | null
  estructuraMeshKey?: string | null
  cursoId?: string | null
  tipoEvento: TipoEventoExploracion
  metadatos?: MetadatosExploracion
}

let csrfTokenCache: { headerName: string; token: string } | null = null
let enVuelo = 0
let ultimaHuella = ''
let ultimaMarcaMs = 0

export function crearUuidExploracion(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

async function asegurarCsrf(signal: AbortSignal): Promise<{ headerName: string; token: string } | null> {
  if (csrfTokenCache) return csrfTokenCache
  const res = await fetch('/api/auth/csrf', { credentials: 'same-origin', signal })
  if (!res.ok) return null
  csrfTokenCache = await res.json() as { headerName: string; token: string }
  return csrfTokenCache
}

export async function registrarEventoExploracion(
  entrada: EntradaEventoExploracion,
  alCambiarDisponibilidad?: (disponible: boolean) => void,
  keepalive = false,
): Promise<void> {
  const ahora = Date.now()
  const huella = `${entrada.tipoEvento}:${entrada.estructuraMeshKey ?? ''}:${entrada.metadatos?.modoVisual ?? ''}:${entrada.metadatos?.aislada ?? ''}`
  if (huella === ultimaHuella && ahora - ultimaMarcaMs < 750) {
    return
  }
  if (enVuelo >= 3) {
    return
  }
  ultimaHuella = huella
  ultimaMarcaMs = ahora
  enVuelo += 1

  const controlador = new AbortController()
  const temporizador = setTimeout(() => controlador.abort(), 3500)

  try {
    const csrf = await asegurarCsrf(controlador.signal)
    if (!csrf) return

    const cuerpo = {
      eventoId: crearUuidExploracion(),
      sesionExploracionId: entrada.sesionExploracionId,
      unidadId: entrada.unidadId,
      organoSlug: entrada.organoSlug,
      modeloVersion: entrada.modeloVersion ?? undefined,
      estructuraMeshKey: entrada.estructuraMeshKey ?? undefined,
      cursoId: entrada.cursoId ?? undefined,
      tipoEvento: entrada.tipoEvento,
      metadatos: entrada.metadatos ?? {},
    }

    let res = await fetch('/api/exploracion/eventos', {
      method: 'POST',
      credentials: 'same-origin',
      keepalive,
      signal: controlador.signal,
      headers: {
        'Content-Type': 'application/json',
        [csrf.headerName]: csrf.token,
      },
      body: JSON.stringify(cuerpo),
    })

    if (res.status === 403) {
      csrfTokenCache = null
      const nuevoCsrf = await asegurarCsrf(controlador.signal)
      if (nuevoCsrf) {
        res = await fetch('/api/exploracion/eventos', {
          method: 'POST',
          credentials: 'same-origin',
          keepalive,
          signal: controlador.signal,
          headers: {
            'Content-Type': 'application/json',
            [nuevoCsrf.headerName]: nuevoCsrf.token,
          },
          body: JSON.stringify(cuerpo),
        })
      }
    }

    if (res.status === 401) {
      csrfTokenCache = null
      dispatchEvent(new CustomEvent(EVENTO_SESION_EXPIRADA))
      return
    }

    if (res.status === 503) {
      alCambiarDisponibilidad?.(false)
      return
    }

    if (res.ok) {
      alCambiarDisponibilidad?.(true)
    }
  } catch {
    // El visor 3D no se bloquea ante errores de red o timeouts breves del canal de telemetría técnica.
  } finally {
    clearTimeout(temporizador)
    enVuelo = Math.max(0, enVuelo - 1)
  }
}

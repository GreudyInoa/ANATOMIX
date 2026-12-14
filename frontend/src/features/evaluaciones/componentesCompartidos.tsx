import type { ReactNode } from 'react'

const PREFIJO_POSICION_EVAL = 'anatomix-eval-pos:'

export function guardarPosicionEvaluacion(intentoId: string, indice: number): void {
  try {
    sessionStorage.setItem(`${PREFIJO_POSICION_EVAL}${intentoId}`, String(Math.max(0, indice)))
  } catch {
    // Almacenamiento no disponible en entorno restringido
  }
}

export function leerPosicionEvaluacion(intentoId: string, totalPreguntas: number): number {
  if (totalPreguntas <= 0) return 0
  try {
    const crudo = sessionStorage.getItem(`${PREFIJO_POSICION_EVAL}${intentoId}`)
    if (crudo == null) return 0
    const parsed = Number.parseInt(crudo, 10)
    if (!Number.isFinite(parsed) || parsed < 0) return 0
    return Math.min(totalPreguntas - 1, parsed)
  } catch {
    return 0
  }
}

export function limpiarPosicionEvaluacion(intentoId: string): void {
  try {
    sessionStorage.removeItem(`${PREFIJO_POSICION_EVAL}${intentoId}`)
  } catch {
    // Almacenamiento no disponible
  }
}

export function IconoSalirEvaluacion() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  )
}

export function IconoEntregarEvaluacion() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  )
}

export function IconoAlertaEvaluacion() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  )
}

export function IconoIniciarExamen() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="13" r="8" />
      <path d="M12 9v4l2.5 1.5" />
      <path d="M9 2h6" />
    </svg>
  )
}

export function AvisoErrorEvaluacion({
  mensaje,
  onReintentar,
  etiquetaReintentar = 'Reintentar',
  accionSecundaria,
}: {
  mensaje: string
  onReintentar?: () => void
  etiquetaReintentar?: string
  accionSecundaria?: ReactNode
}) {
  return (
    <div className="evalErrorInline" role="alert">
      <p>{mensaje}</p>
      {(onReintentar || accionSecundaria) && (
        <div className="evalErrorAcciones">
          {onReintentar && (
            <button type="button" className="papBtnRestaurar" onClick={onReintentar}>
              {etiquetaReintentar}
            </button>
          )}
          {accionSecundaria}
        </div>
      )}
    </div>
  )
}

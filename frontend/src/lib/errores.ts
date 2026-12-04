import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import type { Problema } from '../types/comun'

export const CODIGO_CSRF_INVALIDO = 'CSRF_INVALIDO'
export const CODIGO_SERVICIO_DOCUMENTAL_NO_DISPONIBLE = 'SERVICIO_DOCUMENTAL_NO_DISPONIBLE'

export class ApiError extends Error {
  constructor(
    public status: number,
    public problema: Problema,
  ) {
    super(problema.detail || `Error HTTP ${status}`)
    this.name = 'ApiError'
  }

  get code(): string | undefined {
    return this.problema.code
  }

  get esServicioDocumentalNoDisponible(): boolean {
    return this.status === 503 && this.problema.code === CODIGO_SERVICIO_DOCUMENTAL_NO_DISPONIBLE
  }

  get esConflicto(): boolean {
    return this.status === 409
  }
}

export function textoError(error: unknown, respaldo = 'No se pudo completar la operación.'): string {
  return error instanceof Error && error.message ? error.message : respaldo
}

export function aplicarErroresFormulario<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  camposPermitidos?: readonly Path<T>[],
): boolean {
  if (!(error instanceof ApiError) || !error.problema.fieldErrors?.length) {
    return false
  }
  const permitidos = camposPermitidos ? new Set<string>(camposPermitidos) : null
  let aplicado = false
  for (const campo of error.problema.fieldErrors) {
    if (!permitidos || permitidos.has(campo.field)) {
      setError(campo.field as Path<T>, { message: campo.message })
      aplicado = true
    }
  }
  return aplicado
}

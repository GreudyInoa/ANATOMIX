export type BorradorApunteExplorador = {
  titulo?: string
  categoriaAnatomica?: string
  contenido?: string
  estructuraId?: string | null
  modeloId?: string
}

const CLAVE_BORRADOR_EXPLORADOR = 'anatomix-apunte-contextual'

export function prepararApunteDesdeExplorador(datos: {
  titulo: string
  categoriaAnatomica: string
  contenido?: string
  estructuraId?: string | null
  modeloId?: string
}) {
  sessionStorage.setItem(CLAVE_BORRADOR_EXPLORADOR, JSON.stringify(datos))
}

export function leerBorradorApunteExplorador(): BorradorApunteExplorador | null {
  const crudo = sessionStorage.getItem(CLAVE_BORRADOR_EXPLORADOR)
  if (!crudo) return null
  try {
    return JSON.parse(crudo) as BorradorApunteExplorador
  } catch {
    return null
  }
}

export function limpiarBorradorApunteExplorador(): void {
  sessionStorage.removeItem(CLAVE_BORRADOR_EXPLORADOR)
}

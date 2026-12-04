export type BorradorApunteExplorador = {
  titulo?: string
  categoriaAnatomica?: string
  contenido?: string
}

const CLAVE_BORRADOR_EXPLORADOR = 'anatomix-apunte-contextual'

export function prepararApunteDesdeExplorador(datos: {
  titulo: string
  categoriaAnatomica: string
  contenido?: string
}) {
  sessionStorage.setItem(CLAVE_BORRADOR_EXPLORADOR, JSON.stringify(datos))
}

export function consumirBorradorApunteExplorador(): BorradorApunteExplorador | null {
  const crudo = sessionStorage.getItem(CLAVE_BORRADOR_EXPLORADOR)
  if (!crudo) return null
  sessionStorage.removeItem(CLAVE_BORRADOR_EXPLORADOR)
  try {
    return JSON.parse(crudo) as BorradorApunteExplorador
  } catch {
    return null
  }
}

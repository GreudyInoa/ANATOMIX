// UUID fijados para Eye V1 por la migración V5; el manifiesto 3D solo entrega mesh keys.
const INDICE_ESTRUCTURA_OJO: Record<string, number> = {
  esclerotica: 201,
  cornea: 202,
  iris: 203,
  cristalino: 204,
  retina: 205,
  coroides: 206,
  humor_vitreo: 207,
  humor_acuoso: 208,
  cuerpo_ciliar: 209,
  procesos_ciliares: 210,
  ligamentos_suspensorios: 211,
  disco_optico: 212,
  macula: 213,
  fovea: 214,
  limbo: 215,
  nervio_optico: 216,
}

export function estructuraOjoUuid(clave: string | null): string | null {
  const indice = clave ? INDICE_ESTRUCTURA_OJO[clave] : undefined
  return indice ? `00000000-0000-0000-0000-${String(indice).padStart(12, '0')}` : null
}

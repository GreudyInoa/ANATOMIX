import { api, ApiError } from '../../lib/api'
import type { EnfermedadOcular, InfoEstructura } from '../explorador/educacion'

export type DetalleEducativo = { estructuraId: string; meshKey: string; contenido: InfoEstructura; version: number }
export type ModeloEducativo = { estructuras: Record<string, InfoEstructura>; enfermedades: Record<string, EnfermedadOcular> }
export type TemaEncontrado = { id: string; nombre: string; resumen: string; urlFuente: string | null; medlineplusId: string | null; sinonimos?: string[]; externo: boolean }
export type Sugerencia = { id: string; descripcion: string | null; funcion: string | null; datosClave: string[]; enfermedades: TemaEncontrado[]; fuentes: NonNullable<InfoEstructura['fuentes']>; avisos: string[] }
export type PropuestaEstructura = {
  actual: DetalleEducativo
  contenido: InfoEstructura
  sugerencia: Sugerencia
  enfermedades: Record<string, EnfermedadOcular>
  aprobada: boolean
  error?: string
  conflicto?: boolean
}

const palabrasComunes = new Set(['para', 'como', 'esta', 'este', 'estos', 'estas', 'sobre', 'entre', 'donde', 'desde', 'hacia', 'parte', 'tiene', 'puede', 'tambien', 'porque', 'cuando', 'forma', 'manera', 'estructura', 'organo', 'humano'])

function conceptos(texto: string) {
  return new Set((texto.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z]{3,}/g) ?? [])
    .filter(palabra => !palabrasComunes.has(palabra))
    .map(palabra => palabra.slice(0, 5)))
}

function redundante(dato: string, existente: string) {
  const nuevos = conceptos(dato)
  const previos = conceptos(existente)
  if (nuevos.size < 2 || previos.size < 2) return false
  const compartidos = [...nuevos].filter(palabra => previos.has(palabra)).length
  return compartidos >= 2 && compartidos / nuevos.size >= .8
}

function afirmacionIndependiente(dato: string) {
  const texto = dato.trim()
  return texto.length >= 35 && /^[\p{Lu}]/u.test(texto) && !/^(además|también|sin embargo|por ello|por eso|esto|esta|este|asimismo|igualmente|a su vez)\b/i.test(texto)
}

function nombreNormalizado(nombre: string) {
  return nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

function idExterno(id: string) {
  return /^(?:medlineplus|wikipedia):/.test(id) ? id : null
}

export function resolverEnfermedades(actual: string[], sugeridas: TemaEncontrado[], catalogo: Record<string, EnfermedadOcular> = {}) {
  const resultado = [...new Set(actual)]
  const entidades = new Map<string, Set<string>>()
  const registrar = (clave: string, id: string) => entidades.set(clave, new Set([...(entidades.get(clave) ?? []), id]))
  const medlinePorId = new Map<string, string>()
  for (const id of new Set([...resultado, ...Object.keys(catalogo)])) {
    const enfermedad = catalogo[id]
    if (enfermedad?.medlineplusId) medlinePorId.set(id, enfermedad.medlineplusId)
    registrar(`id:${id}`, id)
    if (enfermedad?.nombre) registrar(`nombre:${nombreNormalizado(enfermedad.nombre)}`, id)
    if (enfermedad?.urlFuente) registrar(`url:${enfermedad.urlFuente}`, id)
    if (enfermedad?.medlineplusId) registrar(`medlineplus:${enfermedad.medlineplusId}`, id)
    if (enfermedad?.wikipediaId) registrar(`wikipedia:${enfermedad.wikipediaId}`, id)
  }
  for (const tema of sugeridas) {
    const claves = [`id:${tema.id}`, `nombre:${nombreNormalizado(tema.nombre)}`]
    if (tema.medlineplusId) claves.push(`medlineplus:${tema.medlineplusId}`)
    if (tema.urlFuente) claves.push(`url:${tema.urlFuente}`)
    const externo = idExterno(tema.id)
    if (externo) claves.push(externo)
    if (tema.medlineplusId) for (const sinonimo of tema.sinonimos ?? []) claves.push(`nombre:${nombreNormalizado(sinonimo)}`)
    const existente = claves.flatMap(clave => [...(entidades.get(clave) ?? [])]).find(id => {
      const medlinePrevio = medlinePorId.get(id)
      return !medlinePrevio || !tema.medlineplusId || medlinePrevio === tema.medlineplusId
    })
    const id = existente ?? tema.id
    if (!resultado.includes(id)) resultado.push(id)
    if (tema.medlineplusId) medlinePorId.set(id, tema.medlineplusId)
    for (const clave of claves) registrar(clave, id)
  }
  return resultado
}

export function aplicarSugerencia(actual: InfoEstructura, propuesta: Sugerencia, catalogo: Record<string, EnfermedadOcular> = {}): InfoEstructura {
  const preferir = (existente: string, sugerido: string | null) => {
    if (!sugerido?.trim()) return existente
    const palabrasActuales = existente.trim().split(/\s+/).length
    const palabrasSugeridas = sugerido.trim().split(/\s+/).length
    return palabrasActuales >= 12 && palabrasSugeridas < palabrasActuales * .65 ? existente : sugerido.trim()
  }
  const funcionMejora = (sugerida: string | null) => {
    if (!sugerida?.trim()) return false
    const texto = sugerida.trim()
    const sujeto = actual.nombre.toLocaleLowerCase('es')
    const mencionaSujeto = texto.toLocaleLowerCase('es').includes(sujeto)
    const papel = /\b(permite|protege|transmite|transforma|refracta|enfoca|regula|produce|mantiene|nutre|conecta|detecta|sostiene|filtra|conduce|recibe)\b/i.test(texto)
    if (actual.funcion.trim() && (!mencionaSujeto || !papel)) return false
    if (actual.funcion.trim()) {
      const palabras = (valor: string) => new Set((valor.toLocaleLowerCase('es').match(/[\p{L}]{5,}/gu) ?? []))
      const existentes = palabras(actual.funcion)
      const sugeridas = palabras(texto)
      const conservadas = [...existentes].filter(palabra => sugeridas.has(palabra)).length
      if (texto.length < actual.funcion.trim().length * 1.15 || (existentes.size > 0 && conservadas / existentes.size < .6)) return false
    }
    return true
  }
  const descripcion = preferir(actual.descripcion, propuesta.descripcion)
  const funcion = funcionMejora(propuesta.funcion) ? preferir(actual.funcion, propuesta.funcion) : actual.funcion
  const datosNuevos: string[] = []
  for (const dato of propuesta.datosClave) {
    const texto = dato.trim()
    if (!afirmacionIndependiente(texto)) continue
    if ([descripcion, funcion, ...actual.datosClave, ...datosNuevos].some(existente => redundante(texto, existente))) continue
    datosNuevos.push(texto)
  }
  return {
    ...actual,
    descripcion,
    funcion,
    datosClave: [...actual.datosClave, ...datosNuevos].slice(0, 20),
    enfermedadesIds: resolverEnfermedades(actual.enfermedadesIds, propuesta.enfermedades, catalogo),
  }
}

export function hayCambios(actual: InfoEstructura, propuesta: InfoEstructura) {
  return actual.descripcion !== propuesta.descripcion || actual.funcion !== propuesta.funcion
    || JSON.stringify(actual.datosClave) !== JSON.stringify(propuesta.datosClave)
    || JSON.stringify(actual.enfermedadesIds) !== JSON.stringify(propuesta.enfermedadesIds)
}

export function enfermedadesSugeridas(propuesta: Sugerencia): Record<string, EnfermedadOcular> {
  return Object.fromEntries(propuesta.enfermedades.map(tema => [tema.id, { id: tema.id, nombre: tema.nombre, resumen: tema.resumen, urlFuente: tema.urlFuente ?? undefined }]))
}

export function guardarContenido(actual: DetalleEducativo, contenido: InfoEstructura, sugerencia?: Sugerencia) {
  return api<DetalleEducativo>(`/api/admin/catalogo/estructuras/${actual.estructuraId}/educacion`, {
    method: 'PUT', redirigirEn500: false,
    body: JSON.stringify({ descripcion: contenido.descripcion, funcion: contenido.funcion,
      datosClave: contenido.datosClave.map(linea => linea.trim()).filter(Boolean), enfermedadesIds: contenido.enfermedadesIds,
      version: actual.version, sugerenciaId: sugerencia?.id }),
  })
}

export function esperarConsulta(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const cancelar = () => { window.clearTimeout(temporizador); reject(new DOMException('Consulta cancelada', 'AbortError')) }
    const temporizador = window.setTimeout(() => { signal.removeEventListener('abort', cancelar); resolve() }, ms)
    if (signal.aborted) cancelar()
    else signal.addEventListener('abort', cancelar, { once: true })
  })
}

export async function consultarSugerencia(estructuraId: string, signal: AbortSignal, colectiva = false): Promise<Sugerencia> {
  for (let intento = 0; ; intento++) {
    signal.throwIfAborted()
    try {
      return await api<Sugerencia>(`/api/admin/catalogo/estructuras/${estructuraId}/autocompletar`, { method: 'POST', signal, redirigirEn500: false })
    } catch (error) {
      if (!colectiva || !(error instanceof ApiError) || error.status !== 429 || intento >= 2) throw error
      await esperarConsulta(10_000, signal)
    }
  }
}

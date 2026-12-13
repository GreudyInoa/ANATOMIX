import { afterEach, expect, it, vi } from 'vitest'
import { aplicarSugerencia, consultarSugerencia, resolverEnfermedades } from './autocompletadoEstructuras'
import { borrarCsrf } from '../../lib/api'

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); borrarCsrf() })

it('reutiliza las enfermedades persistidas de Córnea e Iris ante IDs externos equivalentes', () => {
  const queratitis = '6aca3239-9091-40cb-862e-9ca0cb6baee1'
  const policoria = '007e9d58-8154-4b35-ab06-bb1bfb2cf82c'
  const catalogo = {
    [queratitis]: { id: queratitis, nombre: 'Queratitis', resumen: '', wikipediaId: '202567' },
    [policoria]: { id: policoria, nombre: 'Policoria', resumen: '', wikipediaId: '800890' },
  }
  const temas = [
    { id: 'wikipedia:202567', nombre: 'Queratitis', resumen: '', urlFuente: null, medlineplusId: null, externo: true },
    { id: 'wikipedia:800890', nombre: 'Policoría', resumen: '', urlFuente: null, medlineplusId: null, externo: true },
  ]
  expect(resolverEnfermedades([queratitis], temas, catalogo)).toEqual([queratitis, policoria])
  expect(resolverEnfermedades([queratitis, policoria], temas, catalogo)).toEqual([queratitis, policoria])
})

it('deduplica IDs de MedlinePlus y sinónimos verificados sin fusionar entidades distintas', () => {
  const tema = (id: string, medlineplusId: string) => ({ id, nombre: 'Iritis', resumen: '', urlFuente: null, medlineplusId, sinonimos: ['Inflamación del iris'], externo: true })
  expect(resolverEnfermedades(['iritis'], [tema('medlineplus:uno', '100'), tema('medlineplus:dos', '100')], {
    iritis: { id: 'iritis', nombre: 'Iritis', resumen: '' },
  })).toEqual(['iritis'])
  expect(resolverEnfermedades([], [tema('medlineplus:uno', '100'), tema('medlineplus:otro', '200')])).toEqual(['medlineplus:uno', 'medlineplus:otro'])
})

it('conserva textos más informativos y datos existentes en las cuatro estructuras prioritarias', () => {
  for (const nombre of ['Córnea', 'Esclerótica', 'Retina', 'Cristalino']) {
    const actual = { nombre, descripcion: `${nombre} es una estructura anatómica del órgano que presenta características específicas para su estudio en primero medio.`,
      funcion: `${nombre} participa en una función concreta del órgano y su relación con otras estructuras permite comprender el proceso completo.`,
      datosClave: [`${nombre} posee una característica anatómica relevante que se conserva en el contenido educativo original.`], enfermedadesIds: ['historica'] } as Parameters<typeof aplicarSugerencia>[0]
    const resultado = aplicarSugerencia(actual, { id: 's', descripcion: `${nombre} es una parte.`, funcion: 'Tiene una función.',
      datosClave: ['Fragmento', `${nombre} presenta una segunda característica anatómica independiente y comprobable.`],
      enfermedades: [{ id: 'verificada', nombre: 'Enfermedad verificada', resumen: '', urlFuente: null, medlineplusId: null, externo: false }], fuentes: [], avisos: [] })
    expect(resultado.descripcion).toBe(actual.descripcion)
    expect(resultado.funcion).toBe(actual.funcion)
    expect(resultado.datosClave).toHaveLength(2)
    expect(resultado.enfermedadesIds).toEqual(['historica', 'verificada'])
  }
})

it('conserva la función de la córnea ante una frase genérica de longitud similar', () => {
  const actual = { nombre: 'Córnea', capa: 'anterior', informacionAmpliada: '', relacionAnatomica: '', descripcion: 'La córnea es la capa transparente del ojo.',
    funcion: 'La córnea protege el ojo y refracta la luz hacia la pupila y el cristalino para enfocar la imagen.',
    datosClave: [], enfermedadesIds: [] } as Parameters<typeof aplicarSugerencia>[0]
  const resultado = aplicarSugerencia(actual, { id: 's', descripcion: null,
    funcion: 'Su función es muy importante para el órgano y participa de forma relevante en varios procesos visuales.',
    datosClave: [], enfermedades: [], fuentes: [], avisos: [] })
  expect(resultado.funcion).toBe(actual.funcion)
  const propuestaConSujeto = aplicarSugerencia(actual, { id: 's2', descripcion: null,
    funcion: 'La córnea permite la visión y protege el ojo durante diferentes procesos visuales del organismo.',
    datosClave: [], enfermedades: [], fuentes: [], avisos: [] })
  expect(propuestaConSujeto.funcion).toBe(actual.funcion)
})

it('evita datos nuevos que repiten la descripción, la función u otro dato por significado', () => {
  const actual = { nombre: 'Córnea', capa: 'anterior', informacionAmpliada: '', relacionAnatomica: '',
    descripcion: 'La córnea es una capa transparente que cubre la parte anterior del ojo.',
    funcion: 'La córnea refracta la luz y contribuye al enfoque de la imagen.',
    datosClave: ['La córnea posee muchas terminaciones nerviosas y es muy sensible al contacto.'], enfermedadesIds: [] } as Parameters<typeof aplicarSugerencia>[0]
  const resultado = aplicarSugerencia(actual, { id: 's', descripcion: null, funcion: null,
    datosClave: [
      'La refracción de la luz en la córnea contribuye al enfoque de la imagen.',
      'La córnea contiene terminaciones nerviosas y es sensible al contacto.',
      'Además, presenta otras características importantes para la visión.',
      'La curvatura de la córnea influye en cómo se desvía la luz al entrar al ojo.',
    ], enfermedades: [], fuentes: [], avisos: [] })
  expect(resultado.datosClave).toEqual([
    actual.datosClave[0],
    'La curvatura de la córnea influye en cómo se desvía la luz al entrar al ojo.',
  ])
})

it('respeta el enfriamiento del servidor antes de reintentar una estructura del lote', async () => {
  vi.useFakeTimers()
  let consultas = 0
  vi.stubGlobal('fetch', vi.fn(async (ruta: string) => {
    if (ruta === '/api/auth/csrf') return { ok: true, json: async () => ({ headerName: 'X-CSRF-TOKEN', token: 'prueba' }) }
    consultas++
    return consultas === 1 ? { ok: false, status: 429, json: async () => ({ detail: 'Espera unos segundos.' }) }
      : { ok: true, json: async () => ({ id: 'sugerencia' }) }
  }))
  const resultado = consultarSugerencia('estructura', new AbortController().signal, true)
  await vi.advanceTimersByTimeAsync(0)
  expect(consultas).toBe(1)
  await vi.advanceTimersByTimeAsync(9_999)
  expect(consultas).toBe(1)
  await vi.advanceTimersByTimeAsync(1)
  expect(await resultado).toMatchObject({ id: 'sugerencia' })
  expect(consultas).toBe(2)
})

it('cancela también la espera por límites sin enviar otra consulta', async () => {
  vi.useFakeTimers()
  let consultas = 0
  vi.stubGlobal('fetch', vi.fn(async (ruta: string) => {
    if (ruta === '/api/auth/csrf') return { ok: true, json: async () => ({ headerName: 'X-CSRF-TOKEN', token: 'prueba' }) }
    consultas++
    return { ok: false, status: 429, json: async () => ({ detail: 'Espera unos segundos.' }) }
  }))
  const control = new AbortController()
  const resultado = consultarSugerencia('estructura', control.signal, true)
  const cancelada = expect(resultado).rejects.toMatchObject({ name: 'AbortError' })
  await vi.advanceTimersByTimeAsync(0)
  control.abort()
  await cancelada
  await vi.advanceTimersByTimeAsync(30_000)
  expect(consultas).toBe(1)
})

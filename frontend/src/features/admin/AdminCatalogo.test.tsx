import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { AdminCatalogo } from './AdminCatalogo'
import { NotificacionesProvider } from '../../components/Notificaciones'

const modelo = '00000000-0000-0000-0000-000000000101'
const estructura = '00000000-0000-0000-0000-000000000202'
const base = `/admin/catalogo/${modelo}`
const catalogo = { unidades: [{ id: 'u', nombre: 'Ojo humano', slug: 'ojo', estado: 'DISPONIBLE', actividadesPublicadas: 0, videosPublicados: 0,
  modelos: [{ id: modelo, versionActivo: '1', estado: 'EN_REVISION', autor: 'Autor', licencia: 'Licencia', estructuras: [{ id: estructura, meshKey: 'cornea', nombre: 'Córnea', orden: 1 }] }] }] }
const contenido = { nombre: 'Córnea', descripcion: 'Descripción', funcion: 'Función', capa: 'anterior', datosClave: [], informacionAmpliada: '', relacionAnatomica: '', enfermedadesIds: [] }

afterEach(() => { cleanup(); vi.unstubAllGlobals(); sessionStorage.clear() })

it('muestra Modelo 3D compacto y abre el explorador del modelo seleccionado', async () => {
  vi.stubGlobal('fetch', vi.fn(async (ruta: string) => ({ ok: true, json: async () => ruta === '/api/admin/catalogo' ? catalogo : { estructuras: { cornea: contenido }, enfermedades: {} } })))
  const ir = vi.fn()
  render(<AdminCatalogo ruta={base} ir={ir} />)
  const resumen = await screen.findByText('Modelo 3D')
  const apartado = resumen.closest('details')!
  expect(apartado.open).toBe(false)
  fireEvent.click(resumen)
  expect(within(apartado).getByText('Ojo humano')).toBeDefined()
  expect(within(apartado).queryByText('Versión 1')).toBeNull()
  expect(within(apartado).queryByText('Autoría y procedencia')).toBeNull()
  fireEvent.click(within(apartado).getByRole('button', { name: 'Ver modelo 3D' }))
  expect(ir).toHaveBeenCalledWith(`${base}/explorar`)
})

it('autocompleta tras confirmar, conserva campos ausentes y asociaciones, y solo persiste al guardar', async () => {
  const inicial = { ...contenido, datosClave: ['Dato original'], enfermedadesIds: ['a'] }
  const propuesta = { id: 'sugerencia', descripcion: 'Descripción verificada', funcion: null, datosClave: [], enfermedades: [{ id: 'b', nombre: 'Glaucoma', resumen: 'Resumen', urlFuente: 'https://medlineplus.gov/spanish/glaucoma.html' }], fuentes: [], avisos: ['Se conserva la función.'] }
  let resolver: (valor: unknown) => void = () => {}
  const fetchMock = vi.fn(async (ruta: string, opciones?: RequestInit) => {
    if (ruta.endsWith('/autocompletar')) return new Promise(resolve => { resolver = resolve })
    return { ok: true, json: async () => {
      if (ruta === '/api/admin/catalogo') return catalogo
      if (ruta === '/api/auth/csrf') return { headerName: 'X-CSRF-TOKEN', token: 'prueba' }
      if (opciones?.method === 'PUT') return { estructuraId: estructura, meshKey: 'cornea', contenido: { ...inicial, ...JSON.parse(String(opciones.body)) }, version: 1 }
      if (ruta.includes('/estructuras/')) return { estructuraId: estructura, meshKey: 'cornea', contenido: inicial, version: 0 }
      return { estructuras: { cornea: inicial }, enfermedades: { a: { id: 'a', nombre: 'Asociación original' } } }
    } }
  })
  vi.stubGlobal('fetch', fetchMock)
  render(<NotificacionesProvider><AdminCatalogo ruta={`${base}/estructuras/${estructura}`} /></NotificacionesProvider>)
  const boton = await screen.findByRole('button', { name: 'Autocompletar' })
  fireEvent.click(boton)
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancelar' }))
  expect(fetchMock.mock.calls.some(([ruta]) => ruta.endsWith('/autocompletar'))).toBe(false)
  fireEvent.click(boton)
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Autocompletar' }))
  await waitFor(() => expect(fetchMock.mock.calls.filter(([ruta]) => ruta.endsWith('/autocompletar'))).toHaveLength(1))
  expect(screen.getByRole('button', { name: 'Consultando…' }).getAttribute('aria-busy')).toBe('true')
  expect((screen.getByRole('button', { name: 'Guardar cambios' }) as HTMLButtonElement).disabled).toBe(true)
  resolver({ ok: true, json: async () => propuesta })
  expect(await screen.findByRole('button', { name: 'Quitar Glaucoma' })).toBeDefined()
  expect(screen.getByRole('button', { name: 'Quitar Asociación original' })).toBeDefined()
  expect((screen.getByRole('textbox', { name: 'Función' }) as HTMLTextAreaElement).value).toBe('Función')
  expect((screen.getByRole('textbox', { name: 'Dato importante 1' }) as HTMLInputElement).value).toBe('Dato original')
  expect(fetchMock.mock.calls.some(([, opciones]) => opciones?.method === 'PUT')).toBe(false)
  fireEvent.change(screen.getByRole('textbox', { name: 'Descripción' }), { target: { value: 'Descripción revisada' } })
  fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
  await waitFor(() => expect(fetchMock.mock.calls.some(([, opciones]) => opciones?.method === 'PUT')).toBe(true))
  expect(JSON.parse(String(fetchMock.mock.calls.find(([, opciones]) => opciones?.method === 'PUT')?.[1]?.body)))
    .toMatchObject({ descripcion: 'Descripción revisada', funcion: 'Función', enfermedadesIds: ['a', 'b'], sugerenciaId: 'sugerencia' })
})

it('conserva las entradas y permite edición manual cuando falla la fuente', async () => {
  vi.stubGlobal('fetch', vi.fn(async (ruta: string) => ({ ok: !ruta.endsWith('/autocompletar'), status: ruta.endsWith('/autocompletar') ? 503 : 200, json: async () => {
    if (ruta === '/api/admin/catalogo') return catalogo
    if (ruta === '/api/auth/csrf') return { headerName: 'X-CSRF-TOKEN', token: 'prueba' }
    if (ruta.endsWith('/autocompletar')) return { detail: 'Fuente temporalmente no disponible.' }
    if (ruta.includes('/estructuras/')) return { estructuraId: estructura, meshKey: 'cornea', contenido, version: 0 }
    return { estructuras: { cornea: contenido }, enfermedades: {} }
  } })))
  render(<NotificacionesProvider><AdminCatalogo ruta={`${base}/estructuras/${estructura}`} /></NotificacionesProvider>)
  fireEvent.click(await screen.findByRole('button', { name: 'Autocompletar' }))
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Autocompletar' }))
  expect(await screen.findByText('Fuente temporalmente no disponible.')).toBeDefined()
  expect((screen.getByRole('textbox', { name: 'Descripción' }) as HTMLTextAreaElement).value).toBe('Descripción')
  fireEvent.change(screen.getByRole('textbox', { name: 'Descripción' }), { target: { value: 'Edición manual conservada' } })
  expect((screen.getByRole('button', { name: 'Guardar cambios' }) as HTMLButtonElement).disabled).toBe(false)
})

it('abre una estructura en otra ruta y cierra los acordeones al volver', async () => {
  vi.stubGlobal('fetch', vi.fn(async (ruta: string) => ({ ok: true, json: async () => ruta === '/api/admin/catalogo' ? catalogo : ruta.includes('/estructuras/') ? { estructuraId: estructura, meshKey: 'cornea', contenido, version: 0 } : { estructuras: { cornea: contenido }, enfermedades: {} } })))
  const ir = vi.fn()
  const vista = render(<AdminCatalogo ruta={base} ir={ir} />)
  fireEvent.click(await screen.findByText('Estructuras anatómicas'))
  fireEvent.click(await screen.findByRole('button', { name: /Córnea/ }))
  expect(ir).toHaveBeenCalledWith(`${base}/estructuras/${estructura}`)
  vista.rerender(<AdminCatalogo ruta={`${base}/estructuras/${estructura}`} ir={ir} />)
  expect(await screen.findByRole('heading', { name: 'Córnea' })).toBeDefined()
  expect(screen.queryByRole('textbox', { name: 'Nombre' })).toBeNull()
  vista.rerender(<AdminCatalogo ruta={base} ir={ir} />)
  await waitFor(() => expect(screen.getByText('Estructuras anatómicas').closest('details')?.open).toBe(false))
})

it('edita datos y enfermedades, guarda la versión y deshabilita el guardado sin cambios', async () => {
  const enfermedadA = { id: 'a', nombre: 'Conjuntivitis' }
  const enfermedadB = { id: 'b', nombre: 'Uveítis' }
  const inicial = { ...contenido, datosClave: ['Dato original'], enfermedadesIds: ['a'] }
  const fetchMock = vi.fn(async (ruta: string, opciones?: RequestInit) => ({ ok: true, json: async () => {
    if (ruta === '/api/admin/catalogo') return catalogo
    if (opciones?.method === 'PUT') {
      const body = JSON.parse(String(opciones.body))
      return { estructuraId: estructura, meshKey: 'cornea', version: 4, contenido: { ...inicial, ...body } }
    }
    if (ruta.includes('/enfermedades/buscar')) return { resultados: [{ id: 'b', nombre: 'Uveítis', resumen: 'Inflamación ocular', urlFuente: null, medlineplusId: null, externo: false }], errorExterno: false }
    if (ruta.includes('/estructuras/')) return { estructuraId: estructura, meshKey: 'cornea', contenido: inicial, version: 3 }
    return { estructuras: { cornea: inicial }, enfermedades: { a: enfermedadA, b: enfermedadB } }
  } }))
  vi.stubGlobal('fetch', fetchMock)
  render(<NotificacionesProvider><AdminCatalogo ruta={`${base}/estructuras/${estructura}`} /></NotificacionesProvider>)
  const guardar = await screen.findByRole('button', { name: 'Guardar cambios' }) as HTMLButtonElement
  expect(guardar.disabled).toBe(true)
  fireEvent.change(screen.getByRole('textbox', { name: 'Dato importante 1' }), { target: { value: 'Dato editado' } })
  fireEvent.click(screen.getByRole('button', { name: 'Agregar dato' }))
  fireEvent.change(screen.getByRole('textbox', { name: 'Dato importante 2' }), { target: { value: 'Dato nuevo' } })
  fireEvent.change(screen.getByPlaceholderText('Buscar enfermedad...'), { target: { value: 'Uve' } })
  fireEvent.click(await screen.findByRole('button', { name: /Uveítis/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Asociar enfermedad' }))
  fireEvent.click(screen.getByRole('button', { name: 'Quitar Conjuntivitis' }))
  expect(guardar.disabled).toBe(false)
  fireEvent.click(guardar)
  await waitFor(() => expect(fetchMock.mock.calls.some(([ruta, opciones]) => ruta.includes('/estructuras/') && opciones?.method === 'PUT')).toBe(true))
  const guardado = fetchMock.mock.calls.find(([, opciones]) => opciones?.method === 'PUT')
  expect(JSON.parse(String(guardado?.[1]?.body))).toMatchObject({ datosClave: ['Dato editado', 'Dato nuevo'], enfermedadesIds: ['b'], version: 3 })
  await waitFor(() => expect(guardar.disabled).toBe(true))
  expect(await screen.findByText('Contenido educativo guardado.')).toBeDefined()
})

it('separa temas relacionados y cierra resultados con Escape, limpieza y clic fuera', async () => {
  vi.stubGlobal('fetch', vi.fn(async (ruta: string) => ({ ok: true, json: async () => {
    if (ruta === '/api/admin/catalogo') return catalogo
    if (ruta.includes('/enfermedades/buscar')) return { resultados: [], relacionados: [{ id: 'm', nombre: 'Salud ocular', resumen: 'Resumen extenso solo en el modal', urlFuente: 'https://medlineplus.gov/spanish/saludocular.html', medlineplusId: '1', externo: true }], errorExterno: false }
    if (ruta.includes('/estructuras/')) return { estructuraId: estructura, meshKey: 'cornea', contenido, version: 0 }
    return { estructuras: { cornea: contenido }, enfermedades: {} }
  } })))
  render(<NotificacionesProvider><AdminCatalogo ruta={`${base}/estructuras/${estructura}`} /></NotificacionesProvider>)
  const input = await screen.findByPlaceholderText('Buscar enfermedad...')
  expect(screen.queryByText('Temas relacionados')).toBeNull()
  fireEvent.change(input, { target: { value: 'queratitis' } })
  expect(await screen.findByText('No hay coincidencias directas.')).toBeDefined()
  expect(screen.getByText('Temas relacionados')).toBeDefined()
  expect(screen.queryByText('Resumen extenso solo en el modal')).toBeNull()
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(screen.queryByText('Temas relacionados')).toBeNull()
  fireEvent.focus(input)
  fireEvent.click(screen.getByRole('button', { name: /Salud ocular/ }))
  expect(screen.queryByText('Temas relacionados')).toBeNull()
  expect(screen.getByText('Resumen extenso solo en el modal')).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
  fireEvent.focus(input)
  fireEvent.pointerDown(document.body)
  expect(screen.queryByText('Temas relacionados')).toBeNull()
  fireEvent.focus(input)
  fireEvent.click(screen.getByRole('button', { name: 'Limpiar búsqueda' }))
  expect((input as HTMLInputElement).value).toBe('')
  expect(screen.queryByText('Temas relacionados')).toBeNull()
})

it('informa cuando el autocompletado individual no introduce cambios', async () => {
  const fetchMock = vi.fn(async (ruta: string) => ({ ok: true, json: async () => {
    if (ruta === '/api/admin/catalogo') return catalogo
    if (ruta.endsWith('/autocompletar')) return { id: 's', descripcion: contenido.descripcion, funcion: contenido.funcion, datosClave: [], enfermedades: [], fuentes: [], avisos: [] }
    if (ruta.includes('/estructuras/')) return { estructuraId: estructura, meshKey: 'cornea', contenido, version: 0 }
    return { estructuras: { cornea: contenido }, enfermedades: {} }
  } }))
  vi.stubGlobal('fetch', fetchMock)
  render(<NotificacionesProvider><AdminCatalogo ruta={`${base}/estructuras/${estructura}`} /></NotificacionesProvider>)
  fireEvent.click(await screen.findByRole('button', { name: 'Autocompletar' }))
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Autocompletar' }))
  expect(await screen.findByText('Las sugerencias no introducen cambios.')).toBeDefined()
  expect((screen.getByRole('button', { name: 'Guardar cambios' }) as HTMLButtonElement).disabled).toBe(true)
})

const retina = '00000000-0000-0000-0000-000000000205'
const iris = '00000000-0000-0000-0000-000000000203'
const inventario = [
  { id: estructura, meshKey: 'cornea', nombre: 'Córnea', orden: 1 },
  { id: retina, meshKey: 'retina', nombre: 'Retina', orden: 2 },
  { id: iris, meshKey: 'iris', nombre: 'Iris', orden: 3 },
]
const catalogoColectivo = { unidades: [{ ...catalogo.unidades[0], modelos: [{ ...catalogo.unidades[0].modelos[0], estructuras: inventario }] }] }
const detalleDe = (id: string) => ({ estructuraId: id, meshKey: inventario.find(item => item.id === id)!.meshKey,
  contenido: { ...contenido, nombre: inventario.find(item => item.id === id)!.nombre, enfermedadesIds: ['original'] }, version: 7 })
const sugerenciaDe = (id: string) => ({ id: `s-${id}`, descripcion: `Sugerencia ${id}`, funcion: null, datosClave: [], enfermedades: [], fuentes: [], avisos: [] })

it('cancela la consulta con confirmación, descarta resultados e ignora una respuesta tardía', async () => {
  let resolver: (valor: unknown) => void = () => {}
  const fetchMock = vi.fn(async (ruta: string, _opciones?: RequestInit) => {
    void _opciones
    const id = inventario.find(item => ruta.includes(item.id))?.id
    if (ruta.endsWith('/autocompletar') && id === retina) return new Promise(resolve => { resolver = resolve })
    return { ok: true, json: async () => ruta === '/api/admin/catalogo' ? catalogoColectivo : ruta.endsWith('/autocompletar') ? sugerenciaDe(id!) : id ? detalleDe(id) : { estructuras: {}, enfermedades: {} } }
  })
  vi.stubGlobal('fetch', fetchMock)
  render(<NotificacionesProvider><AdminCatalogo ruta={base} /></NotificacionesProvider>)
  fireEvent.click(await screen.findByText('Estructuras anatómicas'))
  fireEvent.click(await screen.findByRole('button', { name: 'Autocompletar todas' }))
  await screen.findByText('Retina')
  expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('1')
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar consulta' }))
  const modal = screen.getByRole('dialog', { name: 'Cancelar consulta' })
  expect(screen.queryByRole('button', { name: 'Autocompletar todas' })).toBeNull()
  fireEvent.click(within(modal).getByRole('button', { name: 'Continuar consulta' }))
  expect(screen.getByText('Consultando estructuras…')).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar consulta' }))
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Cancelar consulta' })).getByRole('button', { name: 'Confirmar cancelación' }))
  resolver({ ok: true, json: async () => sugerenciaDe(retina) })
  await waitFor(() => expect(screen.queryByRole('progressbar')).toBeNull())
  expect(screen.queryByRole('table')).toBeNull()
  expect((screen.getByRole('button', { name: 'Autocompletar todas' }) as HTMLButtonElement).disabled).toBe(false)
  expect(fetchMock.mock.calls.some(([ruta]) => ruta.includes(iris))).toBe(false)
  expect(fetchMock.mock.calls.some(([, opciones]) => opciones?.method === 'PUT')).toBe(false)
})

it('mantiene selección y ajustes al revisar en la página y guarda solo lo aprobado', async () => {
  const fetchMock = vi.fn(async (ruta: string, opciones?: RequestInit) => {
    const id = inventario.find(item => ruta.includes(item.id))?.id
    if (opciones?.method === 'PUT' && id === retina) return { ok: false, status: 409, json: async () => ({ detail: 'El contenido cambió.' }) }
    return { ok: true, json: async () => ruta === '/api/admin/catalogo' ? catalogoColectivo : ruta.endsWith('/autocompletar') ? sugerenciaDe(id!) : opciones?.method === 'PUT' ? { ...detalleDe(id!), version: 8 } : id ? detalleDe(id) : { estructuras: {}, enfermedades: {} } }
  })
  vi.stubGlobal('fetch', fetchMock)
  const ir = vi.fn()
  const vista = render(<NotificacionesProvider><AdminCatalogo ruta={base} ir={ir} /></NotificacionesProvider>)
  fireEvent.click(await screen.findByText('Estructuras anatómicas'))
  fireEvent.click(await screen.findByRole('button', { name: 'Autocompletar todas' }))
  await screen.findByRole('table')
  expect((screen.getByRole('checkbox', { name: 'Seleccionar todas las sugerencias' }) as HTMLInputElement).checked).toBe(false)
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar todas las sugerencias' }))
  expect(screen.getAllByRole('checkbox').every(casilla => (casilla as HTMLInputElement).checked)).toBe(true)
  expect(screen.queryByText('Ver diferencias')).toBeNull()
  fireEvent.click(screen.getAllByRole('button', { name: 'Revisar' })[0])
  expect(ir).toHaveBeenCalledWith(`${base}/estructuras/${estructura}`)
  vista.rerender(<NotificacionesProvider><AdminCatalogo ruta={`${base}/estructuras/${estructura}`} ir={ir} /></NotificacionesProvider>)
  fireEvent.change(screen.getByRole('textbox', { name: 'Descripción' }), { target: { value: 'Texto revisado' } })
  fireEvent.click(screen.getByRole('button', { name: 'Aplicar cambios' }))
  expect(fetchMock.mock.calls.some(([, opciones]) => opciones?.method === 'PUT')).toBe(false)
  vista.rerender(<NotificacionesProvider><AdminCatalogo ruta={base} ir={ir} /></NotificacionesProvider>)
  fireEvent.click(await screen.findByText('Estructuras anatómicas'))
  expect((screen.getByRole('checkbox', { name: 'Seleccionar Córnea' }) as HTMLInputElement).checked).toBe(true)
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar Iris' }))
  fireEvent.click(screen.getByRole('button', { name: 'Guardar seleccionadas (2)' }))
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Guardar seleccionadas' })).getByRole('button', { name: 'Confirmar guardado' }))
  await screen.findByText('Guardadas: 1. Quedan estructuras sin guardar.')
  const escrituras = fetchMock.mock.calls.filter(([, opciones]) => opciones?.method === 'PUT')
  expect(escrituras).toHaveLength(2)
  expect(escrituras.some(([ruta]) => ruta.includes(iris))).toBe(false)
  expect(JSON.parse(String(escrituras[0][1]?.body))).toMatchObject({ descripcion: 'Texto revisado', version: 7 })
  expect(screen.getByText('El contenido cambió.')).toBeDefined()
})

it('confirma el descarte de la revisión sin persistir cambios', async () => {
  const fetchMock = vi.fn(async (ruta: string, _opciones?: RequestInit) => {
    void _opciones
    const id = inventario.find(item => ruta.includes(item.id))?.id
    return { ok: true, json: async () => ruta === '/api/admin/catalogo' ? catalogoColectivo : ruta.endsWith('/autocompletar') ? sugerenciaDe(id!) : id ? detalleDe(id) : { estructuras: {}, enfermedades: {} } }
  })
  vi.stubGlobal('fetch', fetchMock)
  render(<NotificacionesProvider><AdminCatalogo ruta={base} /></NotificacionesProvider>)
  fireEvent.click(await screen.findByText('Estructuras anatómicas'))
  fireEvent.click(await screen.findByRole('button', { name: 'Autocompletar todas' }))
  await screen.findByRole('table')
  expect(window.dispatchEvent(new CustomEvent('anatomix:antes-navegar-admin', { cancelable: true, detail: '/admin/usuarios' }))).toBe(false)
  fireEvent.click(within(await screen.findByRole('dialog', { name: 'Salir de la revisión' })).getByRole('button', { name: 'Continuar revisión' }))
  expect(screen.getByRole('table')).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
  const modal = screen.getByRole('dialog', { name: 'Cancelar revisión' })
  fireEvent.click(within(modal).getByRole('button', { name: 'Continuar revisión' }))
  expect(screen.getByRole('table')).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Cancelar revisión' })).getByRole('button', { name: 'Descartar sugerencias' }))
  expect(screen.queryByRole('table')).toBeNull()
  expect(fetchMock.mock.calls.some(([, opciones]) => opciones?.method === 'PUT')).toBe(false)
})

it('pagina cinco estructuras, conserva selección y borrador, y vuelve a la cuadrícula al terminar', async () => {
  const seis = [...inventario, ...[4, 5, 6].map(numero => ({
    id: `00000000-0000-0000-0000-00000000020${numero + 2}`,
    meshKey: `estructura-${numero}`, nombre: `Estructura ${numero}`, orden: numero,
  }))]
  const catalogoSeis = { unidades: [{ ...catalogo.unidades[0], modelos: [{ ...catalogo.unidades[0].modelos[0], estructuras: seis }] }] }
  const fetchMock = vi.fn(async (ruta: string, opciones?: RequestInit) => {
    const item = seis.find(estructura => ruta.includes(estructura.id))
    return { ok: true, json: async () => ruta === '/api/admin/catalogo' ? catalogoSeis
      : ruta.endsWith('/autocompletar') ? sugerenciaDe(item!.id)
        : opciones?.method === 'PUT' ? { estructuraId: item!.id, version: 8 }
          : item ? { estructuraId: item.id, meshKey: item.meshKey, contenido: { ...contenido, nombre: item.nombre, enfermedadesIds: [] }, version: 7 }
            : { estructuras: {}, enfermedades: {} } }
  })
  vi.stubGlobal('fetch', fetchMock)
  const ir = vi.fn()
  const vista = render(<NotificacionesProvider><AdminCatalogo ruta={base} ir={ir} /></NotificacionesProvider>)
  fireEvent.click(await screen.findByText('Estructuras anatómicas'))
  fireEvent.click(await screen.findByRole('button', { name: 'Autocompletar todas' }))
  await screen.findByRole('table')
  expect(screen.getAllByRole('button', { name: 'Revisar' })).toHaveLength(5)
  fireEvent.click(screen.getByRole('button', { name: 'Siguiente →' }))
  expect(screen.getByText('Página 2')).toBeDefined()
  expect(screen.getAllByRole('button', { name: 'Revisar' })).toHaveLength(1)
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar todas las sugerencias' }))
  expect(screen.getByRole('button', { name: 'Guardar seleccionadas (6)' })).toBeDefined()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar Estructura 6' }))
  const general = screen.getByRole('checkbox', { name: 'Seleccionar todas las sugerencias' }) as HTMLInputElement
  expect(general.indeterminate).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Revisar' }))
  vista.rerender(<NotificacionesProvider><AdminCatalogo ruta={`${base}/estructuras/${seis[5].id}`} ir={ir} /></NotificacionesProvider>)
  fireEvent.change(screen.getByRole('textbox', { name: 'Descripción' }), { target: { value: 'Descripción revisada para la estructura seis.' } })
  fireEvent.click(screen.getByRole('button', { name: 'Aplicar cambios' }))
  expect(fetchMock.mock.calls.some(([, opciones]) => opciones?.method === 'PUT')).toBe(false)
  vista.rerender(<NotificacionesProvider><AdminCatalogo ruta={base} ir={ir} /></NotificacionesProvider>)
  expect(await screen.findByText('Página 2')).toBeDefined()
  expect((screen.getByRole('checkbox', { name: 'Seleccionar Estructura 6' }) as HTMLInputElement).checked).toBe(false)
  fireEvent.click(screen.getByRole('button', { name: 'Guardar seleccionadas (5)' }))
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Guardar seleccionadas' })).getByRole('button', { name: 'Continuar revisión' }))
  expect(screen.getByText('Página 2')).toBeDefined()
  expect(fetchMock.mock.calls.some(([, opciones]) => opciones?.method === 'PUT')).toBe(false)
  fireEvent.click(screen.getByRole('button', { name: 'Guardar seleccionadas (5)' }))
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Guardar seleccionadas' })).getByRole('button', { name: 'Confirmar guardado' }))
  await waitFor(() => expect(screen.queryByRole('table')).toBeNull())
  expect(await screen.findByRole('button', { name: 'Autocompletar todas' })).toBeDefined()
  const escrituras = fetchMock.mock.calls.filter(([, opciones]) => opciones?.method === 'PUT')
  expect(escrituras).toHaveLength(5)
  expect(escrituras.some(([ruta]) => ruta.includes(seis[5].id))).toBe(false)
})


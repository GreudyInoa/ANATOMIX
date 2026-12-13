import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { borrarCsrf, type AdminVideo } from '../../lib/api'
import { AdminVideos } from './AdminVideos'
import { modulosAnatomicos } from '../catalogo/modulosAnatomicos'

const unidadId = '00000000-0000-0000-0000-000000000001'
const modeloId = '00000000-0000-0000-0000-000000000101'
const catalogo = { unidades: [{ id: unidadId, nombre: 'Ojo humano', slug: 'ojo-humano', estado: 'DISPONIBLE', modelos: [{ id: modeloId, versionActivo: '1.0', estado: 'EN_REVISION', estructuras: [] }] }] }

function respuesta(datos: unknown, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => datos }
}

function video(origenLocal: boolean): AdminVideo {
  return { id: '11111111-1111-4111-8111-111111111111', titulo: 'Video de prueba', descripcion: 'Contenido educativo.',
    estado: 'BORRADOR', unidadId, unidadNombre: 'Ojo humano', unidadSlug: 'ojo-humano',
    modeloId, modeloVersion: '1.0', estructuraId: null, estructuraNombre: null,
    urlExterna: origenLocal ? null : 'https://youtu.be/dQw4w9WgXcQ',
    youtubeVideoId: origenLocal ? null : 'dQw4w9WgXcQ', archivoLocal: origenLocal,
    tamanoBytes: origenLocal ? 1024 : null, fuente: 'Autor de prueba', licencia: null, version: 1,
    creadoEn: '2026-12-01T00:00:00Z', actualizadoEn: '2026-12-01T00:00:00Z' }
}

afterEach(() => { cleanup(); borrarCsrf(); vi.unstubAllGlobals(); vi.restoreAllMocks(); history.replaceState(null, '', '/') })

async function completarDatos(autor = 'Autor de prueba', descripcion = 'Contenido educativo.') {
  fireEvent.change(screen.getByRole('textbox', { name: 'Título' }), { target: { value: 'Video de prueba' } })
  if (descripcion) fireEvent.change(screen.getByRole('textbox', { name: 'Descripción (opcional)' }), { target: { value: descripcion } })
  fireEvent.click(screen.getByRole('combobox', { name: 'Modelo anatómico' }))
  const opcionModelo = await screen.findByRole('option', { name: 'Ojo humano' })
  expect(opcionModelo.querySelector('img')?.getAttribute('src')).toBe(modulosAnatomicos[0].imagen)
  fireEvent.click(opcionModelo)
  expect(screen.getByRole('combobox', { name: 'Modelo anatómico' }).querySelector('img')?.getAttribute('src')).toBe(modulosAnatomicos[0].imagen)
  if (autor) fireEvent.change(screen.getByRole('textbox', { name: 'Fuente o autor (opcional)' }), { target: { value: autor } })
}

it('crea un video de YouTube desde la pantalla con CSRF y plegables cerrados', async () => {
  const ir = vi.fn()
  let envio: { ruta: string; csrf: string | null; body: Record<string, unknown> } | null = null
  vi.stubGlobal('fetch', vi.fn(async (ruta: string, init?: RequestInit) => {
    if (ruta === '/api/admin/catalogo') return respuesta(catalogo)
    if (ruta === '/api/auth/csrf') return respuesta({ headerName: 'X-CSRF-TOKEN', token: 'prueba' })
    if (ruta === '/api/admin/videos' && init?.method === 'POST') {
      envio = { ruta, csrf: new Headers(init.headers).get('X-CSRF-TOKEN'), body: JSON.parse(String(init.body)) }
      return respuesta(video(false), 201)
    }
    throw new Error(`Ruta inesperada: ${ruta}`)
  }))
  render(<AdminVideos ruta="/admin/videos/nuevo" ir={ir} />)
  expect(await screen.findByRole('heading', { name: 'Nuevo video' })).toBeDefined()
  expect(screen.queryByRole('button', { name: /Continuar/ })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: /YouTubeUtilizar un enlace/ }))
  expect(screen.getByText('Se mostrará una vista previa antes de continuar').closest('form')?.classList.contains('adminVideoFormPanel')).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: /Cambiar origen/ }))
  expect(screen.getByRole('heading', { name: '¿Cómo quieres agregar el video?' })).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: /YouTubeUtilizar un enlace/ }))
  fireEvent.change(screen.getByRole('textbox', { name: 'Enlace de YouTube' }), { target: { value: 'https://youtu.be/dQw4w9WgXcQ' } })
  fireEvent.click(screen.getByRole('button', { name: /Cambiar origen/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Salir del editor' }))
  expect(screen.getByRole('dialog', { name: 'Cambios sin guardar' })).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Continuar editando' }))
  expect(ir).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: /YouTubeUtilizar un enlace/ }))
  expect((screen.getByRole('textbox', { name: 'Enlace de YouTube' }) as HTMLInputElement).value).toBe('https://youtu.be/dQw4w9WgXcQ')
  fireEvent.click(screen.getByRole('button', { name: /Continuar/ }))
  expect(screen.queryByRole('button', { name: 'Registrar permisos' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Guardar borrador' }))
  expect(screen.getByText('Ingresa el título del video.')).toBeDefined()
  expect(screen.queryByText('Ingresa la descripción del video.')).toBeNull()
  expect(screen.getByText('Selecciona un modelo anatómico.')).toBeDefined()
  fireEvent.click(screen.getByRole('combobox', { name: 'Modelo anatómico' }))
  expect(screen.queryByRole('option', { name: 'Selecciona un modelo' })).toBeNull()
  fireEvent.click(screen.getByRole('combobox', { name: 'Modelo anatómico' }))
  await completarDatos('', '')
  expect(screen.queryByText('Ingresa el título del video.')).toBeNull()
  expect(screen.queryByText('Selecciona un modelo anatómico.')).toBeNull()
  expect(screen.getByPlaceholderText('Nombre del autor, canal o institución')).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Anterior' }))
  expect(screen.getByRole('textbox', { name: 'Enlace de YouTube' }).getAttribute('value')).toBe('https://youtu.be/dQw4w9WgXcQ')
  fireEvent.click(screen.getByRole('button', { name: /Continuar/ }))
  expect((screen.getByRole('textbox', { name: 'Título' }) as HTMLInputElement).value).toBe('Video de prueba')
  expect(screen.queryByText(/^Fuente:/)).toBeNull()
  expect(screen.queryByText(/^Descripción:/)).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Guardar borrador' }))
  await waitFor(() => expect(envio).not.toBeNull())
  expect(envio).toMatchObject({ ruta: '/api/admin/videos', csrf: 'prueba', body: { unidadId, modeloId, estructuraId: null, descripcion: '', fuente: '', publicar: false } })
  await waitFor(() => expect(ir).toHaveBeenCalledWith('/admin/videos'))
})

it('envía un MP4 local mediante multipart con progreso y CSRF', async () => {
  const ir = vi.fn()
  let rutaEnviada = ''
  let csrfEnviado = ''
  let intentos = 0
  const registro: { partes?: FormData } = {}
  class SolicitudFalsa {
    status = 201
    responseText = JSON.stringify(video(true))
    upload: { onprogress: ((evento: ProgressEvent) => void) | null } = { onprogress: null }
    onload: (() => void) | null = null
    onerror: (() => void) | null = null
    open(_metodo: string, ruta: string) { rutaEnviada = ruta }
    setRequestHeader(nombre: string, valor: string) { if (nombre === 'X-CSRF-TOKEN') csrfEnviado = valor }
    set withCredentials(_valor: boolean) { /* sesión simulada */ }
    send(datos: FormData) {
      intentos += 1
      registro.partes = datos
      this.upload.onprogress?.({ lengthComputable: true, loaded: 1, total: 1 } as ProgressEvent)
      if (intentos === 1) { this.onerror?.(); return }
      this.onload?.()
    }
  }
  vi.stubGlobal('XMLHttpRequest', SolicitudFalsa)
  vi.stubGlobal('fetch', vi.fn(async (ruta: string) => {
    if (ruta === '/api/admin/catalogo') return respuesta(catalogo)
    if (ruta === '/api/auth/csrf') return respuesta({ headerName: 'X-CSRF-TOKEN', token: 'prueba' })
    throw new Error(`Ruta inesperada: ${ruta}`)
  }))
  const crearUrl = vi.fn(() => 'blob:video-prueba')
  vi.stubGlobal('URL', { ...URL, createObjectURL: crearUrl, revokeObjectURL: vi.fn() })
  render(<AdminVideos ruta="/admin/videos/nuevo" ir={ir} />)
  await screen.findByRole('heading', { name: 'Nuevo video' })
  fireEvent.click(screen.getByRole('button', { name: /Archivo localSubir un video MP4/ }))
  const mp4 = new File([new Uint8Array([0, 0, 0, 0])], 'video.mp4', { type: 'video/mp4' })
  fireEvent.drop(screen.getByText('Arrastra tu video aquí').closest('.adminVideoArchivoZona')!, { dataTransfer: { files: [mp4] } })
  expect(screen.getByText('Se mostrará una vista previa antes de continuar').closest('form')?.classList.contains('adminVideoFormPanel')).toBe(true)
  expect(crearUrl).toHaveBeenCalled()
  expect(screen.queryByText('Arrastra tu video aquí')).toBeNull()
  expect(document.querySelector('video')?.getAttribute('src')).toBe('blob:video-prueba')
  fireEvent.click(screen.getByRole('button', { name: /Continuar/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Anterior' }))
  expect(screen.getByText(/video.mp4/)).toBeDefined()
  expect(document.querySelector('video')?.getAttribute('src')).toBe('blob:video-prueba')
  expect(crearUrl).toHaveBeenCalledTimes(1)
  fireEvent.click(screen.getByRole('button', { name: /Continuar/ }))
  await completarDatos('', '')
  fireEvent.click(screen.getByRole('button', { name: 'Publicar video' }))
  expect(screen.getByRole('dialog', { name: 'Publicar video' })).toBeDefined()
  fireEvent.click(screen.getByRole('dialog', { name: 'Publicar video' }).querySelector('button.adminRecursoBtn.principal')!)
  await screen.findByText('No se pudo conectar con el servidor.')
  expect(screen.getByRole('textbox', { name: 'Título' })).toHaveProperty('value', 'Video de prueba')
  expect(screen.getByRole('combobox', { name: 'Modelo anatómico' }).textContent).toContain('Ojo humano')
  fireEvent.click(screen.getByRole('button', { name: 'Publicar video' }))
  fireEvent.click(screen.getByRole('dialog', { name: 'Publicar video' }).querySelector('button.adminRecursoBtn.principal')!)
  await waitFor(() => expect(ir).toHaveBeenCalledWith('/admin/videos'))
  expect(intentos).toBe(2)
  expect(rutaEnviada).toBe('/api/admin/videos/local')
  expect(csrfEnviado).toBe('prueba')
  expect(registro.partes?.get('archivo')).toBe(mp4)
  expect(JSON.parse(await (registro.partes?.get('datos') as Blob).text())).toMatchObject({ unidadId, modeloId, estructuraId: null, descripcion: '', fuente: '', publicar: true })
  expect(JSON.parse(await (registro.partes?.get('datos') as Blob).text())).not.toHaveProperty('urlExterna')
})

it('edita metadatos locales sin reemplazar ni descargar el archivo', async () => {
  const existente = { ...video(true), licencia: 'CC BY 4.0' }
  const ir = vi.fn()
  const solicitudes: string[] = []
  vi.stubGlobal('fetch', vi.fn(async (ruta: string, init?: RequestInit) => {
    solicitudes.push(ruta)
    if (ruta === '/api/admin/catalogo') return respuesta(catalogo)
    if (ruta === `/api/admin/videos/${existente.id}`) return respuesta(existente)
    if (ruta === '/api/auth/csrf') return respuesta({ headerName: 'X-CSRF-TOKEN', token: 'prueba' })
    if (ruta === `/api/admin/videos/${existente.id}/local` && init?.method === 'PUT') {
      expect(JSON.parse(String(init.body))).toMatchObject({ titulo: 'Título actualizado', licencia: 'CC BY 4.0', version: 1 })
      return respuesta({ ...existente, titulo: 'Título actualizado', version: 2 })
    }
    throw new Error(`Ruta inesperada: ${ruta}`)
  }))
  render(<AdminVideos ruta={`/admin/videos/${existente.id}/editar`} ir={ir} />)
  expect(await screen.findByRole('heading', { name: 'Editar video' })).toBeDefined()
  expect(screen.getByText('Archivo local')).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: /Continuar/ }))
  expect(screen.queryByRole('button', { name: 'Editar permisos' })).toBeNull()
  fireEvent.change(screen.getByRole('textbox', { name: 'Título' }), { target: { value: 'Título actualizado' } })
  fireEvent.click(screen.getByRole('button', { name: 'Guardar borrador' }))
  await waitFor(() => expect(ir).toHaveBeenCalledWith('/admin/videos'))
  expect(solicitudes).not.toContain(`/api/admin/videos/${existente.id}/archivo`)
})

it('persiste solo el origen elegido y libera la URL local al salir', async () => {
  const ir = vi.fn()
  const revocar = vi.fn()
  let datosGuardados: Record<string, unknown> | null = null
  const URLReal = URL
  vi.stubGlobal('URL', class extends URLReal {
    static createObjectURL = vi.fn(() => 'blob:temporal')
    static revokeObjectURL = revocar
  })
  vi.stubGlobal('fetch', vi.fn(async (ruta: string, init?: RequestInit) => {
    if (ruta === '/api/admin/catalogo') return respuesta(catalogo)
    if (ruta === '/api/auth/csrf') return respuesta({ headerName: 'X-CSRF-TOKEN', token: 'prueba' })
    if (ruta === '/api/admin/videos' && init?.method === 'POST') {
      datosGuardados = JSON.parse(String(init.body))
      return respuesta(video(false), 201)
    }
    throw new Error(`Ruta inesperada: ${ruta}`)
  }))
  const vista = render(<AdminVideos ruta="/admin/videos/nuevo" ir={ir} />)
  await screen.findByRole('heading', { name: 'Nuevo video' })
  fireEvent.click(screen.getByRole('button', { name: /Archivo localSubir un video MP4/ }))
  const archivo = new File([new Uint8Array([0, 0, 0, 0])], 'temporal.mp4', { type: 'video/mp4' })
  fireEvent.drop(screen.getByText('Arrastra tu video aquí').closest('.adminVideoArchivoZona')!, { dataTransfer: { files: [archivo] } })
  fireEvent.click(screen.getByRole('button', { name: /Cambiar origen/ }))
  fireEvent.click(screen.getByRole('button', { name: /YouTubeUtilizar un enlace/ }))
  fireEvent.change(screen.getByRole('textbox', { name: 'Enlace de YouTube' }), { target: { value: 'https://youtu.be/dQw4w9WgXcQ' } })
  fireEvent.click(screen.getByRole('button', { name: /Continuar/ }))
  await completarDatos()
  fireEvent.click(screen.getByRole('button', { name: 'Guardar borrador' }))
  await waitFor(() => expect(ir).toHaveBeenCalledWith('/admin/videos'))
  expect(datosGuardados).toMatchObject({ urlExterna: 'https://youtu.be/dQw4w9WgXcQ', modeloId })
  expect(datosGuardados).not.toHaveProperty('archivo')
  vista.unmount()
  expect(revocar).toHaveBeenCalledWith('blob:temporal')
})

it('mantiene un solo menú de videos y confirma la publicación antes de notificar', async () => {
  const borrador = video(true)
  const publicado = { ...video(false), id: '22222222-2222-4222-8222-222222222222', titulo: 'Publicado', estado: 'PUBLICADA' as const }
  vi.stubGlobal('fetch', vi.fn(async (ruta: string) => {
    if (ruta.startsWith('/api/admin/videos?')) return respuesta({ items: [borrador, publicado], page: 0, size: 5, totalPages: 1, totalElements: 2 })
    throw new Error(`Ruta inesperada: ${ruta}`)
  }))
  render(<AdminVideos />)
  const primero = await screen.findByRole('button', { name: `Más acciones para ${borrador.titulo}` })
  fireEvent.click(primero)
  expect(screen.getByRole('menuitem', { name: /Publicar/ })).toBeDefined()
  expect(screen.queryByRole('menuitem', { name: /Archivar/ })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Más acciones para Publicado' }))
  expect(primero.getAttribute('aria-expanded')).toBe('false')
  expect(screen.getByRole('menuitem', { name: /Volver a borrador/ })).toBeDefined()
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(screen.queryByRole('menu')).toBeNull()
})

it('bloquea la edición de un video publicado incluso al abrir la ruta directa', async () => {
  const publicado = { ...video(false), estado: 'PUBLICADA' as const }
  const ir = vi.fn()
  vi.stubGlobal('fetch', vi.fn(async (ruta: string) => {
    if (ruta === '/api/admin/catalogo') return respuesta(catalogo)
    if (ruta === `/api/admin/videos/${publicado.id}`) return respuesta(publicado)
    if (ruta.startsWith('/api/admin/videos?')) return respuesta({ items: [publicado], page: 0, size: 5, totalElements: 1, totalPages: 1 })
    throw new Error(`Ruta inesperada: ${ruta}`)
  }))
  const vista = render(<AdminVideos ir={ir} />)
  expect(await screen.findByRole('button', { name: /vuelve a borrador para editar/i })).toBeDefined()
  expect(screen.queryByRole('button', { name: `Editar ${publicado.titulo}` })).toBeNull()
  vista.unmount()
  render(<AdminVideos ruta={`/admin/videos/${publicado.id}/editar`} ir={ir} />)
  expect(await screen.findByRole('heading', { name: 'Video protegido' })).toBeDefined()
  expect(screen.queryByRole('button', { name: 'Guardar borrador' })).toBeNull()
})

it.each([false, true])('Continuar en edición %s mantiene Información sin escribir ni publicar', async origenLocal => {
  const existente = video(origenLocal)
  const ir = vi.fn()
  const mutaciones: string[] = []
  vi.stubGlobal('fetch', vi.fn(async (ruta: string, init?: RequestInit) => {
    if (init?.method && init.method !== 'GET') mutaciones.push(`${init.method} ${ruta}`)
    if (ruta === '/api/admin/catalogo') return respuesta(catalogo)
    if (ruta === `/api/admin/videos/${existente.id}`) return respuesta(existente)
    throw new Error(`Ruta inesperada: ${ruta}`)
  }))
  render(<AdminVideos ruta={`/admin/videos/${existente.id}/editar`} ir={ir} />)
  expect(await screen.findByRole('heading', { name: 'Editar video' })).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: /Continuar/ }))
  expect(screen.getByRole('heading', { name: 'Información del video' })).toBeDefined()
  await new Promise(resolve => setTimeout(resolve, 0))
  expect(screen.getByRole('textbox', { name: 'Título' })).toHaveProperty('value', existente.titulo)
  expect(mutaciones).toEqual([])
  expect(ir).not.toHaveBeenCalled()
  fireEvent.submit(screen.getByRole('textbox', { name: 'Título' }).closest('form')!)
  expect(mutaciones).toEqual([])
  expect(screen.getByRole('heading', { name: 'Información del video' })).toBeDefined()
})

it.each([false, true])('publicado a borrador, edición y publicación explícita para origen local=%s', async origenLocal => {
  let actual = { ...video(origenLocal), estado: 'PUBLICADA' as 'PUBLICADA' | 'BORRADOR' }
  const acciones: string[] = []
  const ir = vi.fn()
  history.replaceState(null, '', `/admin/videos?modeloId=${modeloId}&estado=PUBLICADA`)
  vi.stubGlobal('fetch', vi.fn(async (ruta: string, init?: RequestInit) => {
    if (ruta === '/api/admin/catalogo') return respuesta(catalogo)
    if (ruta === '/api/auth/csrf') return respuesta({ headerName: 'X-CSRF-TOKEN', token: 'prueba' })
    if (ruta.startsWith('/api/admin/videos?')) return respuesta({ items: [actual], page: 0, size: 5, totalElements: 1, totalPages: 1 })
    if (ruta === `/api/admin/videos/${actual.id}` && !init?.method) return respuesta(actual)
    if (ruta === `/api/admin/videos/${actual.id}/estado` && init?.method === 'PATCH') {
      const accion = JSON.parse(String(init.body)).accion as 'BORRADOR' | 'PUBLICAR'
      acciones.push(accion)
      actual = { ...actual, estado: accion === 'BORRADOR' ? 'BORRADOR' : 'PUBLICADA', version: actual.version + 1 }
      return respuesta(actual)
    }
    if (ruta === `/api/admin/videos/${actual.id}${origenLocal ? '/local' : ''}` && init?.method === 'PUT') {
      expect(JSON.parse(String(init.body)).version).toBe(actual.version)
      acciones.push('GUARDAR')
      actual = { ...actual, titulo: 'Título editado', version: actual.version + 1 }
      return respuesta(actual)
    }
    throw new Error(`Ruta inesperada: ${ruta}`)
  }))
  const vista = render(<AdminVideos ir={ir} />)
  fireEvent.click(await screen.findByRole('button', { name: `Más acciones para ${actual.titulo}` }))
  fireEvent.click(screen.getByRole('menuitem', { name: 'Volver a borrador' }))
  fireEvent.click(screen.getByRole('dialog', { name: 'Volver a borrador' }).querySelector('.adminRecursoBtn.principal')!)
  await waitFor(() => expect(actual.estado).toBe('BORRADOR'))
  await waitFor(() => expect(location.search).toContain('estado=BORRADOR'))
  fireEvent.click(await screen.findByRole('button', { name: `Editar ${actual.titulo}` }))
  expect(ir).toHaveBeenLastCalledWith(`/admin/videos/${actual.id}/editar?modeloId=${modeloId}&estado=BORRADOR`)
  history.replaceState(null, '', `/admin/videos/${actual.id}/editar?modeloId=${modeloId}&estado=BORRADOR`)
  vista.rerender(<AdminVideos ruta={`/admin/videos/${actual.id}/editar`} ir={ir} />)
  expect(await screen.findByRole('heading', { name: 'Editar video' })).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Continuar →' }))
  expect(acciones).toEqual(['BORRADOR'])
  fireEvent.change(screen.getByRole('textbox', { name: 'Título' }), { target: { value: 'Título editado' } })
  fireEvent.click(screen.getByRole('button', { name: 'Guardar borrador' }))
  await waitFor(() => expect(acciones).toEqual(['BORRADOR', 'GUARDAR']))
  expect(actual.estado).toBe('BORRADOR')
  expect(ir).toHaveBeenLastCalledWith(`/admin/videos?modeloId=${modeloId}&estado=BORRADOR`)
  history.replaceState(null, '', `/admin/videos?modeloId=${modeloId}&estado=BORRADOR`)
  vista.rerender(<AdminVideos ir={ir} />)
  fireEvent.click(await screen.findByRole('button', { name: `Más acciones para ${actual.titulo}` }))
  fireEvent.click(screen.getByRole('menuitem', { name: 'Publicar' }))
  expect(acciones).toEqual(['BORRADOR', 'GUARDAR'])
  fireEvent.click(screen.getByRole('dialog', { name: 'Publicar video' }).querySelector('.adminRecursoBtn.principal')!)
  await waitFor(() => expect(acciones).toEqual(['BORRADOR', 'GUARDAR', 'PUBLICAR']))
  expect(actual.estado).toBe('PUBLICADA')
})

it.each([false, true])('no escribe un borrador sin cambios, origen local=%s', async origenLocal => {
  const existente = { ...video(origenLocal), version: 7 }
  const escrituras: string[] = []
  vi.stubGlobal('fetch', vi.fn(async (ruta: string, init?: RequestInit) => {
    if (init?.method && init.method !== 'GET') escrituras.push(ruta)
    if (ruta === '/api/admin/catalogo') return respuesta(catalogo)
    if (ruta === `/api/admin/videos/${existente.id}`) {
      expect(init?.cache).toBe('no-store')
      return respuesta(existente)
    }
    throw new Error(`Ruta inesperada: ${ruta}`)
  }))
  render(<AdminVideos ruta={`/admin/videos/${existente.id}/editar`} />)
  expect(await screen.findByRole('heading', { name: 'Editar video' })).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Continuar →' }))
  fireEvent.click(screen.getByRole('button', { name: 'Guardar borrador' }))
  expect(escrituras).toEqual([])
  expect(screen.getByRole('heading', { name: 'Información del video' })).toBeDefined()
})

it.each([false, true])('usa la versión devuelta por el guardado al publicar, origen local=%s', async origenLocal => {
  const existente = { ...video(origenLocal), version: 7 }
  const salidasPermitidas: string[] = []
  const ir = vi.fn((destino: string) => {
    if (window.dispatchEvent(new CustomEvent('anatomix:antes-navegar-admin', { cancelable: true, detail: destino }))) salidasPermitidas.push(destino)
  })
  const escrituras: string[] = []
  vi.stubGlobal('fetch', vi.fn(async (ruta: string, init?: RequestInit) => {
    if (ruta === '/api/admin/catalogo') return respuesta(catalogo)
    if (ruta === `/api/admin/videos/${existente.id}` && !init?.method) return respuesta(existente)
    if (ruta === '/api/auth/csrf') return respuesta({ headerName: 'X-CSRF-TOKEN', token: 'prueba' })
    if (ruta === `/api/admin/videos/${existente.id}${origenLocal ? '/local' : ''}` && init?.method === 'PUT') {
      expect(JSON.parse(String(init.body)).version).toBe(7)
      escrituras.push('PUT')
      return respuesta({ ...existente, titulo: 'Título nuevo', version: 8 })
    }
    if (ruta === `/api/admin/videos/${existente.id}/estado` && init?.method === 'PATCH') {
      expect(JSON.parse(String(init.body))).toMatchObject({ accion: 'PUBLICAR', version: 8 })
      escrituras.push('PATCH')
      return respuesta({ ...existente, titulo: 'Título nuevo', estado: 'PUBLICADA', version: 9 })
    }
    throw new Error(`Ruta inesperada: ${ruta}`)
  }))
  render(<AdminVideos ruta={`/admin/videos/${existente.id}/editar`} ir={ir} />)
  expect(await screen.findByRole('heading', { name: 'Editar video' })).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Continuar →' }))
  fireEvent.change(screen.getByRole('textbox', { name: 'Título' }), { target: { value: 'Título nuevo' } })
  fireEvent.click(screen.getByRole('button', { name: 'Guardar borrador' }))
  await waitFor(() => expect(escrituras).toEqual(['PUT']))
  expect(salidasPermitidas).toEqual(['/admin/videos'])
  expect(screen.queryByRole('dialog', { name: 'Cambios sin guardar' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Publicar video' }))
  expect(escrituras).toEqual(['PUT'])
  fireEvent.click(screen.getByRole('dialog', { name: 'Publicar video' }).querySelector('.adminRecursoBtn.principal')!)
  await waitFor(() => expect(escrituras).toEqual(['PUT', 'PATCH']))
  expect(salidasPermitidas).toEqual(['/admin/videos', '/admin/videos'])
  expect(screen.queryByRole('dialog', { name: 'Cambios sin guardar' })).toBeNull()
})

it('conserva los cambios ante un conflicto real de versiones', async () => {
  const existente = { ...video(false), version: 9 }
  const escrituras: string[] = []
  vi.stubGlobal('fetch', vi.fn(async (ruta: string, init?: RequestInit) => {
    if (ruta === '/api/admin/catalogo') return respuesta(catalogo)
    if (ruta === `/api/admin/videos/${existente.id}` && !init?.method) return respuesta(existente)
    if (ruta === '/api/auth/csrf') return respuesta({ headerName: 'X-CSRF-TOKEN', token: 'prueba' })
    if (ruta === `/api/admin/videos/${existente.id}` && init?.method === 'PUT') {
      escrituras.push(ruta)
      return respuesta({ detail: 'El video cambió; actualiza la vista e inténtalo nuevamente.' }, 409)
    }
    throw new Error(`Ruta inesperada: ${ruta}`)
  }))
  render(<AdminVideos ruta={`/admin/videos/${existente.id}/editar`} />)
  expect(await screen.findByRole('heading', { name: 'Editar video' })).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Continuar →' }))
  fireEvent.change(screen.getByRole('textbox', { name: 'Título' }), { target: { value: 'Mi edición pendiente' } })
  fireEvent.click(screen.getByRole('button', { name: 'Guardar borrador' }))
  expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'El video cambió; actualiza la vista e inténtalo nuevamente.')
  expect(screen.getByRole('textbox', { name: 'Título' })).toHaveProperty('value', 'Mi edición pendiente')
  expect(escrituras).toHaveLength(1)
  fireEvent.click(screen.getByRole('button', { name: 'Salir del editor' }))
  expect(screen.getByRole('dialog', { name: 'Cambios sin guardar' })).toBeDefined()
  expect(screen.getByRole('textbox', { name: 'Título' })).toHaveProperty('value', 'Mi edición pendiente')
})

it('Volver del encabezado conserva filtros y confirma solo si hay cambios', async () => {
  const existente = video(false)
  const ir = vi.fn()
  history.replaceState(null, '', `/admin/videos/${existente.id}/editar?modeloId=${modeloId}&estado=BORRADOR&q=iris&page=2`)
  vi.stubGlobal('fetch', vi.fn(async (ruta: string) => {
    if (ruta === '/api/admin/catalogo') return respuesta(catalogo)
    if (ruta === `/api/admin/videos/${existente.id}`) return respuesta(existente)
    throw new Error(`Ruta inesperada: ${ruta}`)
  }))
  const vista = render(<AdminVideos ruta={`/admin/videos/${existente.id}/editar`} ir={ir} />)
  expect(await screen.findByRole('heading', { name: 'Editar video' })).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Salir del editor' }))
  expect(ir).toHaveBeenCalledWith(`/admin/videos?modeloId=${modeloId}&estado=BORRADOR&q=iris&page=2`)
  ir.mockClear()
  vista.unmount()
  render(<AdminVideos ruta={`/admin/videos/${existente.id}/editar`} ir={ir} />)
  expect(await screen.findByRole('heading', { name: 'Editar video' })).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Continuar →' }))
  fireEvent.change(screen.getByRole('textbox', { name: 'Título' }), { target: { value: 'Título pendiente' } })
  fireEvent.click(screen.getByRole('button', { name: 'Salir del editor' }))
  expect(ir).not.toHaveBeenCalled()
  const modalSalida = screen.getByRole('dialog', { name: 'Cambios sin guardar' })
  expect(modalSalida.querySelector('.axModalIconoTitulo svg')).not.toBeNull()
  expect(modalSalida.querySelector('.axModalPie')).not.toBeNull()
  expect(screen.getByRole('button', { name: 'Descartar y salir' }).classList.contains('axModalSalirPeligro')).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Continuar editando' }))
  fireEvent.click(screen.getByRole('button', { name: 'Anterior' }))
  fireEvent.click(screen.getByRole('button', { name: 'Continuar →' }))
  expect(screen.getByRole('textbox', { name: 'Título' })).toHaveProperty('value', 'Título pendiente')
  fireEvent.click(screen.getByRole('button', { name: 'Salir del editor' }))
  fireEvent.click(screen.getByRole('button', { name: 'Descartar y salir' }))
  expect(ir).toHaveBeenCalledWith(`/admin/videos?modeloId=${modeloId}&estado=BORRADOR&q=iris&page=2`)
})



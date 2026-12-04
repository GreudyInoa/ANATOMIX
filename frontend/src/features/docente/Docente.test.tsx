import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { App } from '../../app/App'
import { borrarCsrf } from '../../lib/api'

const sesionEstudiante = { usuarioId: '00000000-0000-0000-0000-000000000028', nombre: 'Persona de prueba', capacidades: ['ESTUDIANTE'] }

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
  sessionStorage.setItem('anatomix-experiencia', 'docente')
})

afterEach(() => {
  cleanup()
  borrarCsrf()
  sessionStorage.clear()
  vi.unstubAllGlobals()
})

it('limita una cuenta sin aprobación al proceso de solicitud docente', async () => {
  const fetch = vi.fn()
    .mockResolvedValueOnce({ ok: true, status: 200, json: async () => sesionEstudiante })
    .mockResolvedValueOnce({ ok: false, status: 404, json: async () => ({ detail: 'Sin solicitud.' }) })
  vi.stubGlobal('fetch', fetch)
  history.replaceState(null, '', '/docente')

  render(<App />)

  expect(await screen.findByRole('heading', { name: 'Solicita acceso docente' }, { timeout: 5000 })).toBeDefined()
  expect(screen.getByRole('button', { name: /Mis cursos.*bloqueado/i }).hasAttribute('disabled')).toBe(false)
  expect(screen.getByRole('button', { name: /Actividades.*bloqueado/i }).hasAttribute('disabled')).toBe(false)
  expect(fetch.mock.calls.some(([ruta]) => String(ruta).startsWith('/api/docente/actividades'))).toBe(false)
  expect(fetch.mock.calls.some(([ruta]) => String(ruta).startsWith('/api/docente/cursos'))).toBe(false)

  fireEvent.click(screen.getByRole('button', { name: 'Solicitar acceso docente' }))
  expect(await screen.findByRole('heading', { name: 'Solicitud de acceso docente' })).toBeDefined()
  expect(location.pathname).toBe('/docente/solicitud')
})

it('muestra una solicitud pendiente con los datos realmente persistidos', async () => {
  const solicitud = {
    id: '00000000-0000-0000-0000-000000000128', solicitanteId: sesionEstudiante.usuarioId,
    institucion: 'Liceo de prueba', motivo: 'Preparar actividades del ojo humano.',
    correoInstitucional: 'docencia@example.test', estado: 'PENDIENTE',
    creadoEn: '2026-11-27T15:30:00Z', decididoPor: null, decididoEn: null, motivoDecision: null,
  }
  vi.stubGlobal('fetch', vi.fn()
    .mockResolvedValueOnce({ ok: true, status: 200, json: async () => sesionEstudiante })
    .mockResolvedValueOnce({ ok: true, status: 200, json: async () => solicitud }))
  history.replaceState(null, '', '/docente/solicitud')

  render(<App />)

  expect(await screen.findByRole('heading', { name: 'Solicitud en revisión' })).toBeDefined()
  expect(screen.getByText('Liceo de prueba')).toBeDefined()
  expect(screen.getByText('docencia@example.test')).toBeDefined()
  expect(screen.getAllByText('Pendiente')).toHaveLength(2)
})

it('mantiene el estado AccesoNoVigente si la solicitud está aprobada pero el rol docente no está vigente', async () => {
  const fetch = vi.fn()
    .mockResolvedValueOnce({ ok: true, status: 200, json: async () => sesionEstudiante })
    .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({
      id: '00000000-0000-0000-0000-000000000228', solicitanteId: sesionEstudiante.usuarioId,
      institucion: 'Liceo de prueba', motivo: 'Uso pedagógico', correoInstitucional: 'docencia@example.test',
      estado: 'APROBADA', creadoEn: '2026-11-27T15:30:00Z', decididoPor: null,
      decididoEn: '2026-11-27T16:00:00Z', motivoDecision: 'Antecedentes verificados.',
    }) })
  vi.stubGlobal('fetch', fetch)
  history.replaceState(null, '', '/docente/actividades')

  render(<App />)

  expect(await screen.findByRole('heading', { name: 'Aún no tienes acceso docente' })).toBeDefined()
  expect(screen.getByText(/rol DOCENTE todavía no está vigente/i)).toBeDefined()
  expect(location.pathname).toBe('/docente/actividades')
  expect(fetch.mock.calls.some(([ruta]) => String(ruta).startsWith('/api/docente/actividades'))).toBe(false)

  fireEvent.click(screen.getByRole('button', { name: 'Ir a Mi solicitud' }))
  expect(await screen.findByRole('heading', { name: 'Aprobación registrada, acceso no disponible' })).toBeDefined()
  expect(location.pathname).toBe('/docente/solicitud')
})

it('envía la solicitud integrada como multipart con PNG de hasta 2 MB', async () => {
  const fetch = vi.fn()
    .mockResolvedValueOnce({ ok: true, status: 200, json: async () => sesionEstudiante })
    .mockResolvedValueOnce({ ok: false, status: 404, json: async () => ({ detail: 'Sin solicitud.' }) })
    .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ headerName: 'X-CSRF-TOKEN', token: 'prueba' }) })
    .mockResolvedValueOnce({ ok: true, status: 201, json: async () => ({
      id: '00000000-0000-0000-0000-000000000328', solicitanteId: sesionEstudiante.usuarioId,
      institucion: 'Liceo de prueba', motivo: 'Preparar actividades del ojo humano.',
      correoInstitucional: 'docencia@example.test', estado: 'PENDIENTE',
      creadoEn: '2026-11-27T15:30:00Z', decididoPor: null, decididoEn: null, motivoDecision: null,
    }) })
  vi.stubGlobal('fetch', fetch)
  history.replaceState(null, '', '/docente/solicitud')
  render(<App />)

  fireEvent.change(await screen.findByLabelText('Institución educativa'), { target: { value: 'Liceo de prueba' } })
  fireEvent.change(screen.getByLabelText('Correo institucional'), { target: { value: 'docencia@example.test' } })
  fireEvent.change(screen.getByLabelText('Motivo de la solicitud'), { target: { value: 'Preparar actividades del ojo humano.' } })
  const entradaArchivo = screen.getByLabelText(/Comprobante PNG/i)
  Object.defineProperty(entradaArchivo, 'files', { configurable: true, value: [new File(['png'], 'respaldo.png', { type: 'image/png' })] })
  fireEvent.change(entradaArchivo)
  fireEvent.click(screen.getByLabelText(/Declaro que la información/i))
  fireEvent.click(screen.getByRole('button', { name: 'Enviar solicitud' }))

  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(4))
  expect(await screen.findByRole('heading', { name: 'Solicitud en revisión' })).toBeDefined()
  expect((fetch.mock.calls[3]?.[1] as RequestInit).body).toBeInstanceOf(FormData)
})

it('inicia la declaración desmarcada y exige consentimiento explícito', async () => {
  const fetch = vi.fn()
    .mockResolvedValueOnce({ ok: true, status: 200, json: async () => sesionEstudiante })
    .mockResolvedValueOnce({ ok: false, status: 404, json: async () => ({ detail: 'Sin solicitud.' }) })
  vi.stubGlobal('fetch', fetch)
  history.replaceState(null, '', '/docente/solicitud')
  render(<App />)

  fireEvent.change(await screen.findByLabelText('Institución educativa'), { target: { value: 'Liceo de prueba' } })
  fireEvent.change(screen.getByLabelText('Correo institucional'), { target: { value: 'docencia@example.test' } })
  fireEvent.change(screen.getByLabelText('Motivo de la solicitud'), { target: { value: 'Preparar actividades del ojo humano.' } })
  const entradaArchivo = screen.getByLabelText('Comprobante PNG') as HTMLInputElement
  Object.defineProperty(entradaArchivo, 'files', { configurable: true, value: [new File(['png'], 'respaldo.png', { type: 'image/png' })] })
  fireEvent.change(entradaArchivo)
  const declaracion = screen.getByLabelText(/Declaro que la información/i) as HTMLInputElement
  expect(declaracion.checked).toBe(false)

  fireEvent.click(screen.getByRole('button', { name: 'Enviar solicitud' }))

  expect((await screen.findByRole('alert')).textContent).toContain('Debes confirmar la veracidad')
  expect(fetch).toHaveBeenCalledTimes(2)
})

it('presenta el selector de comprobante en español y anuncia el archivo real', async () => {
  vi.stubGlobal('fetch', vi.fn()
    .mockResolvedValueOnce({ ok: true, status: 200, json: async () => sesionEstudiante })
    .mockResolvedValueOnce({ ok: false, status: 404, json: async () => ({ detail: 'Sin solicitud.' }) }))
  history.replaceState(null, '', '/docente/solicitud')
  render(<App />)

  expect(await screen.findByText('Seleccionar archivo')).toBeDefined()
  expect(screen.getByText('Ningún archivo seleccionado')).toBeDefined()
  const entradaArchivo = screen.getByLabelText('Comprobante PNG') as HTMLInputElement
  Object.defineProperty(entradaArchivo, 'files', { configurable: true, value: [new File(['png'], 'antecedentes-docentes.png', { type: 'image/png' })] })
  fireEvent.change(entradaArchivo)

  expect(screen.getByText('antecedentes-docentes.png')).toBeDefined()
})

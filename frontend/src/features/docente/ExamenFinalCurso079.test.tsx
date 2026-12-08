import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createRef } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { NotificacionesProvider } from '../../components/Notificaciones'
import { PasoExamenFinal, type AccionesExamenHandle } from './ExamenFinalCurso'
import type { ExamenCurso } from '../../lib/api'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

it('inicia preguntas desplegadas cuando está incompleto, título plegado y rechaza finalizar con 19 preguntas', async () => {
  const preguntas = Array.from({ length: 19 }, (_, i) => ({
    id: String(i), tipo: 'VERDADERO_FALSO', enunciado: `Pregunta ${i + 1}`,
    explicacion: 'Explicación', puntos: 1, orden: i, seleccionMultiple: false, opciones: [],
  })) as ExamenCurso['preguntas']
  const examen: ExamenCurso = {
    id: 'examen', cursoId: 'curso', configurado: true, titulo: 'Examen final',
    instrucciones: '', estado: 'BORRADOR', tiempoLimiteMinutos: 40, intentosPermitidos: 1,
    porcentajeAprobacion: 70, cantidadPreguntas: 19, puntajeTotal: 19, tieneIntentos: false,
    puedeEditar: true, version: 1, creadoEn: null, actualizadoEn: null, preguntas,
  }
  const fetchSimulado = vi.fn(async () => ({ ok: true, status: 200, json: async () => examen }))
  vi.stubGlobal('fetch', fetchSimulado)
  const acciones = createRef<AccionesExamenHandle>()
  render(
    <NotificacionesProvider>
      <PasoExamenFinal cursoId="curso" reglaEducativaNueva accionesRef={acciones}
        onCambioResumen={vi.fn()} onCambioSucio={vi.fn()} />
    </NotificacionesProvider>,
  )
  expect(await screen.findByText('Preguntas (19/20)')).toBeDefined()
  expect(screen.getByText('Pendientes: 1 pregunta')).toBeDefined()
  expect(screen.getByRole('button', { name: /Título e instrucciones del examen/i }).getAttribute('aria-expanded')).toBe('false')
  expect(screen.getByRole('button', { name: /Preguntas \(19\/20\)/i }).getAttribute('aria-expanded')).toBe('true')
  expect(screen.getByPlaceholderText('Buscar preguntas...')).toBeDefined()

  let finalizado = true
  await act(async () => { finalizado = await acciones.current!.finalizarExamen() })
  expect(finalizado).toBe(false)
  expect(screen.getByRole('alert').textContent).toContain('exactamente 20')
  await waitFor(() => expect(fetchSimulado).toHaveBeenCalledTimes(1))
})

it('inicia preguntas plegadas cuando el examen tiene 20/20 preguntas y conserva datos al plegar título e instrucciones', async () => {
  const preguntas = Array.from({ length: 20 }, (_, i) => ({
    id: String(i), tipo: 'VERDADERO_FALSO', enunciado: `Pregunta ${i + 1}`,
    explicacion: 'Explicación', puntos: 2, orden: i, seleccionMultiple: false, opciones: [],
  })) as ExamenCurso['preguntas']
  const examen: ExamenCurso = {
    id: 'examen', cursoId: 'curso', configurado: true, titulo: 'Examen final del ojo',
    instrucciones: 'Lee con atención.', estado: 'BORRADOR', tiempoLimiteMinutos: 40, intentosPermitidos: 1,
    porcentajeAprobacion: 70, cantidadPreguntas: 20, puntajeTotal: 40, tieneIntentos: false,
    puedeEditar: true, version: 1, creadoEn: null, actualizadoEn: null, preguntas,
  }
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, json: async () => examen })))

  render(
    <NotificacionesProvider>
      <PasoExamenFinal cursoId="curso" reglaEducativaNueva onCambioResumen={vi.fn()} onCambioSucio={vi.fn()} />
    </NotificacionesProvider>,
  )

  const togglePreguntas = await screen.findByRole('button', { name: /Preguntas \(20\/20\)/i })
  expect(togglePreguntas.getAttribute('aria-expanded')).toBe('false')
  expect(screen.getByText('40 pts')).toBeDefined()
  expect(screen.getByText('Completo')).toBeDefined()
  expect(screen.queryByPlaceholderText('Buscar preguntas...')).toBeNull()

  // Desplegar preguntas muestra buscador y botón Agregar pregunta deshabilitado
  fireEvent.click(togglePreguntas)
  expect(togglePreguntas.getAttribute('aria-expanded')).toBe('true')
  expect(screen.getByPlaceholderText('Buscar preguntas...')).toBeDefined()
  expect(screen.getByRole('button', { name: /Agregar pregunta/i }).hasAttribute('disabled')).toBe(true)

  // Abrir, modificar, plegar y volver a abrir Título e instrucciones conserva valores
  const toggleTitulo = screen.getByRole('button', { name: /Título e instrucciones del examen/i })
  expect(toggleTitulo.getAttribute('aria-expanded')).toBe('false')
  fireEvent.click(toggleTitulo)
  const inputTitulo = screen.getByLabelText(/Título del examen/i) as HTMLInputElement
  fireEvent.change(inputTitulo, { target: { value: 'Examen modificado' } })
  fireEvent.click(toggleTitulo)
  expect(toggleTitulo.getAttribute('aria-expanded')).toBe('false')
  fireEvent.click(toggleTitulo)
  expect((screen.getByLabelText(/Título del examen/i) as HTMLInputElement).value).toBe('Examen modificado')
})

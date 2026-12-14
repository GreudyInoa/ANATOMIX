import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { api, type InscripcionResumen } from '../../lib/api'
import { MisCursosEstudiante } from './MisCursosEstudiante'

vi.mock('../../lib/api', async importar => {
  const real = await importar<typeof import('../../lib/api')>()
  return { ...real, api: vi.fn() }
})

const cursoBase: InscripcionResumen = {
  inscripcionId: 'ins-1',
  cursoId: 'cur-1',
  cursoNombre: 'Anatomía del Ojo Humano',
  cursoDescripcion: 'Descripción extensa que no debe aparecer en la tarjeta.',
  docenteNombre: 'Prof. Sofía Méndez',
  duracionSemanas: 4,
  estadoInscripcion: 'ACTIVA',
  inscritoEn: '2026-10-01T12:00:00Z',
  modelosAnatomicos: [
    { modeloId: 'm-1', unidadNombre: 'Ojo humano', unidadSlug: 'ojo' },
    { modeloId: 'm-2', unidadNombre: 'Corazón', unidadSlug: 'corazon' },
  ],
  cantidadMateriales: 3,
  practicasTotal: 2,
  practicasCompletadas: 1,
  tieneExamenFinal: true,
  progresoPorcentaje: 65,
  progresoEstado: 'CON_PROGRESO',
  examenFinalEstado: 'PENDIENTE',
  estadoEducativo: 'VIGENTE',
  fechaLimiteEfectiva: '2026-12-20T23:59:00Z',
}

const cursoSinActividad: InscripcionResumen = {
  ...cursoBase,
  inscripcionId: 'ins-2',
  cursoId: 'cur-2',
  cursoNombre: 'Sistema Cardiovascular Inicial',
  modelosAnatomicos: [{ modeloId: 'm-2', unidadNombre: 'Corazón', unidadSlug: 'corazon' }],
  progresoPorcentaje: null,
  progresoEstado: 'SIN_ACTIVIDAD',
  estadoEducativo: 'AMPLIADO',
  tieneAmpliacionActiva: true,
  fechaLimiteEfectiva: '2026-12-28T23:59:00Z',
}

const cursoFinalizado: InscripcionResumen = {
  ...cursoBase,
  inscripcionId: 'ins-3',
  cursoId: 'cur-3',
  cursoNombre: 'Neuroanatomía Aplicada',
  modelosAnatomicos: [{ modeloId: 'm-1', unidadNombre: 'Ojo humano', unidadSlug: 'ojo' }],
  progresoPorcentaje: 100,
  progresoEstado: 'CON_PROGRESO',
  estadoEducativo: 'FINALIZADO',
  fechaLimiteEfectiva: '2026-11-15T23:59:00Z',
}

beforeEach(() => {
  vi.mocked(api).mockReset()
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
})

afterEach(() => { cleanup() })

it('muestra encabezado compartido, filtros 75/25 y tarjetas compactas sin metadatos eliminados', async () => {
  vi.mocked(api).mockResolvedValue({
    items: [cursoBase, cursoSinActividad, cursoFinalizado],
    page: 0,
    size: 24,
    totalElements: 3,
    totalPages: 1,
  } as never)

  const ir = vi.fn()
  render(<MisCursosEstudiante ir={ir} />)

  expect(screen.getByRole('heading', { name: 'Mis cursos' })).toBeDefined()
  expect(screen.getByPlaceholderText('Buscar cursos...')).toBeDefined()

  await screen.findByRole('heading', { name: 'Anatomía del Ojo Humano' })
  expect(screen.getByText('Hasta el 20/12/2026')).toBeDefined()
  expect(screen.getByText('Hasta el 28/12/2026 · Ampliado')).toBeDefined()
  expect(screen.getByText('Finalizó el 15/11/2026')).toBeDefined()
  expect(screen.getByText('65%')).toBeDefined()
  expect(screen.getByText('0%')).toBeDefined()
  expect(screen.getByText('100%')).toBeDefined()
  expect(screen.getByText('+1')).toBeDefined()

  expect(screen.queryByText(/Prof\. Sofía Méndez/)).toBeNull()
  expect(screen.queryByText(/4 semanas/)).toBeNull()
  expect(screen.queryByText(/Descripción extensa/)).toBeNull()
  expect(screen.queryByText(/Sin actividad registrada todavía/)).toBeNull()
  expect(screen.queryByText(/Práctica integrada/)).toBeNull()

  fireEvent.change(screen.getByRole('combobox', { name: 'Filtrar por estado' }), { target: { value: 'COMPLETADOS' } })
  expect(screen.getByRole('heading', { name: 'Neuroanatomía Aplicada' })).toBeDefined()
  expect(screen.queryByRole('heading', { name: 'Anatomía del Ojo Humano' })).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: 'Ver curso' }))
  expect(ir).toHaveBeenCalledWith('/cursos/cur-3')
})

it('diferencia estado sin cursos, estado sin resultados con Limpiar filtros y error con Reintentar', async () => {
  vi.mocked(api).mockResolvedValueOnce({ items: [], page: 0, size: 24, totalElements: 0, totalPages: 0 } as never)
  const { unmount } = render(<MisCursosEstudiante ir={vi.fn()} />)
  await screen.findByRole('heading', { name: 'Aún no tienes cursos' })
  expect(screen.getByText('Únete a un curso utilizando el código de invitación que te proporcionó tu docente.')).toBeDefined()
  expect(screen.getAllByRole('button', { name: 'Unirse con código' })).toHaveLength(1)
  expect(screen.queryByRole('button', { name: 'Limpiar filtros' })).toBeNull()
  unmount()

  vi.mocked(api).mockResolvedValueOnce({ items: [cursoBase], page: 0, size: 24, totalElements: 1, totalPages: 1 } as never)
  const vista2 = render(<MisCursosEstudiante ir={vi.fn()} />)
  await screen.findByRole('heading', { name: 'Anatomía del Ojo Humano' })
  fireEvent.change(screen.getByRole('combobox', { name: 'Filtrar por estado' }), { target: { value: 'COMPLETADOS' } })
  expect(screen.getByText('No se encontraron cursos con los filtros actuales.')).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }))
  expect(screen.getByRole('heading', { name: 'Anatomía del Ojo Humano' })).toBeDefined()
  vista2.unmount()

  vi.mocked(api).mockRejectedValueOnce(new Error('Fallo de red'))
  render(<MisCursosEstudiante ir={vi.fn()} />)
  await screen.findByRole('alert')
  expect(screen.getByRole('button', { name: 'Reintentar' })).toBeDefined()
})

it('consulta invitación y confirma inscripción en el modal compartido sin repetir el código', async () => {
  vi.mocked(api).mockImplementation(async (ruta, opciones) => {
    if (ruta.startsWith('/api/invitaciones/AX7K2P9M')) {
      return {
        cursoId: 'cur-9',
        cursoNombre: 'Curso de Óptica',
        cursoDescripcion: 'Estudio del ojo humano.',
        duracionSemanas: 3,
        docenteNombre: 'Prof. Carla',
        cantidadModelos: 1,
        cantidadMateriales: 2,
        cantidadPracticas: 1,
        tieneExamenFinal: true,
        yaInscrito: false,
        esDocentePropietario: false,
        inscripcionId: null,
        inscritoEn: null,
        modelosAnatomicos: [],
      } as never
    }
    if (ruta === '/api/me/inscripciones' && opciones?.method === 'POST') {
      return {
        inscripcionId: 'ins-9',
        cursoId: 'cur-9',
        cursoNombre: 'Curso de Óptica',
        estado: 'ACTIVA',
        inscritoEn: '2026-12-13T18:00:00Z',
        yaExistia: false,
      } as never
    }
    return { items: [], page: 0, size: 24, totalElements: 0, totalPages: 0 } as never
  })

  render(<MisCursosEstudiante ir={vi.fn()} />)
  await screen.findByRole('heading', { name: 'Aún no tienes cursos' })

  fireEvent.click(screen.getByRole('button', { name: 'Unirse con código' }))
  expect(screen.getByRole('dialog', { name: 'Unirse a un curso' })).toBeDefined()
  expect(screen.getByText('Ingresa el código de invitación de tu docente.')).toBeDefined()

  const campo = screen.getByPlaceholderText('Escribe el código...')
  fireEvent.change(campo, { target: { value: '123' } })
  fireEvent.click(screen.getByRole('button', { name: 'Consultar invitación' }))
  expect(screen.getByRole('alert').textContent).toContain('mínimo 6 caracteres')

  fireEvent.change(campo, { target: { value: 'ax7k2p9m' } })
  fireEvent.click(screen.getByRole('button', { name: 'Consultar invitación' }))

  await screen.findByText('Curso de Óptica')
  expect(screen.queryByDisplayValue('AX7K2P9M')).toBeNull()
  expect(screen.queryByText('AX7K2P9M')).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: 'Confirmar inscripción' }))
  await waitFor(() => expect(vi.mocked(api).mock.calls.some(([ruta, opciones]) =>
    ruta === '/api/me/inscripciones' && opciones?.method === 'POST',
  )).toBe(true))
})

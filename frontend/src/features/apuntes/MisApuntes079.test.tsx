import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { api } from '../../lib/api'
import { prepararApunteDesdeExplorador } from './borradorApunte'
import { MisApuntes } from './MisApuntes'

vi.mock('../../lib/api', async importar => {
  const real = await importar<typeof import('../../lib/api')>()
  return { ...real, api: vi.fn() }
})

const nota = {
  id: '1', titulo: 'Nota libre', contenido: '<p>Contenido real</p>', categoriaAnatomica: null,
  estructuraId: null, estructuraNombre: null, creadoEn: '2026-01-01T12:00:00Z',
  actualizadoEn: '2026-01-01T12:00:00Z', eliminadoEn: null, version: 0,
}

beforeEach(() => {
  vi.mocked(api).mockReset()
  vi.mocked(api).mockImplementation(async (ruta, opciones) => {
    if (opciones?.method === 'POST' || opciones?.method === 'PUT') return nota as never
    if (opciones?.method === 'DELETE') return undefined as never
    if (ruta.includes('eliminados=true')) return { items: [{ ...nota, eliminadoEn: '2026-01-02T12:00:00Z' }], page: 0, size: 20, totalElements: 1, totalPages: 1 } as never
    return { items: [nota], page: 0, size: 20, totalElements: 1, totalPages: 1 } as never
  })
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
})

afterEach(() => { cleanup(); sessionStorage.clear() })

it('presenta módulos compartidos y conserva los apuntes sin órgano en la vista general', async () => {
  render(<MisApuntes ir={vi.fn()} />)
  expect(screen.getByRole('heading', { name: 'Mis apuntes' })).toBeDefined()
  expect(screen.getByRole('heading', { name: 'Ojo humano' })).toBeDefined()
  expect(screen.getByRole('heading', { name: 'Corazón' })).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Ver apuntes' }))
  await screen.findByText('Nota libre')
  expect(vi.mocked(api).mock.calls.some(([ruta]) => ruta.includes('categoria=Ojo+humano'))).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Volver' }))
  fireEvent.click(screen.getByRole('button', { name: 'Todos los apuntes' }))
  await screen.findByText('Sin órgano')
  fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar apuntes' }), { target: { value: 'libre' } })
  await waitFor(() => expect(vi.mocked(api).mock.calls.some(([ruta]) => ruta.includes('q=libre'))).toBe(true))
  fireEvent.change(screen.getByRole('combobox', { name: 'Filtrar por órgano' }), { target: { value: 'SIN_CATEGORIA' } })
  await waitFor(() => expect(vi.mocked(api).mock.calls.some(([ruta]) => ruta.includes('categoria=SIN_CATEGORIA'))).toBe(true))
})

it('abre editor independiente, protege cambios y guarda el contexto del explorador', async () => {
  prepararApunteDesdeExplorador({
    titulo: 'Nota de córnea', categoriaAnatomica: 'Ojo humano',
    modeloId: '00000000-0000-0000-0000-000000000101',
    estructuraId: '00000000-0000-0000-0000-000000000202',
  })
  const ir = vi.fn()
  render(<MisApuntes ir={ir} />)
  expect(screen.getByRole('heading', { name: 'Nueva nota' })).toBeDefined()
  expect(screen.getByPlaceholderText('Escribe un título...')).toBeDefined()
  fireEvent.input(screen.getByRole('textbox', { name: 'Contenido' }), { target: { innerHTML: '<p>Explicación</p>' } })
  fireEvent.click(screen.getByRole('button', { name: 'Volver' }))
  expect(screen.getByRole('dialog', { name: 'Cambios sin guardar' })).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Continuar editando' }))
  fireEvent.click(screen.getByRole('button', { name: 'Guardar nota' }))
  await waitFor(() => expect(ir).toHaveBeenCalledWith('/explorador/ojo'))
  const guardado = vi.mocked(api).mock.calls.find(([, opciones]) => opciones?.method === 'POST')
  expect(JSON.parse(String(guardado?.[1]?.body)).estructuraId).toBe('00000000-0000-0000-0000-000000000202')
})

it('abre papelera y restaura una nota propia', async () => {
  render(<MisApuntes ir={vi.fn()} />)
  fireEvent.click(screen.getByRole('button', { name: 'Papelera' }))
  await screen.findByRole('button', { name: 'Restaurar Nota libre' })
  fireEvent.click(screen.getByRole('button', { name: 'Restaurar Nota libre' }))
  expect(screen.getByRole('dialog', { name: 'Restaurar nota' })).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar restauración' }))
  await waitFor(() => expect(vi.mocked(api).mock.calls.some(([ruta]) => ruta.includes('/restaurar?version=0'))).toBe(true))
})

it('edita una nota existente y confirma el envío a la papelera', async () => {
  render(<MisApuntes ir={vi.fn()} />)
  fireEvent.click(screen.getByRole('button', { name: 'Todos los apuntes' }))
  await screen.findByRole('button', { name: 'Editar Nota libre' })
  fireEvent.click(screen.getByRole('button', { name: 'Nota libre' }))
  expect(screen.getByRole('heading', { name: 'Editar nota' })).toBeDefined()
  fireEvent.change(screen.getByRole('textbox', { name: 'Título' }), { target: { value: 'Nota actualizada' } })
  fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
  await waitFor(() => expect(vi.mocked(api).mock.calls.some(([, opciones]) => opciones?.method === 'PUT')).toBe(true))
  await screen.findByRole('button', { name: 'Enviar Nota libre a la papelera' })
  fireEvent.click(screen.getByRole('button', { name: 'Enviar Nota libre a la papelera' }))
  expect(screen.getByRole('dialog', { name: 'Enviar nota a la papelera' })).toBeDefined()
  expect(screen.getByText('Podrás recuperar este apunte desde la papelera.')).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Enviar a la papelera' }))
  await waitFor(() => expect(vi.mocked(api).mock.calls.some(([, opciones]) => opciones?.method === 'DELETE')).toBe(true))
})

it('muestra estado vacío centrado en módulo y en Todos los apuntes sin duplicar botones ni mostrar buscador', async () => {
  vi.mocked(api).mockResolvedValue({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 } as never)

  render(<MisApuntes ir={vi.fn()} />)
  fireEvent.click(screen.getByRole('button', { name: 'Ver apuntes' }))

  await screen.findByRole('heading', { name: 'Aún no tienes apuntes' })
  expect(screen.getByRole('heading', { name: 'Ojo humano' })).toBeDefined()
  expect(screen.getByRole('button', { name: 'Volver' })).toBeDefined()
  expect(screen.getByText('Crea tu primera nota para guardar información importante sobre este tema.')).toBeDefined()
  expect(screen.queryByRole('searchbox', { name: 'Buscar apuntes' })).toBeNull()
  expect(screen.getAllByRole('button', { name: 'Nueva nota' })).toHaveLength(1)

  fireEvent.click(screen.getByRole('button', { name: 'Nueva nota' }))
  expect(screen.getByRole('heading', { name: 'Nueva nota' })).toBeDefined()

  fireEvent.click(screen.getByRole('button', { name: 'Volver' }))
  await screen.findByRole('heading', { name: 'Aún no tienes apuntes' })

  fireEvent.click(screen.getByRole('button', { name: 'Volver' }))
  fireEvent.click(screen.getByRole('button', { name: 'Todos los apuntes' }))
  await screen.findByRole('heading', { name: 'Aún no tienes apuntes' })
  expect(screen.getByRole('heading', { name: 'Todos los apuntes' })).toBeDefined()
  expect(screen.queryByRole('searchbox', { name: 'Buscar apuntes' })).toBeNull()
  expect(screen.getAllByRole('button', { name: 'Nueva nota' })).toHaveLength(1)
})

it('diferencia búsqueda sin resultados, carga y error sin mostrar el estado vacío inicial', async () => {
  vi.mocked(api).mockImplementation(async ruta => {
    if (ruta.includes('q=inexistente')) {
      return { items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 } as never
    }
    return { items: [nota], page: 0, size: 20, totalElements: 1, totalPages: 1 } as never
  })

  const { unmount } = render(<MisApuntes ir={vi.fn()} />)
  fireEvent.click(screen.getByRole('button', { name: 'Ver apuntes' }))
  await screen.findByText('Nota libre')
  expect(screen.getByRole('searchbox', { name: 'Buscar apuntes' })).toBeDefined()
  expect(screen.getAllByRole('button', { name: 'Nueva nota' })).toHaveLength(1)
  expect(screen.queryByRole('heading', { name: 'Aún no tienes apuntes' })).toBeNull()

  fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar apuntes' }), { target: { value: 'inexistente' } })
  await screen.findByText('No se encontraron apuntes con los filtros actuales.')
  expect(screen.queryByRole('heading', { name: 'Aún no tienes apuntes' })).toBeNull()
  expect(screen.getByRole('searchbox', { name: 'Buscar apuntes' })).toBeDefined()
  expect(screen.getAllByRole('button', { name: 'Nueva nota' })).toHaveLength(1)
  unmount()

  let resolverCarga!: (valor: unknown) => void
  vi.mocked(api).mockImplementationOnce(() => new Promise(resolve => { resolverCarga = resolve }) as never)
  const vistaCarga = render(<MisApuntes ir={vi.fn()} />)
  fireEvent.click(screen.getByRole('button', { name: 'Ver apuntes' }))
  await screen.findByRole('status')
  expect(screen.queryByRole('heading', { name: 'Aún no tienes apuntes' })).toBeNull()
  resolverCarga({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 })
  await screen.findByRole('heading', { name: 'Aún no tienes apuntes' })
  vistaCarga.unmount()

  vi.mocked(api).mockRejectedValueOnce(new Error('Fallo de red'))
  render(<MisApuntes ir={vi.fn()} />)
  fireEvent.click(screen.getByRole('button', { name: 'Ver apuntes' }))
  await screen.findByRole('alert')
  expect(screen.getByRole('button', { name: 'Reintentar' })).toBeDefined()
  expect(screen.queryByRole('heading', { name: 'Aún no tienes apuntes' })).toBeNull()
})

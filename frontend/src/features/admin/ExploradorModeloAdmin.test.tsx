import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ExploradorModeloAdmin } from './ExploradorModeloAdmin'

vi.mock('../explorador/Explorador', () => ({
  Explorador: ({ modeloAdmin }: { modeloAdmin: { id: string; unidadId: string; nombre: string; regreso: string } }) =>
    <div data-testid="explorador-reutilizado">{`${modeloAdmin.id}|${modeloAdmin.unidadId}|${modeloAdmin.nombre}|${modeloAdmin.regreso}`}</div>,
}))

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

it('resuelve el modelo real por UUID y reutiliza el explorador sin consultas académicas', async () => {
  const id = '00000000-0000-0000-0000-000000000101'
  const fetchMock = vi.fn(async (ruta: string) => {
    if (ruta !== '/api/admin/catalogo') throw new Error(`Ruta inesperada: ${ruta}`)
    return { ok: true, status: 200, json: async () => ({ unidades: [{ id: 'unidad-real', nombre: 'Ojo humano', slug: 'ojo', estado: 'DISPONIBLE', modelos: [{ id, versionActivo: '1.1', estado: 'EN_REVISION' }] }] }) }
  })
  vi.stubGlobal('fetch', fetchMock)
  render(<ExploradorModeloAdmin modeloId={id} ir={vi.fn()} />)
  expect((await screen.findByTestId('explorador-reutilizado')).textContent).toBe(`${id}|unidad-real|Ojo humano|/admin/catalogo/${id}`)
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

it('rechaza modelos no disponibles sin abrir un visor distinto', async () => {
  const id = '00000000-0000-0000-0000-000000000109'
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ unidades: [{ id: 'otra-unidad', nombre: 'Corazón', slug: 'corazon', estado: 'DISPONIBLE', modelos: [{ id, versionActivo: '1', estado: 'PROXIMAMENTE' }] }] }) })))
  render(<ExploradorModeloAdmin modeloId={id} ir={vi.fn()} />)
  expect(await screen.findByRole('alert')).toHaveProperty('textContent', expect.stringContaining('no está disponible'))
  expect(screen.queryByTestId('explorador-reutilizado')).toBeNull()
})

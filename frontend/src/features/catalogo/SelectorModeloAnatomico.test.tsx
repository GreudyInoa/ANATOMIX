import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { AdminCatalogo } from '../../lib/api'
import { construirItemsCatalogo } from '../docente/AnatomiaCurso'
import { catalogoDocenteDesdeAdmin, modulosAnatomicos } from './modulosAnatomicos'
import { SelectorModeloAnatomico } from './SelectorModeloAnatomico'

afterEach(cleanup)

it('muestra cinco órganos, deja seleccionar el ojo en revisión y bloquea modelos próximos', () => {
  const catalogo = { unidades: [{ id: 'u-ojo', nombre: 'Ojo humano', slug: 'ojo', estado: 'DISPONIBLE',
    actividadesPublicadas: 0, videosPublicados: 0, modelos: [
      { id: 'm-ojo', versionActivo: '1', estado: 'EN_REVISION', autor: '', licencia: '', estructuras: [] },
      { id: 'm-retirado', versionActivo: '0', estado: 'RETIRADO', autor: '', licencia: '', estructuras: [] },
    ] }] } satisfies AdminCatalogo
  const modelos = construirItemsCatalogo(catalogoDocenteDesdeAdmin(catalogo))
  expect(modelos).toHaveLength(5)
  const cambiar = vi.fn()
  render(<SelectorModeloAnatomico valor="" modelos={modelos} obligatorio onChange={cambiar} />)
  fireEvent.click(screen.getByRole('combobox', { name: 'Modelo anatómico' }))
  const ojo = screen.getByRole('option', { name: 'Ojo humano' })
  expect(ojo.querySelector('img')?.getAttribute('src')).toBe(modulosAnatomicos[0].imagen)
  const corazon = screen.getByRole('option', { name: 'Corazón · Próximamente' })
  expect(corazon.getAttribute('aria-disabled')).toBe('true')
  fireEvent.click(corazon)
  expect(cambiar).not.toHaveBeenCalled()
  fireEvent.click(ojo)
  expect(cambiar).toHaveBeenCalledWith('m-ojo')
})

it('presenta un órgano con solo modelos retirados como Próximamente', () => {
  const catalogo = { unidades: [{ id: 'u-ojo', nombre: 'Ojo humano', slug: 'ojo', estado: 'DISPONIBLE',
    actividadesPublicadas: 0, videosPublicados: 0, modelos: [
      { id: 'm-retirado', versionActivo: '0', estado: 'RETIRADO', autor: '', licencia: '', estructuras: [] },
    ] }] } satisfies AdminCatalogo
  const modelos = construirItemsCatalogo(catalogoDocenteDesdeAdmin(catalogo))
  expect(modelos).toHaveLength(5)
  expect(modelos.find(modelo => modelo.slug === 'ojo')).toMatchObject({ disponible: false, modeloId: null })
})

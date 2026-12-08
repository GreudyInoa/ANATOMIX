import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import type { SeleccionAnatomica } from '../../lib/api'
import { ModelosCurso079 } from './ModelosCurso079'
import type { ItemCatalogo } from './AnatomiaCurso'
import { construirItemsCatalogo } from './AnatomiaCurso'

const item = (id: string, nombre: string, ids: string[]): ItemCatalogo => ({
  clave: id, modeloId: id, nombre, slug: nombre, sistema: 'Sistema sensorial', imagen: '/organo.webp', disponible: true,
  estructuras: ids.map((estructuraId, orden) => ({ id: estructuraId, meshKey: `parte_${orden}`, nombre: `Parte ${orden}`, orden })),
})
const items = [item('modelo-ojo', 'Ojo humano', ['iris', 'retina']), item('modelo-oido', 'Oído humano', ['coclea', 'timpano'])]

afterEach(cleanup)

it('añade todas las estructuras del modelo nuevo sin alterar asociaciones previas y evita duplicados', () => {
  let selecciones: SeleccionAnatomica[] = [{ modeloId: 'modelo-ojo', estructuraIds: ['iris'] }]
  const cambiar = (updater: (prev: SeleccionAnatomica[]) => SeleccionAnatomica[]) => { selecciones = updater(selecciones) }
  const { rerender } = render(<ModelosCurso079 catalogo={{ unidades: [] }} errorCatalogo="" reintentarCatalogo={() => undefined} items={items} selecciones={selecciones} onCambiarSelecciones={cambiar} />)
  fireEvent.click(screen.getByRole('button', { name: /Añadir modelo/ }))
  fireEvent.click(screen.getByRole('button', { name: /Oído humano/ }))
  expect(selecciones).toEqual([
    { modeloId: 'modelo-ojo', estructuraIds: ['iris'] },
    { modeloId: 'modelo-oido', estructuraIds: ['coclea', 'timpano'] },
  ])
  rerender(<ModelosCurso079 catalogo={{ unidades: [] }} errorCatalogo="" reintentarCatalogo={() => undefined} items={items} selecciones={selecciones} onCambiarSelecciones={cambiar} />)
  expect(screen.getByRole('button', { name: /^Oído humanoSistema sensorial/ }).getAttribute('aria-pressed')).toBe('true')
  expect(selecciones).toHaveLength(2)
})

it('muestra órganos futuros del catálogo público sin permitir seleccionarlos', () => {
  let cambios = 0
  const futuros = construirItemsCatalogo({ unidades: [] })
  render(<ModelosCurso079 catalogo={{ unidades: [] }} errorCatalogo="" reintentarCatalogo={() => undefined} items={futuros} selecciones={[]} onCambiarSelecciones={() => { cambios += 1 }} />)
  fireEvent.click(screen.getByRole('button', { name: /Añadir modelo/ }))
  for (const nombre of ['Corazón', 'Pulmones', 'Oído humano', 'Cráneo']) {
    const boton = screen.getByRole('button', { name: new RegExp(nombre) }) as HTMLButtonElement
    expect(boton.disabled).toBe(true)
    expect(boton.textContent).toContain('Próximamente')
  }
  expect(cambios).toBe(0)
})

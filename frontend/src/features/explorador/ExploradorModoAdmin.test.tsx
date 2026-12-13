import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Explorador } from './Explorador'

afterEach(() => { cleanup(); vi.unstubAllGlobals(); sessionStorage.clear() })

function evitarCargaDelModelo() {
  vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
}

it('inspecciona el modelo sin panel educativo, recursos ni VR y permite regresar al detalle', () => {
  evitarCargaDelModelo()
  const ir = vi.fn()
  render(<Explorador ir={ir} modeloAdmin={{ id: 'modelo-real', unidadId: 'unidad-real', nombre: 'Modelo anatómico', slug: 'ojo', version: '1', regreso: '/admin/catalogo/modelo-real' }} />)

  expect(screen.getByRole('heading', { name: 'Modelo anatómico' })).toBeDefined()
  expect(screen.getByLabelText('Estructuras anatómicas')).toBeDefined()
  expect(screen.getByRole('toolbar', { name: 'Herramientas del visor 3D' })).toBeDefined()
  expect(screen.queryByLabelText('Información educativa contextual')).toBeNull()
  expect(screen.queryByRole('button', { name: /Modo VR/ })).toBeNull()
  expect(screen.queryByText(/Vista administrativa|Versión 1/)).toBeNull()
  expect(screen.getByRole('button', { name: /Ampliar visor/ })).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: /Ampliar visor/ }))
  expect(screen.getByRole('button', { name: 'Salir de visor ampliado' })).toBeDefined()
  expect(screen.queryByRole('button', { name: 'Ampliar información' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Salir de visor ampliado' }))
  fireEvent.click(screen.getByRole('button', { name: /Volver al detalle anatómico/ }))
  expect(ir).toHaveBeenCalledWith('/admin/catalogo/modelo-real')
})

it('conserva el panel educativo y el control VR en el explorador estudiantil', () => {
  evitarCargaDelModelo()
  render(<Explorador ir={vi.fn()} />)
  expect(screen.getByLabelText('Información educativa contextual')).toBeDefined()
  expect(screen.getByRole('button', { name: /Modo VR/ })).toBeDefined()
})

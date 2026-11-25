import { render, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { App } from './App'

it('identifica el proyecto y confirma que se cargó la interfaz', () => {
  render(<App />)
  const pagina = within(screen.getByRole('main'))
  expect(pagina.getByRole('heading', { level: 1 }).textContent).toBe('ANATOMIX')
  expect(pagina.getByText('La interfaz de prueba se cargó correctamente.')).toBeDefined()
})

import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { CargaDiferida } from './CargaDiferida'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

it('evita anunciar una carga que termina antes del umbral', () => {
  vi.useFakeTimers()
  const vista = render(<CargaDiferida><p role="status">Cargando sección…</p></CargaDiferida>)
  expect(screen.queryByRole('status')).toBeNull()
  act(() => vi.advanceTimersByTime(200))
  vista.unmount()
  act(() => vi.advanceTimersByTime(300))
  expect(screen.queryByRole('status')).toBeNull()
})

it('anuncia una carga prolongada después de 400 ms', () => {
  vi.useFakeTimers()
  render(<CargaDiferida><p role="status">Cargando sección…</p></CargaDiferida>)
  act(() => vi.advanceTimersByTime(399))
  expect(screen.queryByRole('status')).toBeNull()
  act(() => vi.advanceTimersByTime(1))
  expect(screen.getByRole('status').textContent).toBe('Cargando sección…')
})

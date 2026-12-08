import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NotificacionesProvider, useNotificaciones } from './Notificaciones'

function BotoneraPrueba() {
  const { notificar } = useNotificaciones()
  return <div>
    <button type="button" onClick={() => notificar({ tipo: 'exito', mensaje: 'Código copiado.' })}>Exito</button>
    <button type="button" onClick={() => notificar({ tipo: 'info', mensaje: 'Enlace copiado.' })}>Info</button>
    <button type="button" onClick={() => notificar({ tipo: 'advertencia', mensaje: 'Revisa los cambios.' })}>Advertencia</button>
    <button type="button" onClick={() => notificar({ tipo: 'error', mensaje: 'No se pudo guardar.' })}>Error</button>
    <button type="button" onClick={() => notificar({ tipo: 'exito', mensaje: 'Quinta notificación.' })}>Quinta</button>
  </div>
}

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('Sistema compartido de notificaciones', () => {
  it('muestra la notificación y desaparece automáticamente tras 4 segundos', () => {
    vi.useFakeTimers()
    render(<NotificacionesProvider><BotoneraPrueba /></NotificacionesProvider>)

    fireEvent.click(screen.getByRole('button', { name: 'Exito' }))
    const toast = screen.getByRole('status')
    expect(toast.textContent).toContain('Código copiado.')
    expect(toast.getAttribute('aria-live')).toBe('polite')

    act(() => { vi.advanceTimersByTime(3900) })
    expect(screen.queryByText('Código copiado.')).not.toBeNull()

    act(() => { vi.advanceTimersByTime(350) })
    expect(screen.queryByText('Código copiado.')).toBeNull()
  })

  it('permite cerrar manualmente y usa role alert en errores', () => {
    vi.useFakeTimers()
    render(<NotificacionesProvider><BotoneraPrueba /></NotificacionesProvider>)

    fireEvent.click(screen.getByRole('button', { name: 'Error' }))
    const alerta = screen.getByRole('alert')
    expect(alerta.textContent).toContain('No se pudo guardar.')
    expect(alerta.getAttribute('aria-live')).toBe('assertive')

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar notificación' }))
    act(() => { vi.advanceTimersByTime(220) })
    expect(screen.queryByText('No se pudo guardar.')).toBeNull()
  })

  it('evita duplicados y limita a 4 notificaciones consecutivas limpiando temporizadores al desmontar', () => {
    vi.useFakeTimers()
    const { unmount } = render(<NotificacionesProvider><BotoneraPrueba /></NotificacionesProvider>)

    fireEvent.click(screen.getByRole('button', { name: 'Exito' }))
    fireEvent.click(screen.getByRole('button', { name: 'Exito' }))
    expect(screen.getAllByText('Código copiado.')).toHaveLength(1)

    fireEvent.click(screen.getByRole('button', { name: 'Info' }))
    fireEvent.click(screen.getByRole('button', { name: 'Advertencia' }))
    fireEvent.click(screen.getByRole('button', { name: 'Error' }))
    fireEvent.click(screen.getByRole('button', { name: 'Quinta' }))

    expect(screen.queryByText('Código copiado.')).toBeNull()
    expect(screen.queryByText('Enlace copiado.')).not.toBeNull()
    expect(screen.queryByText('Quinta notificación.')).not.toBeNull()

    unmount()
    expect(() => act(() => { vi.advanceTimersByTime(5000) })).not.toThrow()
  })
})

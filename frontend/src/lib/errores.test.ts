import { describe, expect, it, vi } from 'vitest'
import { ApiError, aplicarErroresFormulario, textoError } from './errores'

describe('errores helpers', () => {
  it('extrae mensajes seguros de Error, ApiError y valores desconocidos', () => {
    expect(textoError(new Error('Fallo concreto.'))).toBe('Fallo concreto.')
    expect(textoError(new ApiError(409, { detail: 'Conflicto de versión.', code: 'CONFLICTO' }))).toBe('Conflicto de versión.')
    expect(textoError(null)).toBe('No se pudo completar la operación.')
    expect(textoError('otro', 'Respaldo personalizado.')).toBe('Respaldo personalizado.')
  })

  it('mapea fieldErrors del backend a setError filtrando por campos permitidos', () => {
    const setError = vi.fn()
    const err = new ApiError(400, {
      detail: 'Datos inválidos.',
      fieldErrors: [
        { field: 'nombre', message: 'Ingresa tu nombre.' },
        { field: 'email', message: 'Correo inválido.' },
        { field: 'rol', message: 'No permitido.' },
      ],
    })

    const aplicados = aplicarErroresFormulario<{ nombre: string; email: string }>(err, setError, ['nombre', 'email'])
    expect(aplicados).toBe(true)
    expect(setError).toHaveBeenCalledTimes(2)
    expect(setError).toHaveBeenNthCalledWith(1, 'nombre', { message: 'Ingresa tu nombre.' })
    expect(setError).toHaveBeenNthCalledWith(2, 'email', { message: 'Correo inválido.' })
  })

  it('devuelve false si el error no contiene fieldErrors aplicables', () => {
    const setError = vi.fn()
    expect(aplicarErroresFormulario(new Error('Red'), setError)).toBe(false)
    expect(setError).not.toHaveBeenCalled()
  })
})

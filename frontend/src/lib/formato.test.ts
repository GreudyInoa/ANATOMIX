import { describe, expect, it } from 'vitest'
import {
  formatearFechaCorta,
  formatearFechaHora,
  formatearTamanoArchivo,
  formatearTiempoRestante,
} from './formato'

describe('formato helpers', () => {
  it('formatea fechas cortas y con hora tolerando nulos e inválidos', () => {
    expect(formatearFechaCorta(null)).toBe('—')
    expect(formatearFechaCorta(undefined)).toBe('—')
    expect(formatearFechaCorta('fecha-invalida')).toBe('—')
    expect(formatearFechaCorta('2026-11-27T15:30:00Z')).toMatch(/2026/)

    expect(formatearFechaHora(null)).toBe('—')
    expect(formatearFechaHora('invalida')).toBe('—')
    expect(formatearFechaHora('2026-11-27T15:30:00Z')).toMatch(/2026/)
  })

  it('formatea tamaños de archivo en B, KB y MB', () => {
    expect(formatearTamanoArchivo(null)).toBe('')
    expect(formatearTamanoArchivo(0)).toBe('')
    expect(formatearTamanoArchivo(512)).toBe('512 B')
    expect(formatearTamanoArchivo(2048)).toBe('2,0 KB')
    expect(formatearTamanoArchivo(2 * 1024 * 1024)).toBe('2,0 MB')
  })

  it('formatea tiempo restante en mm:ss y hh:mm:ss', () => {
    expect(formatearTiempoRestante(-5)).toBe('00:00')
    expect(formatearTiempoRestante(65)).toBe('01:05')
    expect(formatearTiempoRestante(3661)).toBe('01:01:01')
  })
})

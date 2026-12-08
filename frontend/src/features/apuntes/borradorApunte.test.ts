import { afterEach, expect, it } from 'vitest'
import { estructuraOjoUuid } from '../explorador/estructuraOjoUuid'
import { leerBorradorApunteExplorador, limpiarBorradorApunteExplorador, prepararApunteDesdeExplorador } from './borradorApunte'

afterEach(() => sessionStorage.clear())

it('conserva el contexto entre renders interrumpidos y lo limpia después del montaje', () => {
  prepararApunteDesdeExplorador({ titulo: 'Córnea', categoriaAnatomica: 'Ojo humano', estructuraId: estructuraOjoUuid('cornea') })
  expect(leerBorradorApunteExplorador()?.estructuraId).toBe('00000000-0000-0000-0000-000000000202')
  expect(leerBorradorApunteExplorador()?.titulo).toBe('Córnea')
  limpiarBorradorApunteExplorador()
  expect(leerBorradorApunteExplorador()).toBeNull()
})

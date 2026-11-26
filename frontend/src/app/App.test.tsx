import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { App } from './App'

it('presenta la portada pública y acceso a catálogo', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 401, json: async () => ({}) }))
  history.replaceState(null, '', '/')
  render(<App />)
  expect(await screen.findByRole('heading', { name: /Explora el cuerpo humano/i })).toBeDefined()
  expect(screen.getByRole('link', { name: /Comenzar a explorar/i })).toBeDefined()
  vi.unstubAllGlobals()
})

import { describe, expect, it } from 'vitest'
import { clasificarRuta, resolverDestinoIncompatible, retornoValido } from './router'
import type { Sesion } from '../types/auth'

const estudiante: Sesion = { usuarioId: '00000000-0000-0000-0000-000000000001', nombre: 'Estudiante', capacidades: ['ESTUDIANTE'] }
const docente: Sesion = { usuarioId: '00000000-0000-0000-0000-000000000002', nombre: 'Docente', capacidades: ['ESTUDIANTE', 'DOCENTE'] }
const admin: Sesion = { usuarioId: '00000000-0000-0000-0000-000000000003', nombre: 'Admin', capacidades: ['ADMIN'] }

describe('router y guardas de experiencia', () => {
  it('valida retornos contextuales internos y rechaza rutas externas o privilegiadas', () => {
    const uuid = '11111111-1111-4111-8111-111111111111'
    expect(retornoValido('/perfil')).toBe('/perfil')
    expect(retornoValido('/explorador/ojo')).toBe('/explorador/ojo')
    expect(retornoValido('/unirse/AX7K2P9M')).toBe('/unirse/AX7K2P9M')
    expect(retornoValido(`/cursos/${uuid}/practica`)).toBe(`/cursos/${uuid}/practica`)
    expect(retornoValido(`/cursos/${uuid}/examen`)).toBe(`/cursos/${uuid}/examen`)
    expect(retornoValido(`/cursos/${uuid}/materiales`)).toBe('/catalogo')
    expect(retornoValido(`/cursos/${uuid}/fichas`)).toBe('/catalogo')
    expect(retornoValido(`/cursos/${uuid}/exploracion`)).toBe('/catalogo')
    expect(retornoValido(`/actividades/${uuid}`)).toBe(`/actividades/${uuid}`)

    expect(retornoValido('https://evil.example/phish')).toBe('/catalogo')
    expect(retornoValido('//evil.example')).toBe('/catalogo')
    expect(retornoValido('/admin')).toBe('/catalogo')
    expect(retornoValido('/docente/cursos')).toBe('/catalogo')
  })

  it('separa experiencia educativa, docente y administrativa sin mezclar espacios', () => {
    expect(clasificarRuta('/docente/cursos/nuevo').esRutaEspacioDocente).toBe(true)
    expect(resolverDestinoIncompatible('/docente/cursos/nuevo', clasificarRuta('/docente/cursos/nuevo'), docente, 'docente')).toBeNull()
    expect(resolverDestinoIncompatible('/catalogo', clasificarRuta('/catalogo'), null, null)).toBeNull()

    expect(resolverDestinoIncompatible('/', clasificarRuta('/'), estudiante, 'educativa')).toBe('/catalogo')
    expect(resolverDestinoIncompatible('/docente/cursos', clasificarRuta('/docente/cursos'), estudiante, 'educativa')).toBe('/catalogo')

    expect(resolverDestinoIncompatible('/catalogo', clasificarRuta('/catalogo'), docente, 'docente')).toBe('/docente')
    expect(resolverDestinoIncompatible('/explorador/ojo', clasificarRuta('/explorador/ojo'), estudiante, 'docente')).toBe('/docente/solicitud')

    expect(resolverDestinoIncompatible('/catalogo', clasificarRuta('/catalogo'), admin, 'educativa')).toBe('/admin')
    expect(resolverDestinoIncompatible('/admin/auditoria', clasificarRuta('/admin/auditoria'), admin, 'educativa')).toBeNull()
    expect(resolverDestinoIncompatible('/500', clasificarRuta('/500'), admin, 'educativa')).toBeNull()
    const vistaModelo = '/admin/catalogo/11111111-1111-4111-8111-111111111111/explorar'
    expect(clasificarRuta(vistaModelo).esRutaAdmin).toBe(true)
    expect(resolverDestinoIncompatible(vistaModelo, clasificarRuta(vistaModelo), admin, 'educativa')).toBeNull()
    expect(resolverDestinoIncompatible(vistaModelo, clasificarRuta(vistaModelo), estudiante, 'educativa')).toBeNull()
    expect(retornoValido(vistaModelo)).toBe('/catalogo')
  })
})

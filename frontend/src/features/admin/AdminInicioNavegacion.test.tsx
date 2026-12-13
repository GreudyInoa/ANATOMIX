import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AdminAuditoriaItem, AdminResumen, Sesion } from '../../lib/api'
import { PanelAdmin } from './AdminPanel'
import { AdminVistaGeneral, textoSolicitudesPendientes } from './AdminVistaGeneral'
import {
  agruparEventosPorFecha,
  esEventoAdministrativoRelevante,
  formatearEventoAdministrativo,
  seleccionarActividadAdministrativa,
} from './actividadAdministrativa'

const sesionAdmin: Sesion = {
  usuarioId: '00000000-0000-0000-0000-000000000003',
  nombre: 'Admin Demo',
  capacidades: ['ADMIN'],
}

function respuestaJson(data: unknown, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => data }
}

function paginaVacia() {
  return { items: [], page: 0, size: 5, totalElements: 0, totalPages: 0 }
}

function eventoBase(parcial: Partial<AdminAuditoriaItem>): AdminAuditoriaItem {
  return {
    id: '00000000-0000-4000-8000-000000000001',
    ocurridoEn: '2026-12-07T18:30:00Z',
    actorId: sesionAdmin.usuarioId,
    actorNombre: 'Admin Demo',
    actorSistema: null,
    accion: 'SOLICITUD_APROBADA',
    recursoTipo: 'SOLICITUD_DOCENTE',
    recursoId: '00000000-0000-4000-8000-000000000010',
    recursoNombre: 'Docente Demo · Liceo Nacional',
    estadoAnterior: 'PENDIENTE',
    estadoNuevo: 'APROBADA',
    observacion: 'Verificado',
    origenRegistro: 'AUDITORIA_ADMIN',
    ...parcial,
  }
}

const resumenBase: AdminResumen = {
  usuariosRegistrados: 39,
  docentesVigentes: 2,
  solicitudesPendientes: 1,
  solicitudesAprobadas: 1,
  solicitudesCorreccion: 0,
  solicitudesRechazadas: 0,
  actividadesGeneralesPublicadas: 1,
  actividadesGeneralesTotal: 2,
  videosPublicados: 1,
  videosTotal: 1,
  enPapelera: 0,
  actividadReciente: [],
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('Filtrado, agrupación cronológica e iconos de actividad administrativa', () => {
  it('excluye operaciones privadas de cursos y conserva máximo 5 eventos administrativos ordenados', () => {
    const eventoPrivado = eventoBase({
      id: 'priv-1',
      ocurridoEn: '2026-12-07T23:59:00Z',
      accion: 'ENVIADO_PAPELERA',
      recursoTipo: 'PAPELERA_CURSO',
      recursoNombre: 'Curso privado 1° Medio A',
      origenRegistro: 'AUDITORIA_PAPELERA_CURSO',
    })
    const eventosAdmin = Array.from({ length: 6 }, (_, i) =>
      eventoBase({
        id: `adm-${i + 1}`,
        ocurridoEn: `2026-12-0${i + 1}T12:00:00Z`,
        accion: i % 2 === 0 ? 'ACTIVIDAD_PUBLICADA' : 'VIDEO_PUBLICADO',
        recursoTipo: i % 2 === 0 ? 'ACTIVIDAD_GENERAL' : 'VIDEO_GENERAL',
        recursoNombre: `Recurso general ${i + 1}`,
      }),
    )

    expect(esEventoAdministrativoRelevante(eventoPrivado)).toBe(false)
    const seleccionados = seleccionarActividadAdministrativa([eventoPrivado, ...eventosAdmin])
    expect(seleccionados).toHaveLength(5)
    expect(seleccionados.some(e => e.recursoTipo === 'PAPELERA_CURSO')).toBe(false)
    expect(seleccionados[0].id).toBe('adm-6')
    expect(seleccionados[4].id).toBe('adm-2')
  })

  it('agrupa eventos del mismo día en America/Santiago y asigna iconos semánticos por tipo', () => {
    const eventos = [
      eventoBase({ id: '1', ocurridoEn: '2026-12-04T14:14:09Z', accion: 'VIDEO_CREADO', recursoTipo: 'VIDEO_GENERAL', recursoNombre: 'Video ojo' }),
      eventoBase({ id: '2', ocurridoEn: '2026-12-04T14:14:08Z', accion: 'ACTIVIDAD_PUBLICADA', recursoTipo: 'ACTIVIDAD_GENERAL', recursoNombre: 'Actividad ojo' }),
      eventoBase({ id: '3', ocurridoEn: '2026-12-04T14:14:07Z', accion: 'SOLICITUD_APROBADA', recursoTipo: 'SOLICITUD_DOCENTE', recursoNombre: 'María Pérez · Liceo Bicentenario' }),
      eventoBase({ id: '4', ocurridoEn: '2026-12-03T15:30:00Z', accion: 'VIDEO_ELIMINADO', recursoTipo: 'VIDEO_GENERAL', recursoNombre: 'Video antiguo' }),
      eventoBase({ id: '5', ocurridoEn: '2026-12-03T13:00:00Z', accion: 'ACTIVIDAD_RECUPERADA', recursoTipo: 'ACTIVIDAD_GENERAL', recursoNombre: 'Guía restaurada' }),
      eventoBase({ id: '6', ocurridoEn: '2026-12-02T16:00:00Z', accion: 'RECUPERACION_ADMIN', recursoTipo: 'CUENTA_ADMIN', recursoNombre: 'admin@demo.anatomix.cl' }),
    ].map(formatearEventoAdministrativo)

    expect(eventos[0].icono).toBe('video')
    expect(eventos[1].icono).toBe('publicacion')
    expect(eventos[2].icono).toBe('solicitud')
    expect(eventos[2].contexto).toBe('Liceo Bicentenario')
    expect(eventos[2].contexto).not.toContain('María Pérez')
    expect(eventos[3].icono).toBe('eliminacion')
    expect(eventos[4].icono).toBe('restauracion')
    expect(eventos[5].icono).toBe('seguridad')
    expect(eventos[0].horaEtiqueta).toBe('11:14 a. m.')

    const grupos = agruparEventosPorFecha(eventos)
    expect(grupos).toHaveLength(3)
    expect(grupos[0].fechaEtiqueta).toBe('04/12/2026')
    expect(grupos[0].eventos).toHaveLength(3)
    expect(grupos[1].fechaEtiqueta).toBe('03/12/2026')
    expect(grupos[1].eventos).toHaveLength(2)
    expect(grupos[2].fechaEtiqueta).toBe('02/12/2026')
    expect(grupos[2].eventos).toHaveLength(1)
  })
})

describe('AdminVistaGeneral (Inicio administrativo 079.9.8)', () => {
  it('conserva cuatro indicadores reales y abre los cuatro accesos rápidos', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/api/admin/resumen') return respuestaJson(resumenBase)
      throw new Error(`Ruta inesperada: ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    const ir = vi.fn()
    const onResumenCargado = vi.fn()
    render(<AdminVistaGeneral ir={ir} onResumenCargado={onResumenCargado} />)
    const barra = screen.getByLabelText('Indicadores de plataforma')
    await waitFor(() => expect(within(barra).getByText('39')).toBeDefined())
    expect(within(barra).getByText('2')).toBeDefined()
    expect(onResumenCargado).toHaveBeenCalledWith(1)
    expect(screen.getByRole('heading', { name: 'Accesos rápidos' })).toBeDefined()
    expect(screen.getByText('1 solicitud pendiente')).toBeDefined()
    expect(screen.queryByText('Actividad reciente')).toBeNull()
    expect(screen.queryByText('Ver auditoría →')).toBeNull()
    for (const [nombre, ruta] of [
      ['Revisar solicitudes docentes', '/admin/solicitudes?estado=PENDIENTE'],
      ['Crear actividad', '/admin/actividades/nueva'],
      ['Agregar video', '/admin/videos/nuevo'],
      ['Catálogo anatómico', '/admin/catalogo'],
    ]) {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(nombre) }))
      expect(ir).toHaveBeenLastCalledWith(ruta)
    }
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('muestra ceros auténticos y permite reintentar un error sin inventar cifras', async () => {
    let fallar = true
    vi.stubGlobal('fetch', vi.fn(async () => fallar
      ? respuestaJson({ detail: 'Error temporal de conexión.' }, 503)
      : respuestaJson({ ...resumenBase, usuariosRegistrados: 0, docentesVigentes: 0, actividadesGeneralesPublicadas: 0, videosPublicados: 0, solicitudesPendientes: 0 })))
    render(<AdminVistaGeneral ir={vi.fn()} />)
    expect(await screen.findByText('Error temporal de conexión.')).toBeDefined()
    expect(within(screen.getByLabelText('Indicadores de plataforma')).getAllByText('—')).toHaveLength(4)
    fallar = false
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    await waitFor(() => expect(within(screen.getByLabelText('Indicadores de plataforma')).getAllByText('0')).toHaveLength(4))
    expect(screen.getByText('Sin solicitudes pendientes')).toBeDefined()
  })

  it('usa el plural correcto para varias solicitudes pendientes', () => {
    expect(textoSolicitudesPendientes(3)).toBe('3 solicitudes pendientes')
  })
})
describe('PanelAdmin (navegación lateral sin encabezados de grupo y con divisores)', () => {
  it('organiza los tres grupos separados por divisores, sin CONTENIDOS, oculta el contador en cero y marca la ruta activa', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === '/api/admin/solicitudes-docente/resumen') {
        return respuestaJson({ pendientes: 0, aprobadas: 2, correccionSolicitada: 0, rechazadas: 0 })
      }
      return respuestaJson(paginaVacia())
    }))

    render(
      <PanelAdmin
        ruta="/admin/auditoria"
        sesion={sesionAdmin}
        ir={vi.fn()}
        salir={vi.fn()}
        actualizarSesion={vi.fn()}
      />,
    )

    const lateral = screen.getByLabelText('Navegación administrativa')
    expect(within(lateral).queryByText('Principal')).toBeNull()
    expect(within(lateral).queryByText('Contenidos')).toBeNull()
    expect(within(lateral).queryByText('Contenidos generales')).toBeNull()
    expect(within(lateral).queryByText('Consulta y trazabilidad')).toBeNull()
    expect(within(lateral).queryByText('Vista general')).toBeNull()
    expect(lateral.querySelectorAll('hr.adminNavDivisor')).toHaveLength(2)

    const botones = within(lateral).getAllByRole('button')
    expect(botones.map(b => b.textContent?.trim())).toEqual([
      'Inicio',
      'Solicitudes docentes',
      'Usuarios',
      'Actividades educativas',
      'Videos educativos',
      'Catálogo anatómico',
      'Papelera',
      'Auditoría',
    ])

    expect(within(lateral).getByRole('button', { name: 'Auditoría' }).getAttribute('aria-current')).toBe('page')
    expect(within(lateral).getByRole('button', { name: 'Inicio' }).getAttribute('aria-current')).toBeNull()
    await waitFor(() => expect(within(lateral).queryByLabelText(/pendientes/i)).toBeNull())
  })

  it('muestra el contador dinámico junto a Solicitudes docentes cuando hay pendientes', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === '/api/admin/solicitudes-docente/resumen') {
        return respuestaJson({ pendientes: 1, aprobadas: 1, correccionSolicitada: 0, rechazadas: 0 })
      }
      if (url === '/api/admin/resumen') {
        return respuestaJson(resumenBase)
      }
      if (url.startsWith('/api/admin/auditoria?')) return respuestaJson(paginaVacia())
      throw new Error(`Ruta inesperada: ${url}`)
    }))

    render(
      <PanelAdmin
        ruta="/admin"
        sesion={sesionAdmin}
        ir={vi.fn()}
        salir={vi.fn()}
        actualizarSesion={vi.fn()}
      />,
    )

    const lateral = screen.getByLabelText('Navegación administrativa')
    expect(within(lateral).getByRole('button', { name: 'Inicio' }).getAttribute('aria-current')).toBe('page')
    const badge = await within(lateral).findByLabelText('1 pendientes')
    expect(badge.textContent).toBe('1')
  })
})

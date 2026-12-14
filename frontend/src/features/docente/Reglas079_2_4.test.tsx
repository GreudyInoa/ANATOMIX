import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { borrarCsrf, type Actividad, type PracticaCurso } from '../../lib/api'
import { VisorRecurso } from '../../components/VisorRecurso'
import { BibliotecaActividades } from './BibliotecaActividades'
import { PasoPracticas } from './PracticasCurso'
import { RespuestaPreguntaInteractiva } from './preguntas/RespuestaPreguntaInteractiva'
import { evaluarVistaPreviaLocal } from './preguntas/motorPreguntas'
import { VistaResultadoCompacto } from '../evaluaciones/VistaResultadoCompacto'
import type { ItemCatalogo } from './AnatomiaCurso'

const respuesta = (datos: unknown) => ({ ok: true, status: 200, json: async () => datos })

const itemOjo: ItemCatalogo = {
  clave: 'ojo',
  modeloId: 'ojo',
  nombre: 'Ojo humano',
  slug: 'ojo',
  sistema: 'Sistema sensorial',
  imagen: '/ojo.webp',
  disponible: true,
  estructuras: [{ id: 'iris', meshKey: 'iris', nombre: 'Iris', orden: 0 }],
}

const practicaDosPreguntas: PracticaCurso = {
  id: 'prac-1',
  cursoId: 'curso-1',
  titulo: 'Explorando el ojo',
  descripcion: 'Práctica de repaso',
  tipoPractica: 'QUIZ',
  modo: 'PRIVADA_CURSO',
  estado: 'BORRADOR',
  orden: 0,
  version: 1,
  modeloId: 'ojo',
  modeloNombre: 'Ojo humano',
  modeloSlug: 'ojo',
  estructuras: [],
  cantidadPreguntas: 2,
  preguntasObjetivo: 2,
  exclusivaDelCurso: true,
  compartida: false,
  cantidadCursosVinculados: 1,
  tieneIntentos: false,
  puedeEditar: true,
  puedeEliminar: true,
  creadoEn: '2026-12-01T00:00:00Z',
  actualizadoEn: '2026-12-01T00:00:00Z',
  agregadoEn: '2026-12-01T00:00:00Z',
  preguntas: [
    {
      id: 'p1',
      tipo: 'VERDADERO_FALSO',
      enunciado: 'Pregunta 1',
      explicacion: 'Exp 1',
      puntos: 1,
      orden: 0,
      seleccionMultiple: false,
      opciones: [
        { id: 'o1', texto: 'Verdadero', orden: 0, correcta: true },
        { id: 'o2', texto: 'Falso', orden: 1, correcta: false },
      ],
    },
    {
      id: 'p2',
      tipo: 'VERDADERO_FALSO',
      enunciado: 'Pregunta 2',
      explicacion: 'Exp 2',
      puntos: 1,
      orden: 1,
      seleccionMultiple: false,
      opciones: [
        { id: 'o3', texto: 'Verdadero', orden: 0, correcta: true },
        { id: 'o4', texto: 'Falso', orden: 1, correcta: false },
      ],
    },
  ],
}

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
})

afterEach(() => {
  cleanup()
  borrarCsrf()
  vi.unstubAllGlobals()
})

it('elimina la opción Eliminar práctica del editor y no borra preguntas al reducir el objetivo', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.startsWith('/api/docente/cursos/curso-1/practicas?')) {
      return respuesta({ items: [practicaDosPreguntas], page: 0, size: 20, totalElements: 1, totalPages: 1 })
    }
    if (url === '/api/docente/cursos/curso-1/practicas/prac-1') {
      return respuesta(practicaDosPreguntas)
    }
    throw new Error(`Ruta inesperada: ${url}`)
  }))

  render(
    <PasoPracticas
      cursoId="curso-1"
      reglaEducativaNueva
      reglaPorModelo
      selecciones={[{ modeloId: 'ojo', estructuraIds: [] }]}
      itemsCatalogo={[itemOjo]}
      onCambioResumen={vi.fn()}
      onCambioSucio={vi.fn()}
    />,
  )

  fireEvent.click(await screen.findByRole('button', { name: 'Más acciones para Explorando el ojo' }))
  expect(screen.getByRole('menuitem', { name: 'Previsualizar' })).toBeDefined()
  expect(screen.getByRole('menuitem', { name: 'Retirar del curso' })).toBeDefined()
  expect(screen.queryByRole('menuitem', { name: /Eliminar práctica/i })).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: 'Editar Explorando el ojo' }))
  const inputObjetivo = await screen.findByLabelText(/Cantidad de preguntas/i)
  fireEvent.change(inputObjetivo, { target: { value: '1' } })

  expect(screen.getByText(/No se eliminarán automáticamente/i)).toBeDefined()
  expect(screen.getByText('Pregunta 1')).toBeDefined()
  expect(screen.getByText('Pregunta 2')).toBeDefined()
})

it('muestra modal con cursos asociados (incluyendo papelera) al intentar eliminar una actividad vinculada', async () => {
  const actVinculada: Actividad = {
    id: 'act-1',
    titulo: 'Explorando el ojo humano',
    descripcion: 'Repaso completo',
    estado: 'BORRADOR',
    tipoPractica: 'QUIZ',
    modo: 'PRIVADA_CURSO',
    unidadId: 'u-ojo',
    modeloId: 'ojo',
    modeloNombre: 'Ojo humano',
    cantidadPreguntas: 20,
    cantidadCursosVinculados: 1,
    tieneIntentos: false,
    puedeEditar: true,
    puedeEliminar: false,
    docenteId: 'doc-1',
    version: 1,
    preguntas: [],
  }
  const deleteSpy = vi.fn()
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === 'DELETE') {
      deleteSpy(url)
      return respuesta(null)
    }
    if (url === '/api/docente/catalogo-anatomia') return respuesta({ unidades: [] })
    if (url.startsWith('/api/docente/actividades?')) {
      return respuesta({ items: [actVinculada], page: 0, size: 12, totalElements: 1, totalPages: 1 })
    }
    if (url === '/api/docente/actividades/act-1/cursos-asociados') {
      return respuesta({
        totalCursos: 2,
        cursosNoVisibles: 0,
        conResultados: false,
        cursos: [
          { id: 'c1', nombre: 'Anatomía del ojo', estado: 'BORRADOR' },
          { id: 'c2', nombre: 'Curso archivado', estado: 'ELIMINADO' },
        ],
      })
    }
    throw new Error(`Ruta inesperada: ${url}`)
  }))

  render(<BibliotecaActividades />)
  fireEvent.click(await screen.findByRole('button', { name: 'Eliminar Explorando el ojo humano' }))

  expect(await screen.findByText('Actividad en uso')).toBeDefined()
  expect(screen.getByText('Anatomía del ojo')).toBeDefined()
  expect(screen.getByText('Curso archivado')).toBeDefined()
  expect(screen.getByText('En papelera')).toBeDefined()
  expect(screen.getByText(/Retira primero la actividad de los cursos asociados/i)).toBeDefined()
  await waitFor(() => expect(deleteSpy).not.toHaveBeenCalled())
})

it('genera instrucciones automáticas, limita selecciones y muestra retroalimentación parcial', () => {
  const opciones = [
    { clave: 'a', texto: 'Córnea', correcta: true },
    { clave: 'b', texto: 'Cristalino', correcta: true },
    { clave: 'c', texto: 'Retina', correcta: true },
    { clave: 'd', texto: 'Tímpano', correcta: false },
  ]
  const parcial = evaluarVistaPreviaLocal(opciones, ['a'], 2, true)
  expect(parcial.correcta).toBe(false)
  expect(parcial.parcial).toBe(true)
  expect(parcial.puntosObtenidos).toBe(0.67)

  const onChange = vi.fn()
  render(
    <RespuestaPreguntaInteractiva
      idGrupo="q-mult"
      tipo="ALTERNATIVAS"
      enunciado="Selecciona estructuras del ojo"
      puntos={2}
      seleccionMultiple
      cantidadRespuestasCorrectas={3}
      opciones={opciones}
      seleccionadas={['a']}
      onCambiarSeleccion={onChange}
      resultado={parcial}
      explicacion="Las tres pertenecen al ojo humano."
    />,
  )

  expect(screen.getByText('Selecciona 3 respuestas')).toBeDefined()
  expect(screen.getByText('1/3 seleccionadas')).toBeDefined()
  expect(screen.getByText('Respuesta parcialmente correcta')).toBeDefined()
  expect(screen.getByText('1/3')).toBeDefined()
  expect(screen.getByText('0,67/2 pts')).toBeDefined()
  expect(screen.getByText('Las tres pertenecen al ojo humano.')).toBeDefined()
})

it('distingue parcialmente correcta en VistaResultadoCompacto y oculta soluciones si no corresponde', () => {
  render(
    <VistaResultadoCompacto
      ariaLabel="Resultado"
      etiquetaMiga="Curso"
      migaActual="Resultado"
      onVolverMiga={vi.fn()}
      tituloPrincipal="Resultado del examen"
      subtituloContexto="Examen final"
      fechaEntregaTexto="06-12-2026"
      numeroIntento={1}
      estadoEtiqueta="No aprobado"
      tono="error"
      porcentaje={34}
      puntajeObtenido={0.67}
      puntajeMaximo={2}
      aprobado={false}
      totalPreguntas={1}
      correctas={0}
      parciales={1}
      incorrectas={0}
      sinResponder={0}
      mostrarSoluciones={false}
      acciones={<button type="button">Volver</button>}
      preguntas={[
        {
          id: 'p1',
          numero: 1,
          enunciado: 'Pregunta múltiple',
          correcta: false,
          sinResponder: false,
          puntosObtenidos: 0.67,
          puntosMaximos: 2,
          respuestasEstudiante: ['Córnea'],
          respuestasCorrectas: [],
          explicacion: null,
        },
      ]}
    />,
  )

  expect(screen.getByText('Parcialmente correcta')).toBeDefined()
  expect(screen.getAllByText('0,67 / 2 pts').length).toBeGreaterThanOrEqual(2)
  expect(screen.getByText('Pregunta múltiple')).toBeDefined()
  expect(screen.getByText(/permanecen protegidas/i)).toBeDefined()
})

it('reproduce YouTube integrado con alternativa externa y muestra solo título en la cabecera de VisorRecurso', () => {
  render(
    <VisorRecurso
      recurso={{
        subtipo: 'VIDEO_YOUTUBE',
        titulo: 'Anatomía del ojo en 3D',
        descripcion: 'Descripción educativa persistida',
        mimeType: null,
        youtubeVideoId: 'dQw4w9WgXcQ',
        urlExterna: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      }}
      urlArchivo={null}
      urlDescarga={null}
      onCerrar={vi.fn()}
    />,
  )

  expect(screen.getByRole('heading', { name: 'Anatomía del ojo en 3D' })).toBeDefined()
  expect(screen.queryByText('Descripción educativa persistida')).toBeNull()
  const iframe = screen.getByTitle('Anatomía del ojo en 3D') as HTMLIFrameElement
  expect(iframe.src).toContain('youtube-nocookie.com/embed/dQw4w9WgXcQ')
  const enlace = screen.getByRole('link', { name: /Abrir en YouTube/i }) as HTMLAnchorElement
  expect(enlace.href).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ')
})

it('prepara un video local con reproductor HTML5 sin descargarlo por fetch', () => {
  const fetchSpy = vi.spyOn(globalThis, 'fetch')
  render(<VisorRecurso
    recurso={{ subtipo: 'VIDEO_LOCAL', titulo: 'Video local', descripcion: '', mimeType: 'video/mp4', youtubeVideoId: null, urlExterna: null }}
    urlArchivo="/api/videos/123/archivo"
    urlDescarga={null}
    onCerrar={vi.fn()}
  />)
  const reproductor = document.querySelector('video') as HTMLVideoElement
  expect(reproductor.src).toContain('/api/videos/123/archivo')
  expect(reproductor.controls).toBe(true)
  expect(reproductor.preload).toBe('metadata')
  expect(fetchSpy).not.toHaveBeenCalled()
  fetchSpy.mockRestore()
})

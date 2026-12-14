import { useEffect, useState } from 'react'
import { api, type Actividad, type Pagina } from '../../lib/api'
import { textoError } from '../../lib/errores'
import '../estudiantes/invitacion-estudiante.css'
import './evaluaciones.css'

const ETIQUETA_TIPO: Record<string, string> = {
  QUIZ: 'Quiz',
  VERDADERO_FALSO: 'Verdadero o falso',
  MIXTA: 'Mixta',
}

export function ActividadesGenerales({ ir }: { ir: (destino: string) => void }) {
  const [busqueda, setBusqueda] = useState('')
  const [busquedaAplicada, setBusquedaAplicada] = useState('')
  const [numero, setNumero] = useState(0)
  const [pagina, setPagina] = useState<Pagina<Actividad> | null>(null)
  const [claveCargada, setClaveCargada] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    const t = setTimeout(() => {
      setBusquedaAplicada(busqueda.trim())
      setNumero(0)
    }, 260)
    return () => clearTimeout(t)
  }, [busqueda])

  const params = new URLSearchParams({ page: String(numero), size: '9' })
  if (busquedaAplicada) params.set('q', busquedaAplicada)
  const consulta = params.toString()
  const cargando = claveCargada !== consulta

  useEffect(() => {
    let vigente = true
    api<Pagina<Actividad>>(`/api/actividades/publicadas?${consulta}`)
      .then(datos => { if (vigente) { setError(''); setPagina(datos) } })
      .catch(fallo => { if (vigente) setError(textoError(fallo, 'No se pudieron cargar las actividades.')) })
      .finally(() => { if (vigente) setClaveCargada(consulta) })
    return () => { vigente = false }
  }, [consulta])

  return <section className="estContenedor" aria-label="Actividades educativas generales">
    <header className="estEncabezado">
      <div className="estEncabezadoIzq">
        <span className="estBarraAcento" aria-hidden="true" />
        <div>
          <h1>Actividades educativas</h1>
          <p>Refuerza lo explorado en el modelo 3D con actividades abiertas para estudiantes autenticados.</p>
        </div>
      </div>
      <div className="estEncabezadoAcciones">
        <button type="button" className="estBtnSecundario" onClick={() => ir('/explorador/ojo')}>
          ← Volver al explorador 3D
        </button>
      </div>
    </header>

    <div className="estBarraFiltros">
      <div className="estCampoConIcono estBuscadorCursos">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <line x1="20" y1="20" x2="16.65" y2="16.65" />
        </svg>
        <input
          type="search"
          className="estInput"
          aria-label="Buscar actividades educativas"
          value={busqueda}
          onChange={e => setBusqueda(e.target.value)}
          placeholder="Buscar actividad por título…"
        />
        {busqueda && (
          <button type="button" className="estLimpiarInput" aria-label="Limpiar búsqueda" onClick={() => setBusqueda('')}>×</button>
        )}
      </div>
      <span className="estBadgeCian">Actividades generales · Ojo humano</span>
    </div>

    {error && <div className="estCard estCardError" role="alert"><p>{error}</p></div>}
    {cargando && !pagina && <div className="estCard estEstadoCarga" role="status">Cargando actividades educativas…</div>}

    {pagina && pagina.items.length === 0 && !cargando && (
      <article className="estCard estEstadoVacio compact">
        <h2>{busquedaAplicada ? 'No hay actividades que coincidan' : 'Aún no hay actividades generales publicadas'}</h2>
        <p>
          {busquedaAplicada
            ? 'Prueba con otro término de búsqueda.'
            : 'También puedes revisar las prácticas asignadas dentro de tus cursos privados.'}
        </p>
        <div className="estAccionesCentradas">
          {busquedaAplicada ? (
            <button type="button" className="estBtnSecundario" onClick={() => { setBusqueda(''); setBusquedaAplicada('') }}>
              Limpiar búsqueda
            </button>
          ) : (
            <button type="button" className="estBtnPrimario" onClick={() => ir('/mis-cursos')}>
              Ir a Mis cursos privados
            </button>
          )}
        </div>
      </article>
    )}

    {pagina && pagina.items.length > 0 && (
      <ul className="evalGridActividades">
        {pagina.items.map(act => (
          <li key={act.id} className="estCard evalActCard">
            <div className="estBadgesFila">
              <span className="estBadgeVioleta">{ETIQUETA_TIPO[act.tipoPractica ?? 'QUIZ'] ?? 'Actividad'}</span>
              {act.cantidadPreguntas != null && (
                <span className="estBadgeNeutro">
                  {act.cantidadPreguntas} {act.cantidadPreguntas === 1 ? 'pregunta' : 'preguntas'}
                </span>
              )}
            </div>
            <h2>{act.titulo}</h2>
            {act.descripcion && <p className="evalActDesc">{act.descripcion}</p>}
            <div className="evalActPie">
              <button
                type="button"
                className="estBtnPrimario estBtnAncho"
                onClick={() => ir(`/actividades/${act.id}`)}
              >
                Abrir actividad →
              </button>
            </div>
          </li>
        ))}
      </ul>
    )}

    {pagina && pagina.totalPages > 1 && (
      <nav className="estPaginador" aria-label="Paginación de actividades">
        <button type="button" className="estBtnSecundario" disabled={pagina.page === 0} onClick={() => setNumero(pagina.page - 1)}>
          Anterior
        </button>
        <span>Página {pagina.page + 1} de {pagina.totalPages}</span>
        <button type="button" className="estBtnSecundario" disabled={pagina.page + 1 >= pagina.totalPages} onClick={() => setNumero(pagina.page + 1)}>
          Siguiente
        </button>
      </nav>
    )}
  </section>
}

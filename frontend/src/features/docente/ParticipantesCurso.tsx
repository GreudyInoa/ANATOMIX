import { useEffect, useState } from 'react'
import { api, type InvitacionCurso, type Pagina, type ParticipanteCurso } from '../../lib/api'
import { textoError } from '../../lib/errores'
import { formatearFechaCorta, formatearFechaHora } from '../../lib/formato'
import './invitar-curso.css'

export function ParticipantesCurso({ cursoId, ir }: { cursoId: string; ir: (destino: string) => void }) {
  const [cursoNombre, setCursoNombre] = useState('')
  const [cursoPublicado, setCursoPublicado] = useState(false)
  const [q, setQ] = useState('')
  const [orden, setOrden] = useState('inscritoEn,desc')
  const [numero, setNumero] = useState(0)
  const [pagina, setPagina] = useState<Pagina<ParticipanteCurso> | null>(null)
  const [error, setError] = useState('')
  const [claveCargada, setClaveCargada] = useState('')

  useEffect(() => {
    let vigente = true
    api<InvitacionCurso>(`/api/docente/cursos/${cursoId}/invitacion`)
      .then(datos => {
        if (!vigente) return
        setCursoNombre(datos.cursoNombre)
        setCursoPublicado(datos.cursoEstado === 'PUBLICADO')
      })
      .catch(() => undefined)
    return () => { vigente = false }
  }, [cursoId])

  const params = new URLSearchParams({ page: String(numero), size: '12', sort: orden })
  if (q.trim()) params.set('q', q.trim())
  const consulta = params.toString()
  const claveConsulta = `${cursoId}|${consulta}`
  const cargando = claveCargada !== claveConsulta

  useEffect(() => {
    let vigente = true
    const temporizador = setTimeout(() => {
      api<Pagina<ParticipanteCurso>>(`/api/docente/cursos/${cursoId}/participantes?${consulta}`)
        .then(datos => {
          if (!vigente) return
          setError('')
          setPagina(datos)
        })
        .catch(fallo => { if (vigente) setError(textoError(fallo)) })
        .finally(() => { if (vigente) setClaveCargada(claveConsulta) })
    }, q ? 220 : 0)
    return () => { vigente = false; clearTimeout(temporizador) }
  }, [cursoId, consulta, claveConsulta, q])

  const total = pagina?.totalElements ?? 0

  return <section className="invitarVista" aria-label="Participantes del curso">
    <header className="invitarEncabezado participantesEncabezado">
      <div className="participantesTituloGrupo">
        <span className="invitarIndicador" aria-hidden="true" />
        <div>
          <div className="participantesTituloFila">
            <h1>Participantes</h1>
            {pagina && (
              <span className="invitarContadorPildora">
                {total} {total === 1 ? 'inscrito' : 'inscritos'}
              </span>
            )}
          </div>
          {cursoNombre && <p>{cursoNombre}</p>}
        </div>
      </div>
      <div className="participantesAccionesTop">
        <button
          type="button"
          className="invitarBotonSecundario"
          onClick={() => ir(cursoPublicado ? `/docente/cursos/${cursoId}/invitar` : '/docente/cursos')}
        >
          ← Volver
        </button>
        {cursoPublicado && (
          <button
            type="button"
            className="invitarBotonCopiar"
            onClick={() => ir(`/docente/cursos/${cursoId}/invitar`)}
          >
            Invitar estudiantes
          </button>
        )}
      </div>
    </header>

    <div className="participantesFiltros">
      <label className="participantesCampoBuscar">
        <span>Buscar participante</span>
        <input
          type="search"
          value={q}
          onChange={e => { setQ(e.target.value); setNumero(0) }}
          placeholder="Buscar por nombre o correo..."
        />
      </label>
      <label className="participantesCampoOrden">
        <span>Ordenar por</span>
        <select value={orden} onChange={e => { setOrden(e.target.value); setNumero(0) }}>
          <option value="inscritoEn,desc">Más recientes</option>
          <option value="nombre,asc">Nombre A–Z</option>
        </select>
      </label>
    </div>

    {error && <p className="docenteAlerta invitarError" role="alert">{error}</p>}
    {cargando && !pagina && <p className="docenteCarga" role="status">Cargando participantes…</p>}

    {pagina && pagina.items.length === 0 && (
      <article className="invitarTarjeta participantesVacio">
        <h2>{q.trim() ? 'Sin coincidencias' : 'Aún no hay estudiantes inscritos'}</h2>
        <p>{q.trim() ? 'Ningún participante coincide con tu búsqueda.' : 'Cuando tus estudiantes confirmen su inscripción con el código o enlace del curso aparecerán en esta lista.'}</p>
        {!q.trim() && cursoPublicado && (
          <button type="button" className="invitarBotonParticipantes" onClick={() => ir(`/docente/cursos/${cursoId}/invitar`)}>
            Ver invitación del curso
          </button>
        )}
      </article>
    )}

    {pagina && pagina.items.length > 0 && (
      <div className="participantesTablaContenedor">
        <table className="participantesTabla">
          <thead>
            <tr>
              <th>Estudiante</th>
              <th>Correo</th>
              <th>Fecha de inscripción</th>
            </tr>
          </thead>
          <tbody>
            {pagina.items.map(p => (
              <tr key={p.inscripcionId}>
                <td className="participantesNombre">{p.nombre}</td>
                <td className="participantesCorreo">{p.email}</td>
                <td className="participantesFecha" title={formatearFechaHora(p.inscritoEn)}>
                  {formatearFechaCorta(p.inscritoEn)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}

    {pagina && pagina.totalPages > 1 && (
      <nav className="cursosPaginas" aria-label="Paginación de participantes">
        <button type="button" className="invitarBotonSecundario" disabled={pagina.page === 0} onClick={() => setNumero(pagina.page - 1)}>Anterior</button>
        <span className="participantesPaginaTexto">Página {pagina.page + 1} de {pagina.totalPages}</span>
        <button type="button" className="invitarBotonSecundario" disabled={pagina.page + 1 >= pagina.totalPages} onClick={() => setNumero(pagina.page + 1)}>Siguiente</button>
      </nav>
    )}
  </section>
}

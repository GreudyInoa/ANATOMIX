import { useEffect, useState } from 'react'
import { api, type InvitacionCurso, type Pagina, type ParticipanteCurso } from '../../lib/api'
import './invitar-curso.css'

const textoError = (error: unknown) => error instanceof Error ? error.message : 'No se pudo completar la operación.'
const fecha = (valor: string) => new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Santiago' }).format(new Date(valor))

export function ParticipantesCurso({ cursoId, ir }: { cursoId: string; ir: (destino: string) => void }) {
  const [cursoNombre, setCursoNombre] = useState('Curso')
  const [cursoPublicado, setCursoPublicado] = useState(false)
  const [q, setQ] = useState('')
  const [orden, setOrden] = useState('inscritoEn,desc')
  const [numero, setNumero] = useState(0)
  const [pagina, setPagina] = useState<Pagina<ParticipanteCurso> | null>(null)
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(true)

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

  useEffect(() => {
    let vigente = true
    setCargando(true)
    const params = new URLSearchParams({ page: String(numero), size: '12', sort: orden })
    if (q.trim()) params.set('q', q.trim())
    const temporizador = setTimeout(() => {
      api<Pagina<ParticipanteCurso>>(`/api/docente/cursos/${cursoId}/participantes?${params}`)
        .then(datos => {
          if (!vigente) return
          setError('')
          setPagina(datos)
        })
        .catch(fallo => { if (vigente) setError(textoError(fallo)) })
        .finally(() => { if (vigente) setCargando(false) })
    }, q ? 220 : 0)
    return () => { vigente = false; clearTimeout(temporizador) }
  }, [cursoId, q, orden, numero])

  const total = pagina?.totalElements ?? 0

  return <section className="invitarVista" aria-label="Participantes del curso">
    <nav className="invitarMigas" aria-label="Ubicación">
      <button type="button" className="invitarMigaVolver" onClick={() => ir('/docente/cursos')}>
        <span aria-hidden="true">‹</span> Mis cursos
      </button>
      <span className="invitarMigaSep" aria-hidden="true">/</span>
      <button type="button" className="invitarMigaVolver" onClick={() => ir(`/docente/cursos/${cursoId}/invitar`)}>
        {cursoNombre}
      </button>
      <span className="invitarMigaSep" aria-hidden="true">/</span>
      <span className="invitarMigaActual">Participantes</span>
    </nav>

    <header className="invitarEncabezado participantesEncabezado">
      <div className="participantesTituloGrupo">
        <span className="invitarIndicador" aria-hidden="true" />
        <div>
          <h1>Participantes</h1>
          <p>Estudiantes con inscripción activa en {cursoNombre}.</p>
        </div>
      </div>
      <div className="participantesAccionesTop">
        <span className="invitarContadorPildora">{total} {total === 1 ? 'inscrito' : 'inscritos'}</span>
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
          placeholder="Nombre o correo electrónico"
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
              <th>Estado</th>
              <th>Fecha de inscripción</th>
            </tr>
          </thead>
          <tbody>
            {pagina.items.map(p => (
              <tr key={p.inscripcionId}>
                <td className="participantesNombre">{p.nombre}</td>
                <td className="participantesCorreo">{p.email}</td>
                <td><span className="invitarEstadoPildora activa">Activa</span></td>
                <td className="participantesFecha">{fecha(p.inscritoEn)}</td>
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

    <div className="invitarPie participantesPie">
      <button type="button" className="invitarBotonVolver" onClick={() => ir(`/docente/cursos/${cursoId}/invitar`)}>
        <span aria-hidden="true">←</span> Volver a Invitar estudiantes
      </button>
      <button type="button" className="invitarBotonVolver" onClick={() => ir('/docente/cursos')}>
        Volver a Mis cursos
      </button>
    </div>
  </section>
}

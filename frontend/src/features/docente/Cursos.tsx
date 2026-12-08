import { useCallback, useEffect, useRef, useState } from 'react'
import { api, ApiError, type Curso, type Pagina } from '../../lib/api'
import { textoError } from '../../lib/errores'
import { useNotificaciones } from '../../components/Notificaciones'
import iconoCursos from '../../assets/docente/cursos.svg'
import iconoCandado from '../../assets/docente/candado.svg'
import { FlujoCurso } from './FlujoCurso'
import { EncabezadoDocente, EstadoCurso, IconoCurso } from './DocenteUI'
import { motivoBloqueoBorrador, motivoBloqueoEliminacion } from './proteccionCurso'
import './cursos.css'
import './invitar-curso.css'
import './cursos-079.css'
import './editor-curso-079.css'

const etiquetaInscritos = (n: number) => `${n} ${n === 1 ? 'estudiante' : 'estudiantes'}`

function MenuAccionesCurso({ curso, onCambiarEstado, onBloqueado, onEliminar }: {
  curso: Curso
  onCambiarEstado: () => void
  onBloqueado: (motivo: string) => void
  onEliminar: () => void
}) {
  const [abierto, setAbierto] = useState(false)
  const contenedor = useRef<HTMLDivElement>(null)
  const motivoBloqueo = curso.estado === 'BORRADOR' ? null : motivoBloqueoBorrador(curso)
  const motivoBloqueoEliminar = motivoBloqueoEliminacion(curso)

  useEffect(() => {
    if (!abierto) return
    const alClickFuera = (evento: MouseEvent) => {
      if (contenedor.current && !contenedor.current.contains(evento.target as Node)) setAbierto(false)
    }
    const alTecla = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') setAbierto(false)
    }
    document.addEventListener('mousedown', alClickFuera)
    document.addEventListener('keydown', alTecla)
    return () => {
      document.removeEventListener('mousedown', alClickFuera)
      document.removeEventListener('keydown', alTecla)
    }
  }, [abierto])

  return <div className="cursosMenuContenedor" ref={contenedor}>
    <button
      type="button"
      className="cursosMenuBoton"
      aria-label={`Más acciones para ${curso.nombre}`}
      aria-haspopup="menu"
      aria-expanded={abierto}
      onClick={() => setAbierto(v => !v)}
    >
      ⋯
    </button>
    {abierto && <div className="cursosMenuLista" role="menu">
      <button
        type="button"
        role="menuitem"
        className={motivoBloqueo ? 'cursosMenuBloqueado' : undefined}
        aria-disabled={motivoBloqueo ? 'true' : undefined}
        title={motivoBloqueo ?? undefined}
        onClick={() => {
          setAbierto(false)
          if (motivoBloqueo) {
            onBloqueado(motivoBloqueo)
            return
          }
          onCambiarEstado()
        }}
      >
        {curso.estado === 'BORRADOR' ? 'Publicar' : 'Volver a borrador'}
      </button>
      <button
        type="button"
        role="menuitem"
        className={motivoBloqueoEliminar ? 'cursosMenuBloqueado' : 'peligro'}
        aria-disabled={motivoBloqueoEliminar ? 'true' : undefined}
        title={motivoBloqueoEliminar ?? undefined}
        onClick={() => {
          setAbierto(false)
          if (motivoBloqueoEliminar) {
            onBloqueado(motivoBloqueoEliminar)
            return
          }
          onEliminar()
        }}
      >
        Eliminar
      </button>
    </div>}
  </div>
}

function Confirmacion({ titulo, texto, accion, abierto, onConfirmar, onCancelar }: { titulo: string; texto: string; accion: string; abierto: boolean; onConfirmar: () => void; onCancelar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialogo = ref.current
    if (!dialogo) return
    if (abierto && !dialogo.open) dialogo.showModal()
    if (!abierto && dialogo.open) dialogo.close()
  }, [abierto])
  return <dialog ref={ref} className="cursosDialogo editorCurso079 axDocModal" aria-labelledby="cursosDialogoTitulo" onCancel={evento => { evento.preventDefault(); onCancelar() }}>
    <div className="axDocModalTop">
      <span className="axDocModalIcono peligro" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 6h18" />
          <path d="M8 6V4h8v2" />
          <path d="M6.5 6 7.5 20h9l1-14" />
        </svg>
      </span>
      <button type="button" className="axDocModalCerrar" onClick={onCancelar} aria-label="Cerrar ventana">×</button>
    </div>
    <h2 id="cursosDialogoTitulo" className="axDocModalTitulo">{titulo}</h2>
    <p className="axDocModalMensaje">{texto}</p>
    <hr className="axDocModalDivisor" />
    <div className="axDocModalAcciones">
      <button type="button" className="docenteBoton secundario" onClick={onCancelar}>Cancelar</button>
      <button type="button" className="docenteBoton cursosPeligro" onClick={onConfirmar}>{accion}</button>
    </div>
  </dialog>
}

function Filtros({ q, setQ, estado, setEstado, orden, setOrden, ordenes, conEstado }: { q: string; setQ: (v: string) => void; estado: string; setEstado: (v: string) => void; orden: string; setOrden: (v: string) => void; ordenes: [string, string][]; conEstado: boolean }) {
  return <div className="cursosFiltros">
    <label className="cursosBuscar"><span>Buscar</span><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar curso..." /></label>
    {conEstado && <label><span>Estado</span><select className="axSelectControl" value={estado} onChange={e => setEstado(e.target.value)}><option value="">Todos</option><option value="BORRADOR">Borrador</option><option value="PUBLICADO">Publicado</option><option value="FINALIZADO">Finalizado</option></select></label>}
    <label><span>Orden</span><select className="axSelectControl" value={orden} onChange={e => setOrden(e.target.value)}>{ordenes.map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}</select></label>
  </div>
}

function Paginas({ pagina, cambiar }: { pagina: Pagina<unknown>; cambiar: (n: number) => void }) {
  if (pagina.totalPages <= 1) return null
  return <nav className="cursosPaginas" aria-label="Paginación">
    <button type="button" className="docenteBoton secundario" disabled={pagina.page === 0} onClick={() => cambiar(pagina.page - 1)}>Anterior</button>
    <span>Página {pagina.page + 1} de {pagina.totalPages}</span>
    <button type="button" className="docenteBoton secundario" disabled={pagina.page + 1 >= pagina.totalPages} onClick={() => cambiar(pagina.page + 1)}>Siguiente</button>
  </nav>
}

function useListadoCursos(base: string, ordenInicial: string) {
  const [q, setQ] = useState('')
  const [estado, setEstado] = useState('')
  const [orden, setOrden] = useState(ordenInicial)
  const [numero, setNumero] = useState(0)
  const [pagina, setPagina] = useState<Pagina<Curso> | null>(null)
  const [error, setError] = useState('')
  const [recarga, setRecarga] = useState(0)

  useEffect(() => {
    let vigente = true
    const params = new URLSearchParams({ page: String(numero), size: '8', sort: orden })
    if (q.trim()) params.set('q', q.trim())
    if (estado) params.set('estado', estado)
    const temporizador = setTimeout(() => {
      api<Pagina<Curso>>(`${base}?${params}`)
        .then(datos => {
          if (!vigente) return
          setError('')
          if (datos.totalPages > 0 && datos.page >= datos.totalPages) setNumero(datos.totalPages - 1)
          else setPagina(datos)
        })
        .catch(fallo => { if (vigente) setError(textoError(fallo)) })
    }, q ? 250 : 0)
    return () => { vigente = false; clearTimeout(temporizador) }
  }, [base, q, estado, orden, numero, recarga])

  const recargar = useCallback(() => setRecarga(v => v + 1), [])
  const cambiarQ = useCallback((valor: string) => { setQ(valor); setNumero(0) }, [])
  const cambiarEstado = useCallback((valor: string) => { setEstado(valor); setNumero(0) }, [])
  const cambiarOrden = useCallback((valor: string) => { setOrden(valor); setNumero(0) }, [])

  return {
    q,
    setQ: cambiarQ,
    estado,
    setEstado: cambiarEstado,
    orden,
    setOrden: cambiarOrden,
    setNumero,
    pagina,
    error,
    setError,
    recargar,
  }
}

export function Cursos({ crearAlEntrar = false, cursoInicial = null, onSalirEditor, onAbrirPapelera, onInvitar }: { crearAlEntrar?: boolean; cursoInicial?: Curso | null; onSalirEditor?: () => void; onAbrirPapelera?: () => void; onInvitar?: (cursoId: string) => void } = {}) {
  const { notificar } = useNotificaciones()
  const lista = useListadoCursos('/api/docente/cursos', 'actualizadoEn,desc')
  const [modo, setModo] = useState<{ tipo: 'lista' } | { tipo: 'formulario'; curso: Curso | null }>(
    cursoInicial ? { tipo: 'formulario', curso: cursoInicial } : crearAlEntrar ? { tipo: 'formulario', curso: null } : { tipo: 'lista' },
  )
  const [porEliminar, setPorEliminar] = useState<Curso | null>(null)
  async function cambiarEstado(curso: Curso) {
    const publicando = curso.estado === 'BORRADOR'
    try {
      await api<Curso>(`/api/docente/cursos/${curso.id}/estado`, {
        method: 'PATCH',
        body: JSON.stringify({ version: curso.version, estado: publicando ? 'PUBLICADO' : 'BORRADOR' }),
      })
      notificar({ tipo: 'exito', mensaje: publicando ? 'Curso publicado.' : 'Curso devuelto a borrador.' })
      lista.recargar()
    } catch (fallo) {
      const esRestriccion = fallo instanceof ApiError && (fallo.status === 409 || fallo.status === 400)
      const detalle = textoError(fallo)
      notificar({
        tipo: esRestriccion || publicando ? 'advertencia' : 'error',
        mensaje: publicando ? `No se puede publicar el curso. ${detalle}` : detalle,
      })
    }
  }
  async function eliminar() {
    const curso = porEliminar
    setPorEliminar(null)
    if (!curso) return
    try {
      await api(`/api/docente/cursos/${curso.id}?version=${curso.version}`, { method: 'DELETE' })
      notificar({ tipo: 'exito', mensaje: `${curso.nombre} se envió a la papelera.` })
      lista.recargar()
    } catch (fallo) {
      const esRestriccion = fallo instanceof ApiError && fallo.status === 409
      notificar({ tipo: esRestriccion ? 'advertencia' : 'error', mensaje: textoError(fallo) })
    }
  }
  if (modo.tipo === 'formulario') return <FlujoCurso key={modo.curso?.id ?? 'nuevo'} curso={modo.curso} cancelar={() => { onSalirEditor?.(); setModo({ tipo: 'lista' }); lista.recargar() }} guardado={texto => { notificar({ tipo: 'exito', mensaje: texto }); onSalirEditor?.(); setModo({ tipo: 'lista' }); lista.recargar() }} />
  const hayFiltros = Boolean(lista.q || lista.estado)
  return <section className="cursosVista" aria-label="Mis cursos">
    <EncabezadoDocente titulo="Cursos" descripcion="Organiza tus cursos y gestiona a tus estudiantes." accion={<div className="cursosCabeceraAcciones">
        {onAbrirPapelera && <button type="button" className="docenteBoton secundario cursosBotonPapelera" onClick={onAbrirPapelera}><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v6m4-6v6" strokeLinecap="round" strokeLinejoin="round" /></svg>Papelera</button>}
        <button type="button" className="docenteBoton cursosBotonCrear" onClick={() => setModo({ tipo: 'formulario', curso: null })}>Crear curso</button>
      </div>} />
    <Filtros q={lista.q} setQ={lista.setQ} estado={lista.estado} setEstado={lista.setEstado} orden={lista.orden} setOrden={lista.setOrden} conEstado ordenes={[['actualizadoEn,desc', 'Más recientes'], ['nombre,asc', 'Nombre A–Z'], ['creadoEn,asc', 'Más antiguos']]} />
    {lista.error && <p className="docenteAlerta" role="alert">{lista.error}</p>}
    {!lista.pagina && !lista.error && <p className="docenteCarga" role="status">Cargando cursos…</p>}
    {lista.pagina && lista.pagina.items.length === 0 && <article className={`docenteVacio cursosVacio${hayFiltros ? ' sinResultados' : ''}`}>
      <span className="cursosVacioIcono" aria-hidden="true"><img src={iconoCursos} alt="" /></span>
      <h2>{hayFiltros ? 'Sin resultados' : 'Aún no tienes cursos'}</h2>
      <p>{hayFiltros ? 'Ningún curso coincide con los filtros.' : 'Crea tu primer curso privado para empezar.'}</p>
    </article>}
    {lista.pagina && lista.pagina.items.length > 0 && <div className="doc079Tabla"><div className="doc079TablaCabecera"><span>Curso</span><span>Estado</span><span>Estudiantes</span><span>Acciones</span></div><ul className="cursosLista">
      {lista.pagina.items.map(curso => <li key={curso.id} className="cursosTarjeta">
        <div className="cursosTarjetaCuerpo"><IconoCurso /><div className="cursosTexto"><h2>{curso.nombre}</h2></div></div>
        <EstadoCurso estado={curso.estado} />
        <span className="doc079Inscritos">{etiquetaInscritos(curso.cantidadInscritos ?? 0)}</span>
        <div className="cursosAcciones">
          <button type="button" className="docenteBoton secundario" onClick={() => setModo({ tipo: 'formulario', curso })} aria-label={`Editar ${curso.nombre}`}>Editar</button>
          {curso.estado === 'PUBLICADO' && <button type="button" className="docenteBoton cursosBotonInvitar" onClick={() => onInvitar?.(curso.id)} aria-label={`Invitar estudiantes a ${curso.nombre}`}><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="9" cy="8" r="3" /><path d="M3 19v-2a6 6 0 0 1 12 0v2M18 8v6m-3-3h6" strokeLinecap="round" /></svg>Invitar estudiantes</button>}
          <MenuAccionesCurso
            curso={curso}
            onCambiarEstado={() => cambiarEstado(curso)}
            onBloqueado={motivo => notificar({ tipo: 'advertencia', mensaje: motivo })}
            onEliminar={() => setPorEliminar(curso)}
          />
        </div>
      </li>)}
    </ul></div>}
    {lista.pagina && <Paginas pagina={lista.pagina} cambiar={lista.setNumero} />}
    <Confirmacion abierto={!!porEliminar} titulo="Enviar a la papelera" texto={porEliminar ? `${porEliminar.nombre} dejará de aparecer en Mis cursos. Podrás restaurarlo como borrador desde la papelera.` : ''} accion="Enviar a la papelera" onConfirmar={eliminar} onCancelar={() => setPorEliminar(null)} />
  </section>
}

export function CursosBloqueado({ aprobadaSinRol, ir }: { aprobadaSinRol: boolean; ir: (destino: string) => void }) {
  return <section className="cursosVista" aria-label="Mis cursos">
    <header className="docenteTitulo cursosTitulo">
      <div className="cursosEncabezadoTexto">
        <span className="cursosIndicador" aria-hidden="true" />
        <div><h1>Mis cursos</h1><p>Cursos privados para organizar actividades y estudiantes.</p></div>
      </div>
      <div className="cursosCabeceraAcciones">
        <button type="button" className="docenteBoton cursosBotonBloqueado" disabled>
          <img src={iconoCandado} alt="" />
          <span>Crear curso</span>
        </button>
      </div>
    </header>
    <article className="docenteVacio cursosVacio cursosBloqueado">
      <span className="cursosVacioIcono" aria-hidden="true"><img src={iconoCandado} alt="" /></span>
      <h2>Aún no tienes acceso docente</h2>
      <p>{aprobadaSinRol
        ? 'Tu solicitud está aprobada, pero el rol DOCENTE todavía no está vigente en tu cuenta. Revisa el estado administrativo de tu acceso.'
        : 'Necesitas la aprobación administrativa de tu solicitud antes de utilizar esta herramienta.'}</p>
      <button type="button" className="docenteBoton cursosBotonSolicitud" onClick={() => ir('/docente/solicitud')}>Ir a Mi solicitud</button>
    </article>
  </section>
}

export { PapeleraCursos as Papelera } from './PapeleraCursos'

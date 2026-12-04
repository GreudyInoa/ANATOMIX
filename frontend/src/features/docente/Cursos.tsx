import { useCallback, useEffect, useRef, useState } from 'react'
import { api, type Curso, type Pagina } from '../../lib/api'
import { textoError } from '../../lib/errores'
import { formatearFechaCorta as fecha } from '../../lib/formato'
import iconoCursos from '../../assets/docente/cursos.svg'
import iconoCandado from '../../assets/docente/candado.svg'
import { FlujoCurso } from './FlujoCurso'
import './cursos.css'
import './invitar-curso.css'

const ETIQUETA = { BORRADOR: 'Borrador', PUBLICADO: 'Publicado', ELIMINADO: 'Eliminado' }
const etiquetaInscritos = (n: number) => `${n} ${n === 1 ? 'inscrito' : 'inscritos'}`

function MenuAccionesCurso({ curso, onVolverBorrador, onEliminar }: {
  curso: Curso
  onVolverBorrador: () => void
  onEliminar: () => void
}) {
  const [abierto, setAbierto] = useState(false)
  const contenedor = useRef<HTMLDivElement>(null)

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
      <button type="button" role="menuitem" onClick={() => { setAbierto(false); onVolverBorrador() }}>
        Volver a borrador
      </button>
      <button type="button" role="menuitem" className="peligro" onClick={() => { setAbierto(false); onEliminar() }}>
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
  return <dialog ref={ref} className="cursosDialogo" aria-labelledby="cursosDialogoTitulo" onCancel={evento => { evento.preventDefault(); onCancelar() }}>
    <h2 id="cursosDialogoTitulo">{titulo}</h2>
    <p>{texto}</p>
    <div className="cursosAcciones cursosDialogoAcciones">
      <button type="button" className="docenteBoton secundario" onClick={onCancelar}>Cancelar</button>
      <button type="button" className="docenteBoton cursosPeligro" onClick={onConfirmar}>{accion}</button>
    </div>
  </dialog>
}

function Filtros({ q, setQ, estado, setEstado, orden, setOrden, ordenes, conEstado }: { q: string; setQ: (v: string) => void; estado: string; setEstado: (v: string) => void; orden: string; setOrden: (v: string) => void; ordenes: [string, string][]; conEstado: boolean }) {
  return <div className="cursosFiltros">
    <label><span>Buscar</span><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Nombre o descripción" /></label>
    {conEstado && <label><span>Estado</span><select value={estado} onChange={e => setEstado(e.target.value)}><option value="">Todos</option><option value="BORRADOR">Borrador</option><option value="PUBLICADO">Publicado</option></select></label>}
    <label><span>Orden</span><select value={orden} onChange={e => setOrden(e.target.value)}>{ordenes.map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}</select></label>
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

export function Cursos({ onAbrirPapelera, onInvitar }: { onAbrirPapelera?: () => void; onInvitar?: (cursoId: string) => void } = {}) {
  const lista = useListadoCursos('/api/docente/cursos', 'actualizadoEn,desc')
  const [modo, setModo] = useState<{ tipo: 'lista' } | { tipo: 'formulario'; curso: Curso | null }>({ tipo: 'lista' })
  const [aviso, setAviso] = useState('')
  const [porEliminar, setPorEliminar] = useState<Curso | null>(null)
  async function cambiarEstado(curso: Curso) {
    setAviso(''); lista.setError('')
    try {
      await api<Curso>(`/api/docente/cursos/${curso.id}/estado`, { method: 'PATCH', body: JSON.stringify({ version: curso.version, estado: curso.estado === 'PUBLICADO' ? 'BORRADOR' : 'PUBLICADO' }) })
      setAviso(curso.estado === 'PUBLICADO' ? 'Curso devuelto a borrador.' : 'Curso publicado.')
    } catch (fallo) { lista.setError(textoError(fallo)) }
    lista.recargar()
  }
  async function eliminar() {
    const curso = porEliminar
    setPorEliminar(null)
    if (!curso) return
    setAviso(''); lista.setError('')
    try {
      await api(`/api/docente/cursos/${curso.id}?version=${curso.version}`, { method: 'DELETE' })
      setAviso(`«${curso.nombre}» se envió a la papelera.`)
    } catch (fallo) { lista.setError(textoError(fallo)) }
    lista.recargar()
  }
  if (modo.tipo === 'formulario') return <FlujoCurso key={modo.curso?.id ?? 'nuevo'} curso={modo.curso} cancelar={() => { setModo({ tipo: 'lista' }); lista.recargar() }} guardado={texto => { setAviso(texto); setModo({ tipo: 'lista' }); lista.recargar() }} />
  const hayFiltros = Boolean(lista.q || lista.estado)
  return <section className="cursosVista" aria-label="Mis cursos">
    <header className="docenteTitulo cursosTitulo">
      <div className="cursosEncabezadoTexto">
        <span className="cursosIndicador" aria-hidden="true" />
        <div><h1>Mis cursos</h1><p>Cursos privados para organizar actividades y estudiantes.</p></div>
      </div>
      <div className="cursosCabeceraAcciones">
        {onAbrirPapelera && <button type="button" className="docenteBoton secundario cursosBotonPapelera" onClick={onAbrirPapelera}>Papelera</button>}
        <button type="button" className="docenteBoton cursosBotonCrear" onClick={() => { setAviso(''); setModo({ tipo: 'formulario', curso: null }) }}>Crear curso</button>
      </div>
    </header>
    <Filtros q={lista.q} setQ={lista.setQ} estado={lista.estado} setEstado={lista.setEstado} orden={lista.orden} setOrden={lista.setOrden} conEstado ordenes={[['actualizadoEn,desc', 'Más recientes'], ['nombre,asc', 'Nombre A–Z'], ['creadoEn,asc', 'Más antiguos']]} />
    {aviso && <p className="cursosAviso" role="status">{aviso}</p>}
    {lista.error && <p className="docenteAlerta" role="alert">{lista.error}</p>}
    {!lista.pagina && !lista.error && <p className="docenteCarga" role="status">Cargando cursos…</p>}
    {lista.pagina && lista.pagina.items.length === 0 && <article className={`docenteVacio cursosVacio${hayFiltros ? ' sinResultados' : ''}`}>
      <span className="cursosVacioIcono" aria-hidden="true"><img src={iconoCursos} alt="" /></span>
      <h2>{hayFiltros ? 'Sin resultados' : 'Aún no tienes cursos'}</h2>
      <p>{hayFiltros ? 'Ningún curso coincide con los filtros.' : 'Crea tu primer curso privado para empezar.'}</p>
    </article>}
    {lista.pagina && lista.pagina.items.length > 0 && <ul className="cursosLista">
      {lista.pagina.items.map(curso => <li key={curso.id} className="cursosTarjeta">
        <div className="cursosTarjetaCuerpo">
          <span className="cursosTarjetaIcono" aria-hidden="true"><img src={iconoCursos} alt="" /></span>
          <div className="cursosTexto">
            <div className="cursosEtiquetas"><span className={`cursosPildora ${curso.estado.toLowerCase()}`}>{ETIQUETA[curso.estado]}</span><span className="cursosPildora privado">Privado</span></div>
            <h2>{curso.nombre}</h2>
            {curso.descripcion && <p>{curso.descripcion}</p>}
            <div className="cursosMetaFila">
              <small>Actualizado el {fecha(curso.actualizadoEn)}</small>
              <span className="cursosInscritosBadge">{etiquetaInscritos(curso.cantidadInscritos ?? 0)}</span>
            </div>
          </div>
        </div>
        <div className="cursosAcciones">
          <button type="button" className="docenteBoton secundario" onClick={() => { setAviso(''); setModo({ tipo: 'formulario', curso }) }} aria-label={`Editar ${curso.nombre}`}>Editar</button>
          {curso.estado === 'PUBLICADO' ? <>
            <button
              type="button"
              className="docenteBoton cursosBotonInvitar"
              onClick={() => onInvitar?.(curso.id)}
              aria-label={`Invitar estudiantes a ${curso.nombre}`}
            >
              Invitar estudiantes
            </button>
            <MenuAccionesCurso
              curso={curso}
              onVolverBorrador={() => cambiarEstado(curso)}
              onEliminar={() => setPorEliminar(curso)}
            />
          </> : <>
            <button type="button" className="docenteBoton secundario cursosPublicar" onClick={() => cambiarEstado(curso)} aria-label={`Publicar ${curso.nombre}`}>Publicar</button>
            <button type="button" className="docenteBoton cursosPeligro" onClick={() => setPorEliminar(curso)} aria-label={`Eliminar ${curso.nombre}`}>Eliminar</button>
          </>}
        </div>
      </li>)}
    </ul>}
    {lista.pagina && <Paginas pagina={lista.pagina} cambiar={lista.setNumero} />}
    <Confirmacion abierto={!!porEliminar} titulo="Enviar a la papelera" texto={porEliminar ? `«${porEliminar.nombre}» dejará de aparecer en Mis cursos. Podrás restaurarlo como borrador desde la papelera.` : ''} accion="Enviar a la papelera" onConfirmar={eliminar} onCancelar={() => setPorEliminar(null)} />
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

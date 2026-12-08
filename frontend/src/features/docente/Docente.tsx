import { useEffect, useState, type ReactNode } from 'react'
import { api, ApiError, type Actividad, type Curso, type EstudiantesDocentePagina, type Pagina, type Sesion, type SolicitudDocente } from '../../lib/api'
import { textoError } from '../../lib/errores'
import { MarcaNavbar } from '../../components/MarcaNavbar'
import { CargaDiferida } from '../../components/CargaDiferida'
import iconoInicio from '../../assets/docente/inicio.svg'
import iconoCursos from '../../assets/docente/cursos.svg'
import iconoCandado from '../../assets/docente/candado.svg'
import iconoActividades from '../../assets/docente/actividades.svg'
import iconoBiblioteca from '../../assets/docente/biblioteca.svg'
import iconoEstudiantes from '../../assets/docente/estudiantes.svg'
import iconoSolicitud from '../../assets/docente/solicitud.svg'
import { MenuUsuarioDocente } from '../../components/PerfilMenu'
import iconoPendiente from '../../assets/docente/pendiente.svg'
import iconoCorreccion from '../../assets/docente/correccion.svg'
import iconoAprobada from '../../assets/docente/aprobada.svg'
import curvasLuminosas from '../../assets/portada/curvas-luminosas.svg'
import curvaSuperior from '../../assets/login/curva-superior.svg'
import { Cursos, CursosBloqueado } from './Cursos'
import { EstudianteDetalleDocente } from './EstudianteDetalleDocente'
import { EstudiantesDocente } from './EstudiantesDocente'
import { InvitarCurso } from './InvitarCurso'
import { MiSolicitud } from './MiSolicitud'
import { ModalCerrarSesionDocente, ModalMiSolicitudDocente } from './ModalesCuentaDocente'
import { PapeleraCursos } from './PapeleraCursos'
import { ParticipantesCurso } from './ParticipantesCurso'
import { PerfilDocente } from './PerfilDocente'
import { EncabezadoDocente, EstadoCurso, IconoCurso } from './DocenteUI'
import './docente.css'
import './docente-079.css'

export type { SolicitudDocente } from '../../types/docente'

type Props = {
  ruta: string
  sesion: Sesion
  ir: (destino: string) => void
  salir: () => void
  actualizarSesion: (datos: Pick<Sesion, 'nombre'>) => void
  actividades?: ReactNode
}

export function EspacioDocente({ ruta, sesion, ir, salir, actualizarSesion, actividades }: Props) {
  const esDocente = sesion.capacidades.includes('DOCENTE')
  const esElegible = sesion.capacidades.includes('ESTUDIANTE')
  const [solicitud, setSolicitud] = useState<SolicitudDocente | null>(null)
  const [cargando, setCargando] = useState(esElegible)
  const [error, setError] = useState('')
  const [confirmarSalida, setConfirmarSalida] = useState(false)
  const [modalSolicitudAbierto, setModalSolicitudAbierto] = useState(false)
  const [cursoPorAbrir, setCursoPorAbrir] = useState<Curso | null>(null)

  useEffect(() => {
    if (!esElegible) return
    let vigente = true
    api<SolicitudDocente>('/api/me/solicitud-docente')
      .then(datos => { if (vigente) setSolicitud(datos) })
      .catch(fallo => {
        if (vigente && (!(fallo instanceof ApiError) || fallo.status !== 404)) setError(textoError(fallo))
      })
      .finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [esElegible])

  const coincidenciaInvitar = /^\/docente\/cursos\/([0-9a-f-]{36})\/invitar$/.exec(ruta)
  const coincidenciaParticipantes = /^\/docente\/cursos\/([0-9a-f-]{36})\/participantes$/.exec(ruta)
  const coincidenciaEstudianteDetalle = /^\/docente\/estudiantes\/([0-9a-f-]{36})$/.exec(ruta)
  const estudianteDetalleId = coincidenciaEstudianteDetalle ? coincidenciaEstudianteDetalle[1] : null
  const cursoSubvista = coincidenciaInvitar
    ? { tipo: 'invitar' as const, cursoId: coincidenciaInvitar[1] }
    : coincidenciaParticipantes
      ? { tipo: 'participantes' as const, cursoId: coincidenciaParticipantes[1] }
      : null

  const seccion = ruta === '/docente/perfil' ? 'perfil' : ruta === '/docente/solicitud' || ruta === '/solicitar-docencia' ? 'solicitud'
    : ruta.startsWith('/docente/actividades') ? 'actividades'
      : ruta.startsWith('/docente/cursos') || cursoSubvista !== null ? 'cursos'
        : ruta === '/docente/estudiantes' || estudianteDetalleId !== null ? 'estudiantes'
          : ruta === '/docente/papelera' ? 'papelera' : 'general'

  return <div className="docenteCanvas">
    <div className="docenteFondoDecorativo" aria-hidden="true">
      <span className="docenteFondoHalo docenteFondoHaloSupDer" />
      <span className="docenteFondoHalo docenteFondoHaloInfIzq" />
      <span className="docenteFondoHalo docenteFondoHaloInfDer" />
      <img className="docenteFondoCurvaSupDer" src={curvaSuperior} alt="" decoding="async" />
      <img className="docenteFondoCurvasBase" src={curvasLuminosas} alt="" decoding="async" />
    </div>
    <a className="saltar" href="#docenteContenido">Saltar al contenido</a>
    <header className="docenteCabecera">
      <MarcaNavbar destino="/docente" ir={ir} className="docenteMarca" />
      <MenuUsuarioDocente
        nombre={sesion.nombre}
        esDocente={esDocente}
        ruta={ruta}
        ir={ir}
        onAbrirSolicitud={() => setModalSolicitudAbierto(true)}
        onCerrarSesion={() => setConfirmarSalida(true)}
      />
    </header>
    <div className="docenteCuerpo">
      <aside className="docenteLateral" aria-label="Secciones del espacio docente">
        <NavegacionItem etiqueta="Inicio" icono={iconoInicio} activo={seccion === 'general'} onClick={() => ir('/docente')} />
        <NavegacionItem etiqueta="Cursos" icono={iconoCursos} activo={seccion === 'cursos' || seccion === 'papelera'} bloqueado={!esDocente} onClick={() => ir('/docente/cursos')} />
        <NavegacionItem etiqueta="Mi biblioteca" icono={iconoBiblioteca} activo={seccion === 'actividades'} bloqueado={!esDocente} onClick={() => ir('/docente/actividades')} />
        <NavegacionItem etiqueta="Estudiantes" icono={iconoEstudiantes} activo={seccion === 'estudiantes'} bloqueado={!esDocente} onClick={() => ir('/docente/estudiantes')} />
        {!esDocente && <NavegacionItem etiqueta="Mi solicitud" icono={iconoSolicitud} activo={seccion === 'solicitud'} onClick={() => ir('/docente/solicitud')} />}
      </aside>
      <main id="docenteContenido" className={`docenteContenido${seccion === 'general' ? ' docenteContenidoGeneral' : seccion === 'cursos' ? ' docenteContenidoCursos' : seccion === 'actividades' ? ' docenteContenidoActividades' : seccion === 'estudiantes' ? ' docenteContenidoEstudiantes' : seccion === 'papelera' ? ' docenteContenidoPapelera' : seccion === 'perfil' ? ' docenteContenidoPerfil' : seccion === 'solicitud' ? ' docenteContenidoSolicitud' : ''}`}>
        {error && <p className="docenteAlerta" role="alert">{error}</p>}
        {cargando ? <p className="docenteCarga" role="status">Consultando tu acceso docente…</p>
          : <Contenido
            seccion={seccion}
            crearCursoAlEntrar={ruta === '/docente/cursos/nuevo'}
            cursoPorAbrir={cursoPorAbrir}
            onAbrirCurso={curso => { setCursoPorAbrir(curso); ir('/docente/cursos') }}
            onLimpiarCursoPorAbrir={() => setCursoPorAbrir(null)}
            cursoSubvista={cursoSubvista}
            estudianteDetalleId={estudianteDetalleId}
            sesion={sesion}
            esDocente={esDocente}
            esElegible={esElegible}
            solicitud={solicitud}
            setSolicitud={setSolicitud}
            ir={ir}
            onAbrirSolicitud={() => setModalSolicitudAbierto(true)}
            actualizarSesion={actualizarSesion}
            actividades={actividades}
          />}
      </main>
    </div>
    <ModalMiSolicitudDocente
      abierto={modalSolicitudAbierto}
      solicitud={solicitud}
      esDocente={esDocente}
      onCerrar={() => setModalSolicitudAbierto(false)}
    />
    <ModalCerrarSesionDocente
      abierto={confirmarSalida}
      onCerrar={() => setConfirmarSalida(false)}
      onConfirmar={salir}
    />
  </div>
}

function NavegacionItem({ etiqueta, icono, activo, bloqueado = false, onClick }: { etiqueta: string; icono: string; activo: boolean; bloqueado?: boolean; onClick: () => void }) {
  return <button
    type="button"
    className={`docenteNavItem${activo ? ' activo' : ''}`}
    aria-label={bloqueado ? `${etiqueta}, bloqueado` : etiqueta}
    aria-current={activo ? 'page' : undefined}
    onClick={onClick}
  >
    <img src={icono} alt="" /><span>{etiqueta}</span>{bloqueado && <img className="docenteCandado" src={iconoCandado} alt="" />}
  </button>
}

function Contenido({ seccion, crearCursoAlEntrar, cursoPorAbrir, onAbrirCurso, onLimpiarCursoPorAbrir, cursoSubvista, estudianteDetalleId, sesion, esDocente, esElegible, solicitud, setSolicitud, ir, onAbrirSolicitud, actualizarSesion, actividades }: {
  seccion: string
  crearCursoAlEntrar: boolean
  cursoPorAbrir: Curso | null
  onAbrirCurso: (curso: Curso) => void
  onLimpiarCursoPorAbrir: () => void
  cursoSubvista: { tipo: 'invitar' | 'participantes'; cursoId: string } | null
  estudianteDetalleId: string | null
  sesion: Sesion
  esDocente: boolean
  esElegible: boolean
  solicitud: SolicitudDocente | null
  setSolicitud: (solicitud: SolicitudDocente) => void
  ir: (destino: string) => void
  onAbrirSolicitud: () => void
  actualizarSesion: (datos: Pick<Sesion, 'nombre'>) => void
  actividades?: ReactNode
}) {
  if (seccion === 'perfil') return <PerfilDocente sesion={sesion} solicitud={solicitud} ir={ir} onAbrirSolicitud={onAbrirSolicitud} actualizarSesion={actualizarSesion} />
  if (seccion === 'solicitud') return <MiSolicitud sesion={sesion} solicitud={solicitud} esDocente={esDocente} esElegible={esElegible} setSolicitud={setSolicitud} onVolver={() => ir('/docente/perfil')} />
  if (seccion === 'actividades') {
    if (!esDocente) return <AccesoNoVigente titulo="Mi biblioteca" solicitud={solicitud} ir={ir} />
    return <>{actividades}</>
  }
  if (seccion === 'cursos') {
    if (!esDocente) return <CursosBloqueado aprobadaSinRol={solicitud?.estado === 'APROBADA'} ir={ir} />
    if (cursoSubvista?.tipo === 'invitar') return <InvitarCurso cursoId={cursoSubvista.cursoId} ir={ir} />
    if (cursoSubvista?.tipo === 'participantes') return <ParticipantesCurso cursoId={cursoSubvista.cursoId} ir={ir} />
    return <Cursos crearAlEntrar={crearCursoAlEntrar} cursoInicial={cursoPorAbrir} onSalirEditor={onLimpiarCursoPorAbrir} onAbrirPapelera={() => ir('/docente/papelera')} onInvitar={cursoId => ir(`/docente/cursos/${cursoId}/invitar`)} />
  }
  if (seccion === 'estudiantes') {
    if (!esDocente) return <AccesoNoVigente titulo="Estudiantes" solicitud={solicitud} ir={ir} />
    if (estudianteDetalleId) return <EstudianteDetalleDocente inscripcionId={estudianteDetalleId} ir={ir} />
    return <EstudiantesDocente ir={ir} />
  }
  if (seccion === 'papelera') return esDocente
    ? <PapeleraCursos onVolver={() => ir('/docente/cursos')} />
    : <AccesoNoVigente titulo="Papelera" solicitud={solicitud} ir={ir} />
  return <VistaGeneral sesion={sesion} esDocente={esDocente} solicitud={solicitud} ir={ir} onAbrirCurso={onAbrirCurso} />
}

type ResumenDocente = {
  cursos: number | null
  actividades: number | null
  estudiantes: number | null
  cargado: boolean
}

function VistaGeneral({ sesion, esDocente, solicitud, ir, onAbrirCurso }: { sesion: Sesion; esDocente: boolean; solicitud: SolicitudDocente | null; ir: (destino: string) => void; onAbrirCurso: (curso: Curso) => void }) {
  const [resumen, setResumen] = useState<ResumenDocente>({ cursos: null, actividades: null, estudiantes: null, cargado: false })
  const [recientes, setRecientes] = useState<Curso[]>([])

  useEffect(() => {
    if (!esDocente) return
    let vigente = true
    Promise.allSettled([
      api<Pagina<Curso>>('/api/docente/cursos?page=0&size=3&sort=actualizadoEn,desc'),
      api<Pagina<Actividad>>('/api/docente/actividades?page=0&size=1'),
      api<EstudiantesDocentePagina>('/api/docente/estudiantes?page=0&size=1'),
    ]).then(([resCursos, resActividades, resEstudiantes]) => {
      if (!vigente) return
      const cursos = resCursos.status === 'fulfilled' && typeof resCursos.value?.totalElements === 'number'
        ? resCursos.value.totalElements : null
      const actividades = resActividades.status === 'fulfilled' && typeof resActividades.value?.totalElements === 'number'
        ? resActividades.value.totalElements : null
      const estudiantes = resEstudiantes.status === 'fulfilled'
        && typeof resEstudiantes.value?.resumen?.estudiantesUnicos === 'number'
        ? resEstudiantes.value.resumen.estudiantesUnicos : null
      setResumen({ cursos, actividades, estudiantes, cargado: true })
      if (resCursos.status === 'fulfilled') setRecientes(resCursos.value.items)
    })
    return () => { vigente = false }
  }, [esDocente])

  const cargandoResumen = esDocente && !resumen.cargado
  const valorCursos = cargandoResumen ? <CargaDiferida>…</CargaDiferida> : esDocente && resumen.cursos !== null ? String(resumen.cursos) : 'No disponible'
  const valorActividades = cargandoResumen ? <CargaDiferida>…</CargaDiferida> : esDocente && resumen.actividades !== null ? String(resumen.actividades) : 'No disponible'
  const valorEstudiantes = cargandoResumen ? <CargaDiferida>…</CargaDiferida> : esDocente && resumen.estudiantes !== null ? String(resumen.estudiantes) : 'No disponible'

  const nombreCorto = sesion.nombre.trim().split(/\s+/)[0] || 'docente'

  return <section className="docenteVistaGeneral" aria-label="Inicio docente">
    {esDocente ? <EncabezadoDocente titulo="Inicio" descripcion={`Hola, ${nombreCorto}`} accion={<button type="button" className="doc079Boton principal" onClick={() => ir('/docente/cursos/nuevo')}>Crear curso</button>} />
      : <Encabezado titulo="Inicio" descripcion="Tu espacio para organizar la enseñanza de anatomía." />}
    {!solicitud && !esDocente && <article className="docenteGeneralSolicitud">
      <span className="docenteGeneralSolicitudIcono"><img src={iconoCursos} alt="" /></span>
      <h2>Solicita acceso docente</h2>
      <p>Para gestionar cursos, actividades y estudiantes, debes enviar una solicitud de verificación.</p>
      <button type="button" className="docenteGeneralCta" onClick={() => ir('/docente/solicitud')}>Solicitar acceso docente</button>
    </article>}
    {solicitud && !esDocente && <ResumenSolicitud solicitud={solicitud} ir={ir} />}
    {esDocente && <>
      <div className="doc079Metricas" aria-label="Resumen docente">
        {([['Cursos', valorCursos, iconoCursos], ['Actividades', valorActividades, iconoActividades], ['Estudiantes', valorEstudiantes, iconoEstudiantes]] as const).map(([etiqueta, valor, icono]) => <div className="doc079Metrica" key={etiqueta}><img src={icono} alt="" /><strong>{valor}</strong><span>{etiqueta}</span></div>)}
      </div>
      <section className="doc079Recientes" aria-labelledby="doc079RecientesTitulo">
        <div className="doc079Subtitulo"><h2 id="doc079RecientesTitulo">Mis cursos</h2><button type="button" onClick={() => ir('/docente/cursos')}>Ver cursos →</button></div>
        {resumen.cargado && recientes.length === 0 && <p className="doc079Vacio">{resumen.cursos === null ? 'No se pudieron consultar los cursos.' : 'Aún no tienes cursos. Crea el primero para comenzar.'}</p>}
        {recientes.length > 0 && <ul className="doc079Lista">{recientes.map(curso => <li key={curso.id}><IconoCurso /><strong>{curso.nombre}</strong><EstadoCurso estado={curso.estado} /><button type="button" onClick={() => onAbrirCurso(curso)}>Ver curso</button></li>)}</ul>}
      </section>
    </>}
  </section>
}

function Encabezado({ titulo, descripcion }: { titulo: string; descripcion: string }) {
  return <header className="docenteTitulo"><h1>{titulo}</h1><p>{descripcion}</p></header>
}

function ResumenSolicitud({ solicitud, ir }: { solicitud: SolicitudDocente; ir: (destino: string) => void }) {
  const datos = estadoVisual(solicitud)
  return <article className={`docenteTarjetaEstado ${datos.clase}`}>
    <img src={datos.icono} alt="" />
    <div><span className="docenteEstadoPildora">{datos.etiqueta}</span><h2>{datos.titulo}</h2><p>{datos.descripcion}</p></div>
    <button type="button" className="docenteBoton secundario" onClick={() => ir('/docente/solicitud')}>Ver solicitud</button>
  </article>
}

function AccesoNoVigente({ titulo, solicitud, ir }: { titulo: string; solicitud: SolicitudDocente | null; ir: (destino: string) => void }) {
  const aprobadaSinRol = solicitud?.estado === 'APROBADA'
  return <>
    <Encabezado titulo={titulo} descripcion="Necesitas acceso docente aprobado y habilitado para usar esta sección." />
    <article className="docenteTarjetaAcceso bloqueada">
      <img src={iconoCandado} alt="" />
      <div>
        <h2>Aún no tienes acceso docente</h2>
        <p>{aprobadaSinRol
          ? 'Tu solicitud está aprobada, pero el rol DOCENTE todavía no está vigente en tu cuenta. Revisa el estado administrativo de tu acceso.'
          : 'Necesitas la aprobación administrativa de tu solicitud antes de utilizar esta herramienta.'}</p>
        <button type="button" className="docenteBoton" onClick={() => ir('/docente/solicitud')}>Ir a Mi solicitud</button>
      </div>
    </article>
  </>
}

function estadoVisual(solicitud: SolicitudDocente) {
  if (solicitud.estado === 'PENDIENTE') return { etiqueta: 'Pendiente', titulo: 'Solicitud en revisión', descripcion: 'Tus antecedentes fueron recibidos y esperan revisión administrativa.', icono: iconoPendiente, clase: 'pendiente' }
  if (solicitud.estado === 'APROBADA') return { etiqueta: 'Aprobada', titulo: 'Solicitud aprobada', descripcion: 'La aprobación quedó registrada. El acceso depende además de que el rol DOCENTE siga vigente.', icono: iconoAprobada, clase: 'aprobada' }
  if (solicitud.estado === 'CORRECCION_SOLICITADA') return { etiqueta: 'Corrección requerida', titulo: 'Corrección solicitada', descripcion: 'La administración dejó una observación para este expediente.', icono: iconoCorreccion, clase: 'correccion' }
  return { etiqueta: 'Rechazada', titulo: 'Solicitud rechazada', descripcion: 'La administración resolvió no habilitar el acceso docente.', icono: iconoCorreccion, clase: 'rechazada' }
}

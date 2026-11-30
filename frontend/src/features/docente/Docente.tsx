import { useEffect, useState, type ReactNode } from 'react'
import { api, ApiError, type Actividad, type Curso, type EstudiantesDocentePagina, type Pagina, type Sesion } from '../../lib/api'
import { MarcaNavbar } from '../../components/MarcaNavbar'
import iconoInicio from '../../assets/docente/inicio.svg'
import iconoCursos from '../../assets/docente/cursos.svg'
import iconoCandado from '../../assets/docente/candado.svg'
import iconoActividades from '../../assets/docente/actividades.svg'
import iconoEstudiantes from '../../assets/docente/estudiantes.svg'
import iconoSolicitud from '../../assets/docente/solicitud.svg'
import { PerfilBoton } from '../../components/PerfilMenu'
import { Perfil } from '../perfil/Perfil'
import iconoPendiente from '../../assets/docente/pendiente.svg'
import iconoCorreccion from '../../assets/docente/correccion.svg'
import iconoAprobada from '../../assets/docente/aprobada.svg'
import { Cursos, CursosBloqueado } from './Cursos'
import { EstudiantesDocente } from './EstudiantesDocente'
import { InvitarCurso } from './InvitarCurso'
import { MiSolicitud } from './MiSolicitud'
import { PapeleraCursos } from './PapeleraCursos'
import { ParticipantesCurso } from './ParticipantesCurso'
import './docente.css'

export type SolicitudDocente = {
  id: string
  solicitanteId: string
  institucion: string
  motivo: string
  correoInstitucional: string
  estado: 'PENDIENTE' | 'APROBADA' | 'RECHAZADA' | 'CORRECCION_SOLICITADA'
  creadoEn: string
  decididoPor: string | null
  decididoEn: string | null
  motivoDecision: string | null
}

type Props = {
  ruta: string
  sesion: Sesion
  ir: (destino: string) => void
  salir: () => void
  actualizarSesion: (datos: Pick<Sesion, 'nombre'>) => void
  actividades?: ReactNode
}

const textoError = (error: unknown) => error instanceof Error ? error.message : 'No se pudo completar la operación.'

export function EspacioDocente({ ruta, sesion, ir, salir, actualizarSesion, actividades }: Props) {
  const esDocente = sesion.capacidades.includes('DOCENTE')
  const esElegible = sesion.capacidades.includes('ESTUDIANTE')
  const [solicitud, setSolicitud] = useState<SolicitudDocente | null>(null)
  const [cargando, setCargando] = useState(esElegible)
  const [error, setError] = useState('')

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
  const cursoSubvista = coincidenciaInvitar
    ? { tipo: 'invitar' as const, cursoId: coincidenciaInvitar[1] }
    : coincidenciaParticipantes
      ? { tipo: 'participantes' as const, cursoId: coincidenciaParticipantes[1] }
      : null

  const seccion = ruta === '/docente/perfil' ? 'perfil' : ruta === '/docente/solicitud' || ruta === '/solicitar-docencia' ? 'solicitud'
    : ruta.startsWith('/docente/actividades') ? 'actividades'
      : ruta === '/docente/cursos' || cursoSubvista !== null ? 'cursos'
        : ruta === '/docente/estudiantes' ? 'estudiantes'
          : ruta === '/docente/papelera' ? 'papelera' : 'general'

  if (seccion === 'perfil') return <div className="docenteCanvas docentePerfilCanvas">
    <a className="saltar" href="#docenteContenido">Saltar al contenido</a>
    <header className="docenteCabecera">
      <MarcaNavbar destino="/docente" ir={ir} className="docenteMarca" />
      <PerfilBoton destino="/docente/perfil" ir={ir} />
    </header>
    <main id="docenteContenido" className="docentePerfilContenido">
      {error && <p className="docenteAlerta" role="alert">{error}</p>}
      {cargando ? <p className="docenteCarga" role="status">Consultando tu acceso docente…</p>
        : <Perfil sesion={sesion} contexto="docente" estado={solicitud?.estado ?? null} ir={ir} salir={salir} actualizarSesion={actualizarSesion} />}
    </main>
  </div>

  return <div className="docenteCanvas">
    <a className="saltar" href="#docenteContenido">Saltar al contenido</a>
    <header className="docenteCabecera">
      <MarcaNavbar destino="/docente" ir={ir} className="docenteMarca" />
      <PerfilBoton destino="/docente/perfil" ir={ir} />
    </header>
    <div className="docenteCuerpo">
      <aside className="docenteLateral" aria-label="Secciones del espacio docente">
        <NavegacionItem etiqueta="Vista general" icono={iconoInicio} activo={seccion === 'general'} onClick={() => ir('/docente')} />
        <NavegacionItem etiqueta="Mis cursos" icono={iconoCursos} activo={seccion === 'cursos'} bloqueado={!esDocente} onClick={() => ir('/docente/cursos')} />
        <NavegacionItem etiqueta="Actividades" icono={iconoActividades} activo={seccion === 'actividades'} bloqueado={!esDocente} onClick={() => ir('/docente/actividades')} />
        <NavegacionItem etiqueta="Estudiantes" icono={iconoEstudiantes} activo={seccion === 'estudiantes'} bloqueado={!esDocente} onClick={() => ir('/docente/estudiantes')} />
        <NavegacionItem etiqueta="Papelera" icono={iconoActividades} activo={seccion === 'papelera'} bloqueado={!esDocente} onClick={() => ir('/docente/papelera')} />
        <NavegacionItem etiqueta="Mi solicitud" icono={iconoSolicitud} activo={seccion === 'solicitud'} onClick={() => ir('/docente/solicitud')} />
      </aside>
      <main id="docenteContenido" className={`docenteContenido${seccion === 'general' ? ' docenteContenidoGeneral' : seccion === 'cursos' ? ' docenteContenidoCursos' : seccion === 'actividades' ? ' docenteContenidoActividades' : seccion === 'estudiantes' || seccion === 'papelera' || seccion === 'solicitud' ? ' docenteContenidoCompacto' : ''}`}>
        {error && <p className="docenteAlerta" role="alert">{error}</p>}
        {cargando ? <p className="docenteCarga" role="status">Consultando tu acceso docente…</p>
          : <Contenido
            seccion={seccion}
            cursoSubvista={cursoSubvista}
            sesion={sesion}
            esDocente={esDocente}
            esElegible={esElegible}
            solicitud={solicitud}
            setSolicitud={setSolicitud}
            ir={ir}
            actividades={actividades}
          />}
      </main>
    </div>
  </div>
}

function NavegacionItem({ etiqueta, icono, activo, bloqueado = false, onClick }: { etiqueta: string; icono: string; activo: boolean; bloqueado?: boolean; onClick: () => void }) {
  return <button
    type="button"
    className={`docenteNavItem${activo ? ' activo' : ''}`}
    aria-label={bloqueado ? `${etiqueta}, bloqueado` : etiqueta}
    onClick={onClick}
  >
    <img src={icono} alt="" /><span>{etiqueta}</span>{bloqueado && <img className="docenteCandado" src={iconoCandado} alt="" />}
  </button>
}

function Contenido({ seccion, cursoSubvista, sesion, esDocente, esElegible, solicitud, setSolicitud, ir, actividades }: {
  seccion: string
  cursoSubvista: { tipo: 'invitar' | 'participantes'; cursoId: string } | null
  sesion: Sesion
  esDocente: boolean
  esElegible: boolean
  solicitud: SolicitudDocente | null
  setSolicitud: (solicitud: SolicitudDocente) => void
  ir: (destino: string) => void
  actividades?: ReactNode
}) {
  if (seccion === 'solicitud') return <MiSolicitud sesion={sesion} solicitud={solicitud} esDocente={esDocente} esElegible={esElegible} setSolicitud={setSolicitud} />
  if (seccion === 'actividades') {
    if (!esDocente) return <AccesoNoVigente titulo="Actividades" solicitud={solicitud} ir={ir} />
    return <>{actividades}</>
  }
  if (seccion === 'cursos') {
    if (!esDocente) return <CursosBloqueado aprobadaSinRol={solicitud?.estado === 'APROBADA'} ir={ir} />
    if (cursoSubvista?.tipo === 'invitar') return <InvitarCurso cursoId={cursoSubvista.cursoId} ir={ir} />
    if (cursoSubvista?.tipo === 'participantes') return <ParticipantesCurso cursoId={cursoSubvista.cursoId} ir={ir} />
    return <Cursos onAbrirPapelera={() => ir('/docente/papelera')} onInvitar={cursoId => ir(`/docente/cursos/${cursoId}/invitar`)} />
  }
  if (seccion === 'estudiantes') return esDocente
    ? <EstudiantesDocente />
    : <AccesoNoVigente titulo="Estudiantes" solicitud={solicitud} ir={ir} />
  if (seccion === 'papelera') return esDocente
    ? <PapeleraCursos />
    : <AccesoNoVigente titulo="Papelera" solicitud={solicitud} ir={ir} />
  return <VistaGeneral esDocente={esDocente} solicitud={solicitud} ir={ir} />
}

type ResumenDocente = {
  cursos: number | null
  actividades: number | null
  estudiantes: number | null
  cargando: boolean
}

function VistaGeneral({ esDocente, solicitud, ir }: { esDocente: boolean; solicitud: SolicitudDocente | null; ir: (destino: string) => void }) {
  const [resumen, setResumen] = useState<ResumenDocente>({ cursos: null, actividades: null, estudiantes: null, cargando: esDocente })

  useEffect(() => {
    if (!esDocente) {
      setResumen({ cursos: null, actividades: null, estudiantes: null, cargando: false })
      return
    }
    let vigente = true
    setResumen({ cursos: null, actividades: null, estudiantes: null, cargando: true })
    Promise.allSettled([
      api<Pagina<Curso>>('/api/docente/cursos?page=0&size=1'),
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
      setResumen({ cursos, actividades, estudiantes, cargando: false })
    })
    return () => { vigente = false }
  }, [esDocente])

  const valorCursos = resumen.cargando ? '…' : resumen.cursos !== null ? String(resumen.cursos) : 'No disponible'
  const valorActividades = resumen.cargando ? '…' : resumen.actividades !== null ? String(resumen.actividades) : 'No disponible'
  const valorEstudiantes = resumen.cargando ? '…' : resumen.estudiantes !== null ? String(resumen.estudiantes) : 'No disponible'

  return <section className="docenteVistaGeneral" aria-label="Vista general docente">
    <Encabezado titulo="Vista general" descripcion="Tu espacio para organizar la enseñanza de anatomía." />
    {!solicitud && !esDocente && <article className="docenteGeneralSolicitud">
      <span className="docenteGeneralSolicitudIcono"><img src={iconoCursos} alt="" /></span>
      <h2>Solicita acceso docente</h2>
      <p>Para gestionar cursos, actividades y estudiantes, debes enviar una solicitud de verificación.</p>
      <button type="button" className="docenteGeneralCta" onClick={() => ir('/docente/solicitud')}>Solicitar acceso docente</button>
    </article>}
    {solicitud && !esDocente && <ResumenSolicitud solicitud={solicitud} ir={ir} />}
    {esDocente && <>
      <article className="docenteGeneralBienvenida">
        <span className="docenteGeneralBienvenidaIcono"><img src={iconoCursos} alt="" /></span>
        <span className="docenteGeneralSeparador" aria-hidden="true" />
        <div className="docenteGeneralBienvenidaTexto">
          <h2>¡Bienvenido, docente!</h2>
          <p>Gestiona tus cursos, actividades y estudiantes en ANATOMIX desde un solo lugar.</p>
        </div>
      </article>
      <div className="docenteGeneralMetricas" aria-label="Resumen docente">
        <article className="docenteGeneralMetrica">
          <span className="docenteGeneralMetricaIcono cian"><img src={iconoCursos} alt="" /></span>
          <div className="docenteGeneralMetricaTexto">
            <h3>Cursos</h3>
            <p className={`docenteGeneralMetricaValor${resumen.cursos === null && !resumen.cargando ? ' noDisponible' : ''}`}>{valorCursos}</p>
          </div>
        </article>
        <article className="docenteGeneralMetrica">
          <span className="docenteGeneralMetricaIcono violeta"><img src={iconoActividades} alt="" /></span>
          <div className="docenteGeneralMetricaTexto">
            <h3>Actividades</h3>
            <p className={`docenteGeneralMetricaValor${resumen.actividades === null && !resumen.cargando ? ' noDisponible' : ''}`}>{valorActividades}</p>
          </div>
        </article>
        <article className="docenteGeneralMetrica">
          <span className="docenteGeneralMetricaIcono cian"><img src={iconoEstudiantes} alt="" /></span>
          <div className="docenteGeneralMetricaTexto">
            <h3>Estudiantes</h3>
            <p className={`docenteGeneralMetricaValor${resumen.estudiantes === null && !resumen.cargando ? ' noDisponible' : ''}`}>{valorEstudiantes}</p>
          </div>
        </article>
      </div>
      <section className="docenteGeneralActividad" aria-labelledby="docenteActividadRecienteTitulo">
        <h2 id="docenteActividadRecienteTitulo">Actividad reciente</h2>
        <div className="docenteGeneralActividadVacio">
          <span className="docenteGeneralActividadIcono"><img src={iconoSolicitud} alt="" /></span>
          <p>Sin actividad reciente disponible</p>
        </div>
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

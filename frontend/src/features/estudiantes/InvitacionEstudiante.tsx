import { useEffect, useState, type FormEvent } from 'react'
import {
  api,
  ApiError,
  type InscripcionCurso,
  type PresentacionInvitacion,
  type Sesion,
} from '../../lib/api'
import { textoError } from '../../lib/errores'
import { formatearFechaCorta as fecha } from '../../lib/formato'
import isotipoAnatomix from '../../assets/portada/isotipo-anatomix.svg'
import { infoVisualAnatomia } from './anatomiaVisual'
import './invitacion-estudiante.css'

export { MisCursosEstudiante } from './MisCursosEstudiante'
export { CursoEstudianteVista } from './CursoEstudianteVista'

const normalizarCodigo = (valor: string) => valor.trim().replace(/[\s-]+/g, '').toUpperCase()

type TipoErrorInvitacion = 'invalida' | 'revocada' | 'curso_no_disponible' | 'limite' | 'general'

function clasificarErrorInvitacion(status: number | null, mensaje: string): TipoErrorInvitacion {
  if (status === 429) return 'limite'
  const lower = mensaje.toLowerCase()
  if (status === 404 || lower.includes('no existe') || lower.includes('no es válido')) return 'invalida'
  if (lower.includes('revocada') || lower.includes('reemplazada') || lower.includes('expir')) return 'revocada'
  if (lower.includes('curso') && lower.includes('disponible')) return 'curso_no_disponible'
  return 'general'
}

type PropsUnirse = {
  codigoUrl?: string
  sesion: Sesion | null
  experiencia: 'educativa' | 'docente' | null
  ir: (destino: string) => void
  acceso: (destino: string) => void
  salir: () => void
  avisar: (texto: string) => void
}

export function UnirseCurso(props: PropsUnirse) {
  const codigoInicial = props.codigoUrl ? normalizarCodigo(decodeURIComponent(props.codigoUrl)) : ''
  return <UnirseCursoContenido key={codigoInicial} {...props} codigoInicial={codigoInicial} />
}

type ResultadoConsultaInvitacion = {
  clave: string
  presentacion: PresentacionInvitacion | null
  errorApi: string
  estadoError: number | null
}

function UnirseCursoContenido({
  codigoInicial,
  sesion,
  experiencia,
  ir,
  acceso,
  salir,
  avisar,
}: PropsUnirse & { codigoInicial: string }) {
  const [entradaCodigo, setEntradaCodigo] = useState(codigoInicial)
  const [errorEntrada, setErrorEntrada] = useState('')
  const [consultaResultado, setConsultaResultado] = useState<ResultadoConsultaInvitacion>({
    clave: '',
    presentacion: null,
    errorApi: '',
    estadoError: null,
  })
  const [completada, setCompletada] = useState<InscripcionCurso | null>(null)
  const [confirmando, setConfirmando] = useState(false)

  const debeConsultar = Boolean(sesion && experiencia !== 'docente' && codigoInicial)
  const claveConsulta = debeConsultar ? `${codigoInicial}|${sesion?.usuarioId ?? ''}` : ''
  const consultaCoincide = debeConsultar && consultaResultado.clave === claveConsulta
  const cargando = debeConsultar && !consultaCoincide
  const presentacion = consultaCoincide ? consultaResultado.presentacion : null
  const errorApi = consultaCoincide ? consultaResultado.errorApi : ''
  const estadoError = consultaCoincide ? consultaResultado.estadoError : null

  useEffect(() => {
    if (!sesion && codigoInicial && /^[A-Z0-9]{6,32}$/.test(codigoInicial)) {
      sessionStorage.setItem('anatomix-retorno', `/unirse/${codigoInicial}`)
    }
  }, [sesion, codigoInicial])

  useEffect(() => {
    if (!debeConsultar) return
    let vigente = true
    api<PresentacionInvitacion>(`/api/invitaciones/${encodeURIComponent(codigoInicial)}`)
      .then(datos => {
        if (!vigente) return
        setConsultaResultado({ clave: claveConsulta, presentacion: datos, errorApi: '', estadoError: null })
      })
      .catch(fallo => {
        if (!vigente) return
        setConsultaResultado({
          clave: claveConsulta,
          presentacion: null,
          errorApi: textoError(fallo),
          estadoError: fallo instanceof ApiError ? fallo.status : null,
        })
      })
    return () => { vigente = false }
  }, [debeConsultar, codigoInicial, claveConsulta])

  function enviarCodigo(evento: FormEvent) {
    evento.preventDefault()
    setErrorEntrada('')
    const limpio = normalizarCodigo(entradaCodigo)
    if (!limpio || limpio.length < 6 || !/^[A-Z0-9]{6,32}$/.test(limpio)) {
      setErrorEntrada('Ingresa un código válido (solo letras y números, mínimo 6 caracteres).')
      return
    }
    ir(`/unirse/${limpio}`)
  }

  function irConRetorno(rutaDestino: '/login' | '/registro') {
    const limpio = normalizarCodigo(entradaCodigo)
    const retorno = limpio && /^[A-Z0-9]{6,32}$/.test(limpio) ? `/unirse/${limpio}` : '/unirse'
    if (rutaDestino === '/login') {
      acceso(retorno)
    } else {
      sessionStorage.setItem('anatomix-retorno', retorno)
      ir('/registro')
    }
  }

  async function confirmarInscripcion() {
    if (!codigoInicial || confirmando) return
    setConfirmando(true)
    setConsultaResultado(prev => ({ ...prev, clave: claveConsulta, errorApi: '', estadoError: null }))
    try {
      const resultado = await api<InscripcionCurso>('/api/me/inscripciones', {
        method: 'POST',
        body: JSON.stringify({ codigo: codigoInicial }),
      })
      setCompletada(resultado)
      avisar(resultado.yaExistia
        ? `Ya contabas con inscripción activa en «${resultado.cursoNombre}».`
        : `Inscripción confirmada en «${resultado.cursoNombre}».`)
    } catch (fallo) {
      setConsultaResultado(prev => ({
        ...prev,
        clave: claveConsulta,
        errorApi: textoError(fallo),
        estadoError: fallo instanceof ApiError ? fallo.status : null,
      }))
    } finally {
      setConfirmando(false)
    }
  }

  if (!sesion) {
    return <section className="estContenedor estContenedorAngosto" aria-label="Invitación a curso privado">
      <article className="estCard estCardInvitacionCentrada">
        <div className="estEmblemaLogo">
          <img src={isotipoAnatomix} alt="ANATOMIX" />
        </div>
        <span className="estBadgeVioleta">ACCESO REQUERIDO · INVITACIÓN PRIVADA</span>
        <h1>{codigoInicial ? 'Inicia sesión para consultar tu invitación' : 'Únete a un curso privado'}</h1>
        <p className="estTextoCentrado">
          {codigoInicial
            ? 'Por privacidad escolar, debes autenticarte antes de ver los detalles del curso y confirmar tu inscripción. Conservaremos este enlace al volver.'
            : 'Ingresa el código compartido por tu docente e inicia sesión o crea tu cuenta en ANATOMIX.'}
        </p>

        {codigoInicial ? (
          <div className="estCodigoChip" aria-label="Código detectado">
            <span>Código detectado</span>
            <strong>{codigoInicial}</strong>
          </div>
        ) : (
          <div className="estCampoAnonimo">
            <label className="estLabelCampo">
              <span>Código de invitación (opcional antes de entrar)</span>
              <input
                type="text"
                className="estInput"
                value={entradaCodigo}
                onChange={e => setEntradaCodigo(e.target.value.toUpperCase())}
                placeholder="Ej. AX7K2P9M"
                autoComplete="off"
                maxLength={32}
              />
            </label>
          </div>
        )}

        <div className="estAccionesCentradas">
          <button type="button" className="estBtnPrimario" onClick={() => irConRetorno('/login')}>
            Iniciar sesión
          </button>
          <button type="button" className="estBtnSecundario" onClick={() => irConRetorno('/registro')}>
            Crear cuenta
          </button>
          <button type="button" className="estBtnFantasma" onClick={() => ir('/catalogo')}>
            Volver al catálogo
          </button>
        </div>
      </article>
    </section>
  }

  if (experiencia === 'docente') {
    return <section className="estContenedor estContenedorAngosto" aria-label="Invitación en experiencia docente">
      <article className="estCard estCardInvitacionCentrada">
        <div className="estEmblemaLogo">
          <img src={isotipoAnatomix} alt="ANATOMIX" />
        </div>
        <span className="estBadgeCian">EXPERIENCIA DOCENTE ACTIVA</span>
        <h1>Cambia a experiencia estudiantil</h1>
        <p className="estTextoCentrado">
          Tu sesión actual está abierta en el espacio docente. Para inscribirte a un curso privado como estudiante, cierra sesión e ingresa seleccionando «Estudiante / público».
        </p>
        <div className="estAccionesCentradas">
          <button type="button" className="estBtnPrimario" onClick={() => ir('/docente/cursos')}>
            Ir a Mis cursos docentes
          </button>
          <button type="button" className="estBtnSecundario" onClick={salir}>
            Cerrar sesión
          </button>
        </div>
      </article>
    </section>
  }

  if (completada) {
    return <section className="estContenedor estContenedorAngosto" aria-label="Inscripción completada">
      <article className="estCard estCardInvitacionCentrada estCardExito" role="status">
        <div className="estIconoEstado exito" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 6 9 17l-5-5" />
          </svg>
        </div>
        <span className="estBadgeExito">INSCRIPCIÓN COMPLETADA</span>
        <h1>{completada.yaExistia ? 'Tu inscripción ya estaba activa' : '¡Te inscribiste con éxito!'}</h1>
        <p className="estTextoCentrado">
          Ya formas parte del curso privado <strong>{completada.cursoNombre}</strong>. Puedes ingresar ahora a sus modelos anatómicos, materiales y evaluaciones.
        </p>
        <span className="estMetaLinea">Fecha de inscripción: {fecha(completada.inscritoEn)}</span>
        <div className="estAccionesCentradas">
          <button type="button" className="estBtnPrimario" onClick={() => ir(`/cursos/${completada.cursoId}`)}>
            Entrar al curso →
          </button>
          <button type="button" className="estBtnSecundario" onClick={() => ir('/mis-cursos')}>
            Ver mis cursos privados
          </button>
        </div>
      </article>
    </section>
  }

  const tipoError = errorApi ? clasificarErrorInvitacion(estadoError, errorApi) : null
  const tituloError: Record<TipoErrorInvitacion, string> = {
    invalida: 'Invitación no válida',
    revocada: 'Invitación revocada o expirada',
    curso_no_disponible: 'Curso no disponible',
    limite: 'Demasiados intentos',
    general: 'No se pudo consultar la invitación',
  }

  return <section className="estContenedor estContenedorMedio" aria-label="Unirse a un curso privado">
    <header className="estEncabezado">
      <div className="estEncabezadoIzq">
        <span className="estBarraAcento" aria-hidden="true" />
        <div>
          <h1>Unirse a un curso privado</h1>
          <p>Consulta los datos autorizados del curso antes de confirmar tu inscripción.</p>
        </div>
      </div>
      <button type="button" className="estBtnSecundario" onClick={() => ir('/mis-cursos')}>
        ← Mis cursos privados
      </button>
    </header>

    <form className="estCard estBarraConsultaCodigo" onSubmit={enviarCodigo} noValidate>
      <div className="estCampoConIcono">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
        </svg>
        <input
          type="text"
          className="estInput"
          aria-label="Código de invitación"
          value={entradaCodigo}
          onChange={e => { setEntradaCodigo(e.target.value.toUpperCase()); setErrorEntrada('') }}
          placeholder="Ingresa el código compartido por tu docente (ej. AX7K2P9M)"
          autoComplete="off"
          maxLength={32}
        />
      </div>
      <button type="submit" className="estBtnPrimario">Validar código</button>
      {errorEntrada && <small className="estErrorCampo" role="alert">{errorEntrada}</small>}
    </form>

    {cargando && (
      <div className="estCard estEstadoCarga" role="status">
        Validando invitación y verificando disponibilidad del curso…
      </div>
    )}

    {!cargando && errorApi && tipoError && (
      <article className="estCard estCardError" role="alert">
        <div className="estErrorFila">
          <span className="estIconoEstado error" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </span>
          <div>
            <h2>{tituloError[tipoError]}</h2>
            <p>{errorApi}</p>
          </div>
        </div>
        <div className="estAcciones">
          <button type="button" className="estBtnSecundario" onClick={() => ir('/mis-cursos')}>
            Ir a Mis cursos
          </button>
          <button type="button" className="estBtnFantasma" onClick={() => ir('/catalogo')}>
            Volver al catálogo
          </button>
        </div>
      </article>
    )}

    {!cargando && presentacion && (
      <article className="estCard estInvitacionPreview">
        <div className="estInvitacionTop">
          <div className="estBadgesFila">
            <span className="estBadgeVioleta">Curso privado</span>
            {presentacion.duracionSemanas != null && (
              <span className="estBadgeNeutro">
                {presentacion.duracionSemanas} {presentacion.duracionSemanas === 1 ? 'semana' : 'semanas'}
              </span>
            )}
            {presentacion.yaInscrito && <span className="estBadgeExito">Ya estás inscrito</span>}
          </div>
          <h2>{presentacion.cursoNombre}</h2>
          <p className="estDocenteLinea">
            Docente: <strong>{presentacion.docenteNombre}</strong>
          </p>
          {presentacion.cursoDescripcion && (
            <p className="estDescripcion">{presentacion.cursoDescripcion}</p>
          )}
        </div>

        {presentacion.modelosAnatomicos.length > 0 && (
          <div className="estInvitacionModelos">
            <h3>Modelos anatómicos asociados</h3>
            <ul className="estChipsModelos">
              {presentacion.modelosAnatomicos.map(m => {
                const visual = infoVisualAnatomia(m.unidadSlug, m.unidadNombre)
                return (
                  <li key={m.modeloId} className="estChipModelo">
                    <img src={visual.imagen} alt="" />
                    <div>
                      <strong>{m.unidadNombre}</strong>
                      <span>{visual.sistema}</span>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        <div className="estInvitacionResumen">
          <h3>Resumen de contenidos disponibles</h3>
          <dl className="estMetricasGrid">
            <div><dt>Modelos 3D</dt><dd>{presentacion.cantidadModelos}</dd></div>
            <div><dt>Materiales y videos</dt><dd>{presentacion.cantidadMateriales}</dd></div>
            <div><dt>Prácticas</dt><dd>{presentacion.cantidadPracticas}</dd></div>
            <div><dt>Examen final</dt><dd>{presentacion.tieneExamenFinal ? 'Incluido' : 'Sin examen'}</dd></div>
          </dl>
        </div>

        {presentacion.esDocentePropietario ? (
          <div className="estAvisoCian">
            Eres el docente propietario de este curso. No puedes inscribirte como estudiante en tu propio curso.
          </div>
        ) : presentacion.yaInscrito ? (
          <div className="estConfirmacionPie">
            <p className="estNotaPrivacidad">
              Tu inscripción se encuentra activa desde el <strong>{fecha(presentacion.inscritoEn)}</strong>. Puedes abrir el curso directamente sin duplicar tu registro.
            </p>
            <div className="estAcciones">
              <button type="button" className="estBtnPrimario" onClick={() => ir(`/cursos/${presentacion.cursoId}`)}>
                Ir al curso →
              </button>
              <button type="button" className="estBtnSecundario" onClick={() => ir('/mis-cursos')}>
                Ver mis cursos
              </button>
            </div>
          </div>
        ) : (
          <div className="estConfirmacionPie">
            <p className="estNotaPrivacidad">
              Los materiales y evaluaciones completas se desbloquean al confirmar. Al inscribirte, el docente verá tu nombre y correo en el listado de participantes del curso.
            </p>
            <div className="estAcciones">
              <button
                type="button"
                className="estBtnPrimario"
                disabled={confirmando}
                onClick={confirmarInscripcion}
              >
                {confirmando ? 'Confirmando inscripción…' : 'Confirmar inscripción'}
              </button>
              <button
                type="button"
                className="estBtnSecundario"
                disabled={confirmando}
                onClick={() => ir('/mis-cursos')}
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
      </article>
    )}
  </section>
}

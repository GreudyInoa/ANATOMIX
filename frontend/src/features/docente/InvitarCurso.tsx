import { useCallback, useEffect, useRef, useState } from 'react'
import { api, type InvitacionCurso, type Pagina, type ParticipanteCurso } from '../../lib/api'
import './invitar-curso.css'

const textoError = (error: unknown) => error instanceof Error ? error.message : 'No se pudo completar la operación.'
const fecha = (valor: string) => new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium', timeZone: 'America/Santiago' }).format(new Date(valor))
const etiquetaInscritos = (n: number) => `${n} ${n === 1 ? 'inscrito' : 'inscritos'}`

function IconoUsuarios() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
}

function IconoCopiar() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="9" y="9" width="13" height="13" rx="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
}

function IconoEnlace() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
  </svg>
}

function IconoCheckCirculo() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="m9 12 2 2 4-4" />
  </svg>
}

function IconoRefrescar() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
    <path d="M3 3v5h5" />
    <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
    <path d="M16 16h5v5" />
  </svg>
}

function IconoBirrete() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
    <path d="M6 12v5c3 3 9 3 12 0v-5" />
  </svg>
}

function IconoInfo() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 16v-4" />
    <path d="M12 8h.01" />
  </svg>
}

function DialogoRegenerar({ abierto, ocupado, onConfirmar, onCancelar }: {
  abierto: boolean
  ocupado: boolean
  onConfirmar: () => void
  onCancelar: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialogo = ref.current
    if (!dialogo) return
    if (abierto && !dialogo.open) dialogo.showModal()
    if (!abierto && dialogo.open) dialogo.close()
  }, [abierto])
  return <dialog
    ref={ref}
    className="invitarDialogo"
    aria-labelledby="invitarRegenerarTitulo"
    aria-describedby="invitarRegenerarTexto"
    onCancel={evento => { evento.preventDefault(); if (!ocupado) onCancelar() }}
  >
    <h2 id="invitarRegenerarTitulo">¿Regenerar código de invitación?</h2>
    <p id="invitarRegenerarTexto">
      El código y el enlace anteriores quedarán revocados de inmediato. Los estudiantes que ya están inscritos mantendrán su acceso al curso.
    </p>
    <div className="invitarDialogoAcciones">
      <button type="button" className="invitarBotonSecundario" disabled={ocupado} onClick={onCancelar}>Cancelar</button>
      <button type="button" className="invitarBotonPrimario" disabled={ocupado} onClick={onConfirmar}>
        {ocupado ? 'Regenerando…' : 'Confirmar y regenerar'}
      </button>
    </div>
  </dialog>
}

export function InvitarCurso({ cursoId, ir }: { cursoId: string; ir: (destino: string) => void }) {
  const [invitacion, setInvitacion] = useState<InvitacionCurso | null>(null)
  const [recientes, setRecientes] = useState<ParticipanteCurso[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [copiado, setCopiado] = useState<'codigo' | 'enlace' | null>(null)
  const [anuncio, setAnuncio] = useState('')
  const [confirmarRegenerar, setConfirmarRegenerar] = useState(false)
  const [regenerando, setRegenerando] = useState(false)
  const temporizadorCopia = useRef<number | null>(null)

  const cargar = useCallback(async () => {
    setCargando(true)
    setError('')
    try {
      const datos = await api<InvitacionCurso>(`/api/docente/cursos/${cursoId}/invitacion`)
      setInvitacion(datos)
      if (datos.cantidadInscritos > 0) {
        const lista = await api<Pagina<ParticipanteCurso>>(`/api/docente/cursos/${cursoId}/participantes?page=0&size=3&sort=inscritoEn,desc`)
        setRecientes(lista.items)
      } else {
        setRecientes([])
      }
    } catch (fallo) {
      setError(textoError(fallo))
    } finally {
      setCargando(false)
    }
  }, [cursoId])

  useEffect(() => { void cargar() }, [cargar])
  useEffect(() => () => { if (temporizadorCopia.current) clearTimeout(temporizadorCopia.current) }, [])

  async function copiarTexto(texto: string, tipo: 'codigo' | 'enlace') {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(texto)
      } else {
        const area = document.createElement('textarea')
        area.value = texto
        area.style.position = 'fixed'
        area.style.opacity = '0'
        document.body.appendChild(area)
        area.select()
        document.execCommand('copy')
        document.body.removeChild(area)
      }
      setCopiado(tipo)
      setAnuncio(tipo === 'codigo' ? 'Código de acceso copiado al portapapeles.' : 'Enlace de invitación copiado al portapapeles.')
      if (temporizadorCopia.current) clearTimeout(temporizadorCopia.current)
      temporizadorCopia.current = window.setTimeout(() => setCopiado(null), 2200)
    } catch {
      setError('No se pudo copiar automáticamente. Selecciona el texto manualmente.')
    }
  }

  async function regenerar() {
    setRegenerando(true)
    setError('')
    try {
      const nueva = await api<InvitacionCurso>(`/api/docente/cursos/${cursoId}/invitacion/regenerar`, { method: 'POST' })
      setInvitacion(nueva)
      setConfirmarRegenerar(false)
      setAnuncio('Se generó un nuevo código de invitación y se revocó el anterior.')
    } catch (fallo) {
      setError(textoError(fallo))
      setConfirmarRegenerar(false)
    } finally {
      setRegenerando(false)
    }
  }

  const enlaceVisible = invitacion?.enlace ? invitacion.enlace.replace(/^https?:\/\//, '') : ''

  return <section className="invitarVista" aria-label="Invitar estudiantes">
    <nav className="invitarMigas" aria-label="Ubicación">
      <button type="button" className="invitarMigaVolver" onClick={() => ir('/docente/cursos')}>
        <span aria-hidden="true">‹</span> Mis cursos
      </button>
      <span className="invitarMigaSep" aria-hidden="true">/</span>
      <span className="invitarMigaActual">{invitacion?.cursoNombre ?? 'Curso'}</span>
    </nav>

    <header className="invitarEncabezado">
      <span className="invitarIndicador" aria-hidden="true" />
      <div>
        <h1>Invitar estudiantes</h1>
        <p>Comparte el acceso privado a tu curso.</p>
      </div>
    </header>

    {anuncio && <p className="invitarAnuncio" role="status" aria-live="polite">{anuncio}</p>}
    {error && <p className="docenteAlerta invitarError" role="alert">{error}</p>}
    {cargando && <p className="docenteCarga" role="status">Cargando invitación del curso…</p>}

    {!cargando && invitacion && <>
      <div className="invitarGrid">
        <article className="invitarTarjeta">
          <div className="invitarTarjetaCabecera">
            <span className="invitarIconoCaja"><IconoUsuarios /></span>
            <div className="invitarTarjetaTitulo">
              <h2>Invitación del curso</h2>
              <p>Código y enlace de acceso para tus estudiantes.</p>
            </div>
          </div>

          {invitacion.activa && invitacion.codigo && invitacion.enlace ? <>
            <div className="invitarCampoBloque">
              <span className="invitarEtiqueta">Código de acceso</span>
              <div className="invitarFilaCopiar">
                <div className="invitarCodigoCaja" aria-label="Código de acceso del curso">
                  <span>{invitacion.codigo}</span>
                </div>
                <button
                  type="button"
                  className="invitarBotonCopiar"
                  onClick={() => copiarTexto(invitacion.codigo!, 'codigo')}
                >
                  <IconoCopiar />
                  <span>{copiado === 'codigo' ? '¡Copiado!' : 'Copiar código'}</span>
                </button>
              </div>
            </div>

            <div className="invitarCampoBloque">
              <span className="invitarEtiqueta">Enlace de invitación</span>
              <div className="invitarFilaCopiar">
                <div className="invitarEnlaceCaja" title={invitacion.enlace}>
                  <IconoEnlace />
                  <span>{enlaceVisible}</span>
                </div>
                <button
                  type="button"
                  className="invitarBotonCopiar"
                  onClick={() => copiarTexto(invitacion.enlace!, 'enlace')}
                >
                  <IconoCopiar />
                  <span>{copiado === 'enlace' ? '¡Copiado!' : 'Copiar enlace'}</span>
                </button>
              </div>
            </div>

            <div className="invitarEstadoFila">
              <span className="invitarEstadoPildora activa">
                <IconoCheckCirculo />
                <span>Invitación activa</span>
              </span>
              <span className="invitarEstadoSep" aria-hidden="true" />
              <button
                type="button"
                className="invitarRegenerarBtn"
                onClick={() => setConfirmarRegenerar(true)}
                disabled={regenerando}
              >
                <IconoRefrescar />
                <span>Regenerar código</span>
              </button>
            </div>
          </> : <div className="invitarInactivaBloque">
            <span className="invitarEstadoPildora inactiva">Invitación inactiva</span>
            <p>
              Este curso está en borrador y no acepta nuevas inscripciones. Publícalo desde Mis cursos para habilitar un código y enlace de invitación.
            </p>
          </div>}
        </article>

        <article className="invitarTarjeta invitarTarjetaInscritos">
          <div className="invitarTarjetaCabecera invitarTarjetaCabeceraEspaciada">
            <div className="invitarTarjetaCabeceraIzq">
              <span className="invitarIconoCaja"><IconoUsuarios /></span>
              <div className="invitarTarjetaTitulo">
                <h2>Estudiantes inscritos</h2>
                <p>Participantes en este curso.</p>
              </div>
            </div>
            <span className="invitarContadorPildora">{etiquetaInscritos(invitacion.cantidadInscritos)}</span>
          </div>

          <div className="invitarTarjetaCuerpoInscritos">
            {invitacion.cantidadInscritos === 0 ? <div className="invitarVacio">
              <span className="invitarVacioIcono"><IconoBirrete /></span>
              <h3>Aún no hay estudiantes inscritos</h3>
              <p>Comparte la invitación para que puedan unirse al curso.</p>
              <button
                type="button"
                className="invitarBotonParticipantes"
                onClick={() => ir(`/docente/cursos/${cursoId}/participantes`)}
              >
                <IconoUsuarios />
                <span>Ver participantes</span>
              </button>
            </div> : <div className="invitarResumenInscritos">
              <ul className="invitarListaRecientes">
                {recientes.map(p => <li key={p.inscripcionId} className="invitarItemReciente">
                  <div className="invitarItemDatos">
                    <strong>{p.nombre}</strong>
                    <small>{p.email}</small>
                  </div>
                  <span className="invitarItemFecha">{fecha(p.inscritoEn)}</span>
                </li>)}
              </ul>
              {invitacion.cantidadInscritos > recientes.length && (
                <p className="invitarMasInscritos">
                  y {invitacion.cantidadInscritos - recientes.length} {invitacion.cantidadInscritos - recientes.length === 1 ? 'estudiante más' : 'estudiantes más'}.
                </p>
              )}
              <button
                type="button"
                className="invitarBotonParticipantes"
                onClick={() => ir(`/docente/cursos/${cursoId}/participantes`)}
              >
                <IconoUsuarios />
                <span>Ver participantes</span>
              </button>
            </div>}
          </div>
        </article>
      </div>

      <aside className="invitarAvisoPrivacidad" aria-label="Aviso de privacidad">
        <IconoInfo />
        <p>Solo los estudiantes con acceso al curso podrán ver su contenido.</p>
      </aside>
    </>}

    <div className="invitarPie">
      <button type="button" className="invitarBotonVolver" onClick={() => ir('/docente/cursos')}>
        <span aria-hidden="true">←</span> Volver a Mis cursos
      </button>
    </div>

    <DialogoRegenerar
      abierto={confirmarRegenerar}
      ocupado={regenerando}
      onConfirmar={regenerar}
      onCancelar={() => setConfirmarRegenerar(false)}
    />
  </section>
}

import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { RecursoCurso } from '../types/cursos'
import './visor-recurso.css'

const VisorPdfCanvas = lazy(() => import('./VisorPdfCanvas'))

type Props = {
  recurso: Pick<RecursoCurso, 'titulo' | 'descripcion' | 'mimeType' | 'youtubeVideoId' | 'urlExterna'> & { subtipo: RecursoCurso['subtipo'] | 'VIDEO_LOCAL' }
  urlArchivo: string | null
  urlDescarga: string | null
  onCerrar: () => void
  integrado?: boolean
}

type EstadoCarga = {
  url: string
  blobUrl: string | null
  pdfBytes: ArrayBuffer | null
  error: string
}

export function VisorRecurso({ recurso, urlArchivo, urlDescarga, onCerrar, integrado = false }: Props) {
  const dialogoRef = useRef<HTMLDialogElement>(null)
  const [carga, setCarga] = useState<EstadoCarga | null>(null)
  const [errorVisual, setErrorVisual] = useState('')
  const [zoom, setZoom] = useState(1)
  const [paginaPdf, setPaginaPdf] = useState(1)
  const [totalPaginasPdf, setTotalPaginasPdf] = useState<number | null>(null)
  const [ampliado, setAmpliado] = useState(false)

  const videoId = recurso.youtubeVideoId
  const embed = videoId && /^[A-Za-z0-9_-]{11}$/.test(videoId)
    ? `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`
    : null
  const esPdf = recurso.mimeType === 'application/pdf'
  const esVideo = recurso.subtipo === 'VIDEO_YOUTUBE'
  const esVideoLocal = recurso.subtipo === 'VIDEO_LOCAL'
  const esImagen = recurso.subtipo === 'ARCHIVO' && !esPdf

  const imagenUrl = urlArchivo && carga?.url === urlArchivo ? carga.blobUrl : null
  const pdfBytes = urlArchivo && carga?.url === urlArchivo ? carga.pdfBytes : null
  const error = errorVisual || (urlArchivo && carga?.url === urlArchivo ? carga.error : '')
  const cargando = Boolean(urlArchivo) && !esVideoLocal && carga?.url !== urlArchivo

  const reportarError = useCallback((mensaje: string) => setErrorVisual(mensaje), [])
  const reportarTotalPaginas = useCallback((total: number) => {
    setTotalPaginasPdf(total)
    setPaginaPdf(actual => Math.max(1, Math.min(total, actual)))
  }, [])

  useEffect(() => {
    const dialogo = dialogoRef.current
    if (dialogo && !dialogo.open) dialogo.showModal()
    return () => { if (dialogo?.open) dialogo.close() }
  }, [])

  useEffect(() => {
    if (!urlArchivo || esVideoLocal) return
    const controlador = new AbortController()
    let objeto: string | null = null
    fetch(urlArchivo, { credentials: 'same-origin', signal: controlador.signal, cache: 'no-store' })
      .then(async respuesta => {
        if (!respuesta.ok) throw new Error('No se pudo cargar el recurso.')
        if (esPdf) {
          const bytes = await respuesta.arrayBuffer()
          if (controlador.signal.aborted) return
          setCarga({ url: urlArchivo, blobUrl: null, pdfBytes: bytes, error: '' })
        } else {
          const blob = await respuesta.blob()
          if (controlador.signal.aborted) return
          objeto = URL.createObjectURL(blob)
          setCarga({ url: urlArchivo, blobUrl: objeto, pdfBytes: null, error: '' })
        }
      })
      .catch(() => {
        if (!controlador.signal.aborted) {
          setCarga({
            url: urlArchivo,
            blobUrl: null,
            pdfBytes: null,
            error: 'No se pudo cargar el recurso. Comprueba tu acceso e inténtalo de nuevo.',
          })
        }
      })
    return () => {
      controlador.abort()
      if (objeto) URL.revokeObjectURL(objeto)
    }
  }, [urlArchivo, esPdf, esVideoLocal])

  const puedeZoom = (esPdf && Boolean(pdfBytes)) || (esImagen && Boolean(imagenUrl))
  const zoomMin = esPdf ? 0.6 : 0.5
  const zoomMax = esPdf ? 2.5 : 4

  if (integrado) return <div className="visorRecursoIntegrado" aria-label={`Reproductor de ${recurso.titulo}`}>
    {esVideo && embed && <iframe className="visorRecursoVideo" src={embed} title={recurso.titulo}
      allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />}
    {esVideoLocal && urlArchivo && <video controls preload="metadata" src={urlArchivo}
      aria-label={recurso.titulo} onError={() => setErrorVisual('No se pudo reproducir el video. Comprueba tu acceso e inténtalo de nuevo.')} />}
    {errorVisual && <p role="alert">{errorVisual}</p>}
  </div>

  return createPortal(<dialog
    ref={dialogoRef}
    className={`cursosDialogo visorRecurso${ampliado ? ' ampliado' : ''}${esVideo || esVideoLocal ? ' esVideo' : ''}`}
    aria-labelledby="visorRecursoTitulo"
    onCancel={evento => { evento.preventDefault(); onCerrar() }}
    onClick={evento => { if (evento.target === dialogoRef.current) onCerrar() }}
  >
    <header className="visorRecursoCabeza">
      <h2 id="visorRecursoTitulo">{recurso.titulo}</h2>
      <button type="button" className="visorRecursoCerrar" onClick={onCerrar} aria-label="Cerrar visor" title="Cerrar">×</button>
    </header>

    <div className="visorRecursoCuerpo">
      {cargando && <p role="status" className="visorRecursoEstado">Cargando recurso…</p>}
      {error && <p role="alert" className="visorRecursoEstado visorRecursoError">{error}</p>}

      {esPdf && pdfBytes && !error && (
        <Suspense fallback={<p role="status" className="visorRecursoEstado">Cargando visor PDF…</p>}>
          <VisorPdfCanvas
            datos={pdfBytes}
            titulo={recurso.titulo}
            pagina={paginaPdf}
            zoom={zoom}
            ampliado={ampliado}
            onTotalPaginas={reportarTotalPaginas}
            onError={reportarError}
          />
        </Suspense>
      )}

      {esImagen && imagenUrl && !error && (
        <div className="visorRecursoImagenArea">
          <img
            src={imagenUrl}
            alt={recurso.titulo}
            className="visorRecursoImagen"
            style={zoom === 1 ? undefined : { width: `${Math.round(zoom * 100)}%`, maxWidth: 'none', maxHeight: 'none' }}
            onError={() => setErrorVisual('No se pudo mostrar la imagen.')}
          />
        </div>
      )}

      {esVideo && (
        embed ? (
          <div className="visorRecursoVideoArea">
            <div className="visorRecursoVideoMarco">
              <iframe
                className="visorRecursoVideo"
                src={embed}
                title={recurso.titulo}
                allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </div>
          </div>
        ) : (
          <p role="alert" className="visorRecursoEstado visorRecursoError">
            Este video no permite reproducción integrada aquí. Puedes abrirlo directamente en YouTube.
          </p>
        )
      )}
      {esVideoLocal && urlArchivo && <div className="visorRecursoVideoArea"><video controls preload="metadata" src={urlArchivo} style={{ display: 'block', width: '100%', maxHeight: '70vh' }} onError={() => setErrorVisual('No se pudo reproducir el video. Comprueba tu acceso e inténtalo de nuevo.')} /></div>}
    </div>

    <footer className="visorRecursoAcciones">
      <div className="visorRecursoControlesIzq">
        {esPdf && totalPaginasPdf != null && (
          <div className="visorRecursoGrupo" aria-label="Navegación de páginas del documento">
            <button
              type="button"
              className="visorRecursoBtn"
              disabled={paginaPdf <= 1}
              onClick={() => setPaginaPdf(p => Math.max(1, p - 1))}
              aria-label="Página anterior"
              title="Página anterior"
            >‹</button>
            <span className="visorRecursoIndicador" aria-live="polite">
              Página {paginaPdf} de {totalPaginasPdf}
            </span>
            <button
              type="button"
              className="visorRecursoBtn"
              disabled={paginaPdf >= totalPaginasPdf}
              onClick={() => setPaginaPdf(p => Math.min(totalPaginasPdf, p + 1))}
              aria-label="Página siguiente"
              title="Página siguiente"
            >›</button>
          </div>
        )}

        {puedeZoom && (
          <div className="visorRecursoGrupo" aria-label="Controles de zoom">
            <button
              type="button"
              className="visorRecursoBtn"
              disabled={zoom <= zoomMin}
              onClick={() => setZoom(v => Math.max(zoomMin, Math.round((v - 0.25) * 100) / 100))}
              aria-label="Reducir zoom"
              title="Reducir zoom"
            >−</button>
            <span className="visorRecursoIndicador">{Math.round(zoom * 100)} %</span>
            <button
              type="button"
              className="visorRecursoBtn"
              disabled={zoom >= zoomMax}
              onClick={() => setZoom(v => Math.min(zoomMax, Math.round((v + 0.25) * 100) / 100))}
              aria-label="Aumentar zoom"
              title="Aumentar zoom"
            >+</button>
            {zoom !== 1 && (
              <button
                type="button"
                className="visorRecursoBtn visorRecursoBtnTexto"
                onClick={() => setZoom(1)}
                title="Volver al tamaño inicial"
              >Ajustar</button>
            )}
          </div>
        )}
      </div>

      <div className="visorRecursoControlesDer">
        {(esPdf || esImagen) && (
          <button
            type="button"
            className="visorRecursoBtn visorRecursoBtnTexto"
            onClick={() => setAmpliado(v => !v)}
          >
            {ampliado ? 'Reducir visor' : 'Ampliar visor'}
          </button>
        )}
        {urlDescarga && (
          <a href={urlDescarga} download className="visorRecursoBtn visorRecursoBtnTexto">
            Descargar
          </a>
        )}
        {esVideo && recurso.urlExterna && (
          <a
            href={recurso.urlExterna}
            target="_blank"
            rel="noopener noreferrer"
            className="visorRecursoBtn visorRecursoBtnTexto"
          >
            Abrir en YouTube ↗
          </a>
        )}
      </div>
    </footer>
  </dialog>, document.body)
}

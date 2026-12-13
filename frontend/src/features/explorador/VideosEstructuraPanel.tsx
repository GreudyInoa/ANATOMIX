import { useEffect, useState } from 'react'
import { api, type AdminVideo, type Pagina } from '../../lib/api'
import { MiniaturaVideo } from '../../components/MiniaturaVideo'

type Props = {
  unidadId: string
  modeloId: string
  onReproducir: (video: AdminVideo) => void
  pageSize?: number
}

const TAMANO_PAGINA_DEFECTO = 6

function construirUrlVideos(unidadId: string, modeloId: string, page: number, size: number): string {
  const params = new URLSearchParams({
    unidadId,
    modeloId,
    page: String(page),
    size: String(size),
  })
  return `/api/videos/publicados?${params.toString()}`
}

export function VideosEstructuraPanel({
  unidadId,
  modeloId,
  onReproducir,
  pageSize = TAMANO_PAGINA_DEFECTO,
}: Props) {
  const [pagina, setPagina] = useState<Pagina<AdminVideo> | null>(null)
  const [indiceEnPagina, setIndiceEnPagina] = useState(0)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [intentoRecarga, setIntentoRecarga] = useState(0)

  useEffect(() => {
    let vigente = true
    async function cargarInicial() {
      try {
        const generales = await api<Pagina<AdminVideo>>(construirUrlVideos(unidadId, modeloId, 0, pageSize))
        if (!vigente) return
        setPagina(generales)
        setIndiceEnPagina(0)
        setError('')
      } catch (err) {
        if (!vigente) return
        setPagina(null)
        setError(err instanceof Error ? err.message : 'No se pudieron cargar los videos educativos.')
      } finally {
        if (vigente) setCargando(false)
      }
    }
    void cargarInicial()
    return () => { vigente = false }
  }, [unidadId, modeloId, pageSize, intentoRecarga])

  async function cambiarPagina(nuevaPagina: number, nuevoIndice: number) {
    setCargando(true)
    setError('')
    try {
      const datos = await api<Pagina<AdminVideo>>(
          construirUrlVideos(unidadId, modeloId, nuevaPagina, pageSize),
      )
      setPagina(datos)
      const maximo = Math.max(0, datos.items.length - 1)
      setIndiceEnPagina(Math.min(nuevoIndice, maximo))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar la página de videos.')
    } finally {
      setCargando(false)
    }
  }

  function irAnterior() {
    if (!pagina || cargando) return
    if (indiceEnPagina > 0) {
      setIndiceEnPagina(indiceEnPagina - 1)
      return
    }
    if (pagina.page > 0) {
      void cambiarPagina(pagina.page - 1, pageSize - 1)
    }
  }

  function irSiguiente() {
    if (!pagina || cargando) return
    if (indiceEnPagina + 1 < pagina.items.length) {
      setIndiceEnPagina(indiceEnPagina + 1)
      return
    }
    if (pagina.page + 1 < pagina.totalPages) {
      void cambiarPagina(pagina.page + 1, 0)
    }
  }

  const videoActual = pagina && pagina.items.length > 0 ? pagina.items[indiceEnPagina] ?? pagina.items[0] : null
  const posicionGlobal = pagina ? pagina.page * pagina.size + indiceEnPagina + 1 : 0
  const totalVideos = pagina?.totalElements ?? 0
  const tieneAnterior = Boolean(pagina && (indiceEnPagina > 0 || pagina.page > 0))
  const tieneSiguiente = Boolean(
    pagina && (indiceEnPagina + 1 < pagina.items.length || pagina.page + 1 < pagina.totalPages),
  )

  if (error) {
    return (
      <div className="expVideoBloque">
        <div className="expVideoCard proximo" role="alert">
          <span className="expVideoMeta">
            <strong>Video explicativo</strong>
            <small>{error}</small>
          </span>
          <button
            type="button"
            className="expVideoPagBtn"
            onClick={() => {
              setCargando(true)
              setError('')
              setIntentoRecarga(n => n + 1)
            }}
          >
            Reintentar
          </button>
        </div>
      </div>
    )
  }

  if (cargando && !videoActual) {
    return (
      <div className="expVideoCard proximo" role="status">
        <span className="expVideoMeta">
          <strong>Video explicativo</strong>
          <small>Cargando videos disponibles…</small>
        </span>
      </div>
    )
  }

  if (!videoActual) {
    return (
      <div className="expVideoCard proximo" aria-label="Video explicativo próximamente">
        <span className="expVideoThumb" aria-hidden="true">
          <span className="expPlayCirculo">
            <svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor" aria-hidden="true">
              <polygon points="6 4 20 12 6 20 6 4" />
            </svg>
          </span>
        </span>
        <span className="expVideoMeta">
          <span className="expVideoMetaTop">
            <strong>Video explicativo</strong>
            <span className="expVideoProximoBadge">Próximamente</span>
          </span>
          <small>Próximamente incorporaremos videos para complementar tu aprendizaje.</small>
        </span>
      </div>
    )
  }

  return (
    <div className="expVideoBloque">
      <button
        type="button"
        className="expVideoCard disponible"
        onClick={() => onReproducir(videoActual)}
      >
        <span className="expVideoThumb" aria-hidden="true">
          <MiniaturaVideo key={videoActual.version} id={videoActual.id} youtubeId={videoActual.youtubeVideoId} version={videoActual.version} />
          <span className="expPlayCirculo">
            <svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor" aria-hidden="true">
              <polygon points="6 4 20 12 6 20 6 4" />
            </svg>
          </span>
        </span>
        <span className="expVideoMeta">
          <strong>Video explicativo</strong>
          <small>{videoActual.titulo}</small>
        </span>
      </button>

      {totalVideos > 1 && (
        <nav className="expVideoPaginacion" aria-label="Navegación de videos explicativos">
          <button
            type="button"
            className="expVideoPagBtn"
            disabled={!tieneAnterior || cargando}
            onClick={irAnterior}
          >
            Anterior
          </button>
          <span className="expVideoPagInfo">
            Video {posicionGlobal} de {totalVideos}
          </span>
          <button
            type="button"
            className="expVideoPagBtn"
            disabled={!tieneSiguiente || cargando}
            onClick={irSiguiente}
          >
            Siguiente
          </button>
        </nav>
      )}
    </div>
  )
}

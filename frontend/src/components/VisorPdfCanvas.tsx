import { useEffect, useRef, useState } from 'react'
import * as pdfjs from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

type Props = {
  datos: ArrayBuffer
  titulo: string
  pagina: number
  zoom: number
  ampliado: boolean
  onTotalPaginas: (total: number) => void
  onError: (mensaje: string) => void
}

export default function VisorPdfCanvas({
  datos,
  titulo,
  pagina,
  zoom,
  ampliado,
  onTotalPaginas,
  onError,
}: Props) {
  const areaRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [doc, setDoc] = useState<pdfjs.PDFDocumentProxy | null>(null)
  const [renderizando, setRenderizando] = useState(true)
  const [anchoArea, setAnchoArea] = useState(0)

  useEffect(() => {
    const area = areaRef.current
    if (!area) return
    const medir = () => setAnchoArea(Math.max(240, area.clientWidth - 32))
    medir()
    const obs = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(medir) : null
    obs?.observe(area)
    return () => obs?.disconnect()
  }, [ampliado])

  useEffect(() => {
    let cancelado = false
    const tarea = pdfjs.getDocument({ data: new Uint8Array(datos.slice(0)) })
    tarea.promise
      .then(documento => {
        if (cancelado) return
        setDoc(documento)
        onTotalPaginas(documento.numPages)
      })
      .catch(() => {
        if (!cancelado) onError('No se pudo renderizar el documento PDF. Puedes descargarlo para verlo.')
      })
    return () => {
      cancelado = true
      void tarea.destroy()
    }
  }, [datos, onTotalPaginas, onError])

  useEffect(() => {
    if (!doc || !canvasRef.current || anchoArea <= 0) return
    let cancelado = false
    let renderTask: pdfjs.RenderTask | null = null
    const numPagina = Math.max(1, Math.min(doc.numPages, pagina))

    doc.getPage(numPagina)
      .then(page => {
        if (cancelado || !canvasRef.current) return
        const baseViewport = page.getViewport({ scale: 1 })
        const escalaAjuste = Math.min(1.6, anchoArea / baseViewport.width)
        const escalaVisual = Math.max(0.4, escalaAjuste * zoom)
        const dpr = Math.min(window.devicePixelRatio || 1, 2)
        const viewport = page.getViewport({ scale: escalaVisual * dpr })

        const canvas = canvasRef.current
        const ctx = canvas.getContext('2d')
        if (!ctx) return

        canvas.width = Math.floor(viewport.width)
        canvas.height = Math.floor(viewport.height)
        canvas.style.width = `${Math.floor(viewport.width / dpr)}px`
        canvas.style.height = `${Math.floor(viewport.height / dpr)}px`

        renderTask = page.render({ canvasContext: ctx, viewport, canvas })
        return renderTask.promise
      })
      .then(() => {
        if (!cancelado) setRenderizando(false)
      })
      .catch(err => {
        if (!cancelado && err?.name !== 'RenderingCancelledException') {
          onError('No se pudo mostrar esta página del documento PDF.')
        }
      })

    return () => {
      cancelado = true
      renderTask?.cancel()
    }
  }, [doc, pagina, zoom, anchoArea, onError])

  return (
    <div ref={areaRef} className="visorRecursoPdfArea" aria-busy={renderizando}>
      {renderizando && !doc && <p role="status" className="visorRecursoEstado">Preparando documento…</p>}
      <canvas
        ref={canvasRef}
        hidden={renderizando && !doc}
        className="visorRecursoPdfCanvas"
        aria-label={`Documento ${titulo}, página ${pagina}`}
      />
    </div>
  )
}

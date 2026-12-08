import { useCallback, useEffect, useRef, useState, type ClipboardEvent } from 'react'
import { extraerTextoPlanoApunte, sanitizarHtmlApunte } from '../features/apuntes/sanitizarHtmlApunte'
import './editor-educativo-visual.css'

type BloqueEstilo = 'p' | 'h2' | 'h3'

type Props = {
  id?: string
  claveEdicion: string
  valorHtml: string
  onChange: (htmlSeguro: string) => void
  placeholder?: string
  deshabilitado?: boolean
  ariaLabelledBy?: string
}

function escaparTextoPlano(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function EditorEducativoVisual({
  id,
  claveEdicion,
  valorHtml,
  onChange,
  placeholder = 'Escribe las indicaciones o material de apoyo para este estudiante…',
  deshabilitado = false,
  ariaLabelledBy,
}: Props) {
  const editorRef = useRef<HTMLDivElement>(null)
  const claveSincronizadaRef = useRef<string | null>(null)
  const [bloque, setBloque] = useState<BloqueEstilo>('p')
  const [activos, setActivos] = useState({
    bold: false,
    italic: false,
    underline: false,
    ul: false,
    ol: false,
  })
  const vacio = !extraerTextoPlanoApunte(valorHtml)

  useEffect(() => {
    const el = editorRef.current
    if (!el) return
    if (claveSincronizadaRef.current === claveEdicion) return
    claveSincronizadaRef.current = claveEdicion
    el.innerHTML = sanitizarHtmlApunte(valorHtml)
  }, [claveEdicion, valorHtml])

  const actualizarEstado = useCallback(() => {
    try {
      const bloqueActual = (document.queryCommandValue('formatBlock') || 'p')
        .toLowerCase()
        .replace(/[<>]/g, '')
      setBloque(bloqueActual === 'h2' || bloqueActual === 'h3' ? bloqueActual : 'p')
      setActivos({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        ul: document.queryCommandState('insertUnorderedList'),
        ol: document.queryCommandState('insertOrderedList'),
      })
    } catch {
      // Compatibilidad con entornos sin queryCommandState (ej. jsdom)
    }
  }, [])

  const emitirCambio = useCallback(() => {
    const el = editorRef.current
    if (!el) return
    const limpio = sanitizarHtmlApunte(el.innerHTML)
    onChange(limpio)
  }, [onChange])

  function ejecutarComando(comando: string, valor?: string) {
    if (deshabilitado) return
    editorRef.current?.focus()
    try {
      document.execCommand(comando, false, valor)
    } catch {
      // Ignorar si execCommand no está implementado en entorno de pruebas
    }
    emitirCambio()
    actualizarEstado()
  }

  function aplicarBloque(nuevoBloque: BloqueEstilo) {
    if (deshabilitado) return
    setBloque(nuevoBloque)
    ejecutarComando('formatBlock', `<${nuevoBloque}>`)
  }

  function manejarPegado(ev: ClipboardEvent<HTMLDivElement>) {
    if (deshabilitado) return
    ev.preventDefault()
    const htmlPegado = ev.clipboardData.getData('text/html')
    const textoPlano = ev.clipboardData.getData('text/plain')
    let contenidoSeguro = ''

    if (htmlPegado && htmlPegado.trim()) {
      contenidoSeguro = sanitizarHtmlApunte(htmlPegado)
    } else if (textoPlano) {
      contenidoSeguro = textoPlano
        .replace(/\r\n/g, '\n')
        .split(/\n{2,}/)
        .map(p => `<p>${escaparTextoPlano(p).replace(/\n/g, '<br>')}</p>`)
        .join('')
    }

    if (!contenidoSeguro) return
    try {
      document.execCommand('insertHTML', false, contenidoSeguro)
    } catch {
      const el = editorRef.current
      if (el) el.innerHTML = sanitizarHtmlApunte(el.innerHTML + contenidoSeguro)
    }
    emitirCambio()
    actualizarEstado()
  }

  return (
    <div className={`axEdWrap${deshabilitado ? ' deshabilitado' : ''}`}>
      <div className="axEdBarra" role="toolbar" aria-label="Herramientas de formato">
        <select
          className="axEdEstiloSelect"
          aria-label="Estilo de texto"
          title="Estilo de texto"
          disabled={deshabilitado}
          value={bloque}
          onChange={ev => aplicarBloque(ev.target.value as BloqueEstilo)}
        >
          <option value="p">Texto normal</option>
          <option value="h2">Título</option>
          <option value="h3">Subtítulo</option>
        </select>

        <span className="axEdSep" aria-hidden="true" />

        <button
          type="button"
          className={`axEdBtn${activos.bold ? ' activo' : ''}`}
          aria-label="Negrita"
          aria-pressed={activos.bold}
          title="Negrita (Ctrl+B)"
          disabled={deshabilitado}
          onMouseDown={ev => ev.preventDefault()}
          onClick={() => ejecutarComando('bold')}
        >
          <strong>N</strong>
        </button>

        <button
          type="button"
          className={`axEdBtn${activos.italic ? ' activo' : ''}`}
          aria-label="Cursiva"
          aria-pressed={activos.italic}
          title="Cursiva (Ctrl+I)"
          disabled={deshabilitado}
          onMouseDown={ev => ev.preventDefault()}
          onClick={() => ejecutarComando('italic')}
        >
          <em>K</em>
        </button>

        <button
          type="button"
          className={`axEdBtn${activos.underline ? ' activo' : ''}`}
          aria-label="Subrayado"
          aria-pressed={activos.underline}
          title="Subrayado (Ctrl+U)"
          disabled={deshabilitado}
          onMouseDown={ev => ev.preventDefault()}
          onClick={() => ejecutarComando('underline')}
        >
          <span className="axEdSubrayado">S</span>
        </button>

        <span className="axEdSep" aria-hidden="true" />

        <button
          type="button"
          className={`axEdBtn${activos.ul ? ' activo' : ''}`}
          aria-label="Lista con viñetas"
          aria-pressed={activos.ul}
          title="Lista con viñetas"
          disabled={deshabilitado}
          onMouseDown={ev => ev.preventDefault()}
          onClick={() => ejecutarComando('insertUnorderedList')}
        >
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <line x1="9" y1="6" x2="20" y2="6" />
            <line x1="9" y1="12" x2="20" y2="12" />
            <line x1="9" y1="18" x2="20" y2="18" />
            <circle cx="4.5" cy="6" r="1.2" fill="currentColor" stroke="none" />
            <circle cx="4.5" cy="12" r="1.2" fill="currentColor" stroke="none" />
            <circle cx="4.5" cy="18" r="1.2" fill="currentColor" stroke="none" />
          </svg>
        </button>

        <button
          type="button"
          className={`axEdBtn${activos.ol ? ' activo' : ''}`}
          aria-label="Lista numerada"
          aria-pressed={activos.ol}
          title="Lista numerada"
          disabled={deshabilitado}
          onMouseDown={ev => ev.preventDefault()}
          onClick={() => ejecutarComando('insertOrderedList')}
        >
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <line x1="10" y1="6" x2="20" y2="6" />
            <line x1="10" y1="12" x2="20" y2="12" />
            <line x1="10" y1="18" x2="20" y2="18" />
            <path d="M4 6h1.5v4M4 10h2.5" strokeWidth="1.6" />
            <path d="M4 15.5c0-.8.6-1.3 1.4-1.3.7 0 1.3.4 1.3 1.1 0 .6-.4 1-1.1 1.4L4 18.2h2.8" strokeWidth="1.5" />
          </svg>
        </button>

        <span className="axEdSep" aria-hidden="true" />

        <button
          type="button"
          className="axEdBtn"
          aria-label="Deshacer"
          title="Deshacer (Ctrl+Z)"
          disabled={deshabilitado}
          onMouseDown={ev => ev.preventDefault()}
          onClick={() => ejecutarComando('undo')}
        >
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 7v6h6" />
            <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" />
          </svg>
        </button>

        <button
          type="button"
          className="axEdBtn"
          aria-label="Rehacer"
          title="Rehacer (Ctrl+Y)"
          disabled={deshabilitado}
          onMouseDown={ev => ev.preventDefault()}
          onClick={() => ejecutarComando('redo')}
        >
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 7v6h-6" />
            <path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 2.7" />
          </svg>
        </button>
      </div>

      <div className="axEdAreaWrap">
        {vacio && (
          <span className="axEdPlaceholder" aria-hidden="true">
            {placeholder}
          </span>
        )}
        <div
          ref={editorRef}
          id={id}
          role="textbox"
          aria-multiline="true"
          aria-labelledby={ariaLabelledBy}
          aria-disabled={deshabilitado}
          contentEditable={!deshabilitado}
          suppressContentEditableWarning
          className="axEdArea"
          onInput={emitirCambio}
          onKeyUp={actualizarEstado}
          onMouseUp={actualizarEstado}
          onFocus={actualizarEstado}
          onPaste={manejarPegado}
        />
      </div>
    </div>
  )
}

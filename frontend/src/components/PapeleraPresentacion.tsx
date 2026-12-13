import { formatearFechaHora, formatearFechaNumerica } from '../lib/formato'

const MS_HORA = 60 * 60 * 1000
const MS_DIA = 24 * MS_HORA
const MS_MINUTO = 60 * 1000
const MS_RETENCION_DOCENTE = 168 * MS_HORA

export type EstadoPlazoPapelera = {
  vencido: boolean
  nivel: 'normal' | 'ambar' | 'urgente' | 'vencido'
  etiqueta: string
}

export function formatearEliminacionPartes(valor: string | null): { fecha: string; hora: string } {
  if (!valor) return { fecha: '—', hora: '' }
  const completo = formatearFechaHora(valor, '')
  if (!completo) return { fecha: '—', hora: '' }
  const [fecha, hora = ''] = completo.split(', ')
  return { fecha: fecha || formatearFechaNumerica(valor, '—'), hora }
}

export function calcularTiempoRestantePapelera(entrada: {
  expiraEn?: string | null
  eliminadoEn?: string | null
  restauracionVencida?: boolean
}, ahoraMs: number): EstadoPlazoPapelera {
  const expiraMs = entrada.expiraEn
    ? Date.parse(entrada.expiraEn)
    : entrada.eliminadoEn
      ? Date.parse(entrada.eliminadoEn) + MS_RETENCION_DOCENTE
      : Number.NaN

  if (entrada.restauracionVencida || Number.isNaN(expiraMs) || expiraMs <= ahoraMs) {
    return { vencido: true, nivel: 'vencido', etiqueta: 'Plazo vencido' }
  }

  const restanteMs = expiraMs - ahoraMs
  let etiqueta: string
  if (restanteMs < MS_MINUTO) etiqueta = 'Menos de 1 minuto'
  else if (restanteMs < MS_HORA) {
    const mins = Math.floor(restanteMs / MS_MINUTO)
    etiqueta = `${mins} ${mins === 1 ? 'minuto' : 'minutos'}`
  } else if (restanteMs < MS_DIA) {
    const horas = Math.floor(restanteMs / MS_HORA)
    etiqueta = `${horas} ${horas === 1 ? 'hora' : 'horas'}`
  } else {
    const dias = Math.floor(restanteMs / MS_DIA)
    const horas = Math.floor((restanteMs % MS_DIA) / MS_HORA)
    const diasTexto = `${dias} ${dias === 1 ? 'día' : 'días'}`
    etiqueta = horas > 0 ? `${diasTexto} y ${horas} h` : diasTexto
  }

  return {
    vencido: false,
    nivel: restanteMs < MS_HORA ? 'urgente' : restanteMs < MS_DIA ? 'ambar' : 'normal',
    etiqueta,
  }
}

function IconoPlazo({ alerta }: { alerta: boolean }) {
  return alerta
    ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/><path d="M12 9v4M12 17h.01"/></svg>
    : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
}

export function FechaEliminacion({ valor }: { valor: string | null }) {
  const partes = formatearEliminacionPartes(valor)
  return <div className="papFechaTexto"><span>{partes.fecha}</span>{partes.hora && <small>{partes.hora}</small>}</div>
}

export function TiempoRestante({ plazo }: { plazo: EstadoPlazoPapelera | null }) {
  if (!plazo) return <span className="papPlazo normal">Sin vencimiento</span>
  return <span className={`papPlazo ${plazo.nivel}`}>
    {plazo.nivel !== 'normal' && <IconoPlazo alerta={plazo.nivel === 'urgente' || plazo.nivel === 'vencido'} />}
    <span>{plazo.etiqueta}</span>
  </span>
}

export function PaginacionPapelera({ pagina, totalPaginas, onPagina }: {
  pagina: number
  totalPaginas: number
  onPagina: (pagina: number) => void
}) {
  if (totalPaginas <= 1) return null
  return <nav className="papPaginacion" aria-label="Paginación de papelera">
    <button type="button" className="papPagBtn" disabled={pagina === 0} onClick={() => onPagina(pagina - 1)}>Anterior</button>
    <span className="papPagActual">Página {pagina + 1}</span>
    <button type="button" className="papPagBtn" disabled={pagina + 1 >= totalPaginas} onClick={() => onPagina(pagina + 1)}>Siguiente</button>
  </nav>
}

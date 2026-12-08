const ZONA_HORARIA = 'America/Santiago'

export function formatearFechaCorta(valor: string | null | undefined, vacio = '—'): string {
  if (!valor) return vacio
  const fecha = new Date(valor)
  if (Number.isNaN(fecha.getTime())) return vacio
  return new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium', timeZone: ZONA_HORARIA }).format(fecha)
}

export function formatearFechaNumerica(valor: string | null | undefined, vacio = 'Sin fecha límite'): string {
  if (!valor) return vacio
  const fecha = new Date(valor)
  if (Number.isNaN(fecha.getTime())) return vacio
  const partes = new Intl.DateTimeFormat('es-CL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: ZONA_HORARIA,
  }).formatToParts(fecha)
  const dia = partes.find(p => p.type === 'day')?.value ?? ''
  const mes = partes.find(p => p.type === 'month')?.value ?? ''
  const anio = partes.find(p => p.type === 'year')?.value ?? ''
  return dia && mes && anio ? `${dia}/${mes}/${anio}` : vacio
}

export function formatearFechaHora(valor: string | null | undefined, vacio = '—'): string {
  if (!valor) return vacio
  const fecha = new Date(valor)
  if (Number.isNaN(fecha.getTime())) return vacio
  const partes = new Intl.DateTimeFormat('es-CL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: ZONA_HORARIA,
  }).formatToParts(fecha)
  const get = (tipo: string) => partes.find(p => p.type === tipo)?.value ?? ''
  const dia = get('day')
  const mes = get('month')
  const anio = get('year')
  const hora = get('hour').padStart(2, '0')
  const minuto = get('minute').padStart(2, '0')
  const periodoCrudo = get('dayPeriod').toLowerCase()
  const periodo = periodoCrudo.includes('p') ? 'p. m.' : 'a. m.'
  return dia && mes && anio && hora && minuto ? `${dia}/${mes}/${anio}, ${hora}:${minuto} ${periodo}` : vacio
}

export function formatearTamanoArchivo(bytes: number | null | undefined): string {
  if (bytes == null || bytes <= 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace('.', ',')} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`
}

export function formatearTiempoRestante(segundos: number): string {
  const s = Math.max(0, Math.floor(segundos))
  const horas = Math.floor(s / 3600)
  const mins = Math.floor((s % 3600) / 60)
  const segs = s % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return horas > 0 ? `${pad(horas)}:${pad(mins)}:${pad(segs)}` : `${pad(mins)}:${pad(segs)}`
}

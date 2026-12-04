const ZONA_HORARIA = 'America/Santiago'

export function formatearFechaCorta(valor: string | null | undefined, vacio = '—'): string {
  if (!valor) return vacio
  const fecha = new Date(valor)
  if (Number.isNaN(fecha.getTime())) return vacio
  return new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium', timeZone: ZONA_HORARIA }).format(fecha)
}

export function formatearFechaHora(valor: string | null | undefined, vacio = '—'): string {
  if (!valor) return vacio
  const fecha = new Date(valor)
  if (Number.isNaN(fecha.getTime())) return vacio
  return new Intl.DateTimeFormat('es-CL', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: ZONA_HORARIA,
  }).format(fecha)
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

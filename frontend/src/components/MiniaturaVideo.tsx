import { useState } from 'react'

export function MiniaturaVideo({ id, youtubeId, version, administracion = false }: { id: string; youtubeId: string | null; version: number; administracion?: boolean }) {
  const [fallo, setFallo] = useState(false)
  const src = youtubeId ? `https://img.youtube.com/vi/${youtubeId}/mqdefault.jpg`
    : `/api/${administracion ? 'admin/videos' : 'videos'}/${id}/miniatura?v=${version}`
  return fallo ? <span aria-hidden="true">▶</span> : <img src={src} alt="" loading="lazy" onError={() => setFallo(true)} />
}

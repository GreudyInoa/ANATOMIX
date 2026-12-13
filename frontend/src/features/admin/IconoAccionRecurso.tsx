export type AccionRecurso = 'PUBLICAR' | 'BORRADOR' | 'RESTAURAR' | 'ELIMINAR'

export function IconoAccionRecurso({ accion }: { accion: AccionRecurso }) {
  return <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{accion === 'PUBLICAR' ? <path d="m8 5 11 7-11 7z"/> : accion === 'BORRADOR' ? <><path d="M12 20H5a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9l5 5v5"/><path d="M14 2v5h5M13 19l5.8-5.8a1.4 1.4 0 0 1 2 2L15 21l-3 1z"/></> : accion === 'RESTAURAR' ? <><path d="M4 11a8 8 0 1 1 2 6"/><path d="M4 4v7h7"/></> : <><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7"/><path d="M10 11v5m4-5v5"/></>}</svg>
}

export function IconoMasAcciones() {
  return <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>
}

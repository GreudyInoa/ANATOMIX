export function sincronizarFiltrosRecursosUrl(modeloId: string, estado: string, orden: string, busqueda?: string, pagina?: number) {
  const url = new URL(location.href)
  if (modeloId) url.searchParams.set('modeloId', modeloId)
  else url.searchParams.delete('modeloId')
  if (estado) url.searchParams.set('estado', estado)
  else url.searchParams.delete('estado')
  if (orden !== 'actualizadoEn,desc') url.searchParams.set('sort', orden)
  else url.searchParams.delete('sort')
  if (busqueda !== undefined) {
    if (busqueda.trim()) url.searchParams.set('q', busqueda.trim())
    else url.searchParams.delete('q')
  }
  if (pagina !== undefined) {
    if (pagina > 0) url.searchParams.set('page', String(pagina))
    else url.searchParams.delete('page')
  }
  const destino = `${url.pathname}${url.search}`
  if (`${location.pathname}${location.search}` !== destino) history.replaceState(history.state, '', destino)
}

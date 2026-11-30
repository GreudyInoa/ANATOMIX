const ETIQUETAS_PERMITIDAS = new Set([
  'P', 'BR', 'STRONG', 'B', 'EM', 'I', 'U', 'UL', 'OL', 'LI', 'H2', 'H3', 'H4',
])

const BLOQUES_BLOQUEADOS = new Set([
  'SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'FORM', 'TEMPLATE',
])

function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function limpiarNodo(nodo: Node, doc: Document): Node | null {
  if (nodo.nodeType === Node.TEXT_NODE) {
    return doc.createTextNode(nodo.textContent ?? '')
  }
  if (nodo.nodeType !== Node.ELEMENT_NODE) return null

  const el = nodo as HTMLElement
  let tag = el.tagName.toUpperCase()
  if (BLOQUES_BLOQUEADOS.has(tag)) return null
  if (tag === 'DIV') tag = 'P'
  if (tag === 'H1') tag = 'H2'

  const fragmento = doc.createDocumentFragment()
  for (const hijo of Array.from(el.childNodes)) {
    const limpio = limpiarNodo(hijo, doc)
    if (limpio) fragmento.appendChild(limpio)
  }

  if (!ETIQUETAS_PERMITIDAS.has(tag)) {
    return fragmento
  }
  if (tag === 'BR') {
    return doc.createElement('br')
  }
  const destino = doc.createElement(tag.toLowerCase())
  destino.appendChild(fragmento)
  return destino
}

export function sanitizarHtmlApunte(entrada: string): string {
  if (!entrada || !entrada.trim()) return ''
  const pareceHtml = /<\/?[a-z][\s\S]*?>/i.test(entrada)
  if (!pareceHtml) {
    return entrada
      .trim()
      .split(/\n{2,}/)
      .map(bloque => `<p>${escaparHtml(bloque).replace(/\n/g, '<br>')}</p>`)
      .join('')
  }
  const parser = new DOMParser()
  const parsed = parser.parseFromString(`<div>${entrada}</div>`, 'text/html')
  const contenedor = document.createElement('div')
  const origen = parsed.body.firstElementChild
  if (origen) {
    for (const hijo of Array.from(origen.childNodes)) {
      const limpio = limpiarNodo(hijo, document)
      if (limpio) contenedor.appendChild(limpio)
    }
  }
  return contenedor.innerHTML.trim()
}

export function extraerTextoPlanoApunte(contenido: string): string {
  if (!contenido) return ''
  const parser = new DOMParser()
  const parsed = parser.parseFromString(`<div>${contenido}</div>`, 'text/html')
  return (parsed.body.textContent ?? '').replace(/\s+/g, ' ').trim()
}

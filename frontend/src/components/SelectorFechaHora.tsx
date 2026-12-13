import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import './selector-fecha-hora.css'

export type PeriodoHorario = 'AM' | 'PM'

export type FechaHoraSegmentos = {
  dia: string
  mes: string
  anio: string
  hora: string
  minuto: string
  periodo: PeriodoHorario
}

export type ResultadoValidacionFechaHora =
  | { valida: true; iso: string; fechaLocal: Date }
  | { valida: false; error: string }

const MESES_ES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
] as const

const DIAS_SEMANA = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'] as const

const HORAS_12 = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'))
const MINUTOS_60 = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'))

const pad2 = (n: number) => String(n).padStart(2, '0')

export function esBisiesto(anio: number): boolean {
  return (anio % 4 === 0 && anio % 100 !== 0) || anio % 400 === 0
}

export function diasEnMes(anio: number, mes: number): number {
  if (mes === 2) return esBisiesto(anio) ? 29 : 28
  if (mes === 4 || mes === 6 || mes === 9 || mes === 11) return 30
  return 31
}

export function convertir12a24(hora12: number, periodo: PeriodoHorario): number {
  if (periodo === 'AM') return hora12 === 12 ? 0 : hora12
  return hora12 === 12 ? 12 : hora12 + 12
}

export function convertir24a12(hora24: number): { hora: string; periodo: PeriodoHorario } {
  const periodo: PeriodoHorario = hora24 >= 12 ? 'PM' : 'AM'
  const h12 = hora24 % 12 === 0 ? 12 : hora24 % 12
  return { hora: pad2(h12), periodo }
}

const ZONA_CHILE = 'America/Santiago'

const formateadorPartesChile = new Intl.DateTimeFormat('en-US', {
  timeZone: ZONA_CHILE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

function partesEnChile(fecha: Date): { anio: number; mes: number; dia: number; hora24: number; minuto: number } {
  const partes = formateadorPartesChile.formatToParts(fecha)
  const num = (tipo: string) => Number(partes.find(p => p.type === tipo)?.value ?? '0')
  const horaCruda = num('hour')
  return {
    anio: num('year'),
    mes: num('month'),
    dia: num('day'),
    hora24: horaCruda === 24 ? 0 : horaCruda,
    minuto: num('minute'),
  }
}

/** Convierte una fecha/hora de pared en America/Santiago a instante UTC exacto, detectando huecos DST. */
function resolverInstanteChile(anio: number, mes: number, dia: number, hora24: number, minuto: number): Date | null {
  const objetivoMs = Date.UTC(anio, mes - 1, dia, hora24, minuto, 0, 0)
  let estimadoMs = objetivoMs
  for (let i = 0; i < 3; i += 1) {
    const p = partesEnChile(new Date(estimadoMs))
    const enChileMs = Date.UTC(p.anio, p.mes - 1, p.dia, p.hora24, p.minuto, 0, 0)
    const diff = objetivoMs - enChileMs
    if (diff === 0) {
      return new Date(estimadoMs)
    }
    estimadoMs += diff
  }
  const final = new Date(estimadoMs)
  const p = partesEnChile(final)
  if (p.anio !== anio || p.mes !== mes || p.dia !== dia || p.hora24 !== hora24 || p.minuto !== minuto) {
    return null
  }
  return final
}

export function segmentosDesdeFecha(fecha: Date): FechaHoraSegmentos {
  const p = partesEnChile(fecha)
  const { hora, periodo } = convertir24a12(p.hora24)
  return {
    dia: pad2(p.dia),
    mes: pad2(p.mes),
    anio: String(p.anio),
    hora,
    minuto: pad2(p.minuto),
    periodo,
  }
}

export function validarSegmentosFechaHora(seg: FechaHoraSegmentos): ResultadoValidacionFechaHora {
  if (!seg.dia.trim() || !seg.mes.trim() || !seg.anio.trim()) {
    return { valida: false, error: 'Ingresa una fecha válida.' }
  }
  if (!seg.hora.trim() || !seg.minuto.trim() || (seg.periodo !== 'AM' && seg.periodo !== 'PM')) {
    return { valida: false, error: 'Ingresa una hora válida.' }
  }
  if (!/^\d{1,2}$/.test(seg.dia) || !/^\d{1,2}$/.test(seg.mes) || !/^\d{4}$/.test(seg.anio)) {
    return { valida: false, error: 'Ingresa una fecha válida en formato DD/MM/AAAA.' }
  }
  if (!/^\d{1,2}$/.test(seg.hora) || !/^\d{1,2}$/.test(seg.minuto)) {
    return { valida: false, error: 'Ingresa una hora válida.' }
  }

  const dia = Number(seg.dia)
  const mes = Number(seg.mes)
  const anio = Number(seg.anio)
  const hora12 = Number(seg.hora)
  const minuto = Number(seg.minuto)

  if (mes < 1 || mes > 12) {
    return { valida: false, error: 'El mes debe estar entre 01 y 12.' }
  }
  const maxDias = diasEnMes(anio, mes)
  if (dia < 1 || dia > maxDias) {
    return { valida: false, error: `El día ${pad2(dia)} no existe en ${MESES_ES[mes - 1].toLowerCase()} de ${anio}.` }
  }
  if (hora12 < 1 || hora12 > 12) {
    return { valida: false, error: 'La hora debe estar entre 01 y 12.' }
  }
  if (minuto < 0 || minuto > 59) {
    return { valida: false, error: 'Los minutos deben estar entre 00 y 59.' }
  }

  const hora24 = convertir12a24(hora12, seg.periodo)
  const instante = resolverInstanteChile(anio, mes, dia, hora24, minuto)
  if (!instante || Number.isNaN(instante.getTime())) {
    return { valida: false, error: 'La fecha y hora ingresadas no existen por el cambio de horario en Chile.' }
  }

  return { valida: true, iso: instante.toISOString(), fechaLocal: instante }
}

type Props = {
  valor: FechaHoraSegmentos
  fechaMinimaMs?: number | null
  deshabilitado?: boolean
  invalido?: boolean
  soloFecha?: boolean
  etiquetaFecha?: string
  onChange: (nuevo: FechaHoraSegmentos) => void
}

export function SelectorFechaHora({
  valor,
  fechaMinimaMs = null,
  deshabilitado = false,
  invalido = false,
  soloFecha = false,
  etiquetaFecha = 'Nueva fecha límite (DD/MM/AAAA)',
  onChange,
}: Props) {
  const [popover, setPopover] = useState<'calendario' | 'reloj' | null>(null)
  const [mesVisible, setMesVisible] = useState(() => {
    const res = validarSegmentosFechaHora(valor)
    const base = res.valida ? res.fechaLocal : new Date()
    return { anio: base.getFullYear(), mes: base.getMonth() + 1 }
  })
  const [posicion, setPosicion] = useState<{ top?: number; bottom?: number; left: number }>({ top: 0, left: 0 })

  const diaRef = useRef<HTMLInputElement>(null)
  const mesRef = useRef<HTMLInputElement>(null)
  const anioRef = useRef<HTMLInputElement>(null)
  const horaRef = useRef<HTMLInputElement>(null)
  const minRef = useRef<HTMLInputElement>(null)
  const btnCalRef = useRef<HTMLButtonElement>(null)
  const btnRelojRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  const refs = soloFecha ? [diaRef, mesRef, anioRef] : [diaRef, mesRef, anioRef, horaRef, minRef]

  useEffect(() => {
    if (!popover) return
    const disparador = popover === 'calendario' ? btnCalRef.current : btnRelojRef.current
    const anchoPanel = popover === 'calendario' ? 286 : 264
    const altoEstimado = popover === 'calendario' ? 304 : 254

    const posicionar = () => {
      const rect = disparador?.getBoundingClientRect()
      if (!rect) return
      const margen = 12
      const espacioInf = window.innerHeight - rect.bottom - margen
      const espacioSup = rect.top - margen
      const abrirAbajo = espacioInf >= altoEstimado || espacioInf >= espacioSup
      const left = Math.min(
        Math.max(margen, rect.right - anchoPanel),
        window.innerWidth - anchoPanel - margen,
      )
      if (abrirAbajo) {
        setPosicion({ top: rect.bottom + 6, left })
      } else {
        setPosicion({ bottom: window.innerHeight - rect.top + 6, left })
      }
    }

    posicionar()

    const alClickFuera = (ev: PointerEvent) => {
      const target = ev.target as Node
      if (
        panelRef.current?.contains(target)
        || btnCalRef.current?.contains(target)
        || btnRelojRef.current?.contains(target)
      ) {
        return
      }
      setPopover(null)
    }

    const alEscape = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault()
        ev.stopPropagation()
        const regresarA = popover === 'calendario' ? btnCalRef.current : btnRelojRef.current
        setPopover(null)
        regresarA?.focus()
      }
    }

    document.addEventListener('pointerdown', alClickFuera, true)
    document.addEventListener('keydown', alEscape, true)
    window.addEventListener('resize', posicionar)
    window.addEventListener('scroll', posicionar, true)

    return () => {
      document.removeEventListener('pointerdown', alClickFuera, true)
      document.removeEventListener('keydown', alEscape, true)
      window.removeEventListener('resize', posicionar)
      window.removeEventListener('scroll', posicionar, true)
    }
  }, [popover])

  function actualizarSegmento(campo: 'dia' | 'mes' | 'anio' | 'hora' | 'minuto', raw: string, maxLen: number, idx: number) {
    const digitos = raw.replace(/\D/g, '').slice(0, maxLen)
    const siguiente = { ...valor, [campo]: digitos }
    onChange(siguiente)
    if (digitos.length === maxLen && idx < refs.length - 1) {
      refs[idx + 1].current?.focus()
      refs[idx + 1].current?.select()
    }
  }

  function manejarTeclaSegmento(
    ev: ReactKeyboardEvent<HTMLInputElement>,
    idx: number,
    campo: 'dia' | 'mes' | 'anio' | 'hora' | 'minuto',
  ) {
    const input = ev.currentTarget
    if ((ev.key === '/' || ev.key === ':' || ev.key === 'ArrowRight') && idx < refs.length - 1) {
      if (ev.key !== 'ArrowRight' || input.selectionStart === input.value.length) {
        ev.preventDefault()
        refs[idx + 1].current?.focus()
        refs[idx + 1].current?.select()
      }
    } else if (ev.key === 'ArrowLeft' && idx > 0 && input.selectionStart === 0) {
      ev.preventDefault()
      refs[idx - 1].current?.focus()
      refs[idx - 1].current?.select()
    } else if (ev.key === 'Backspace' && input.value === '' && idx > 0) {
      ev.preventDefault()
      refs[idx - 1].current?.focus()
    } else if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') {
      ev.preventDefault()
      const delta = ev.key === 'ArrowUp' ? 1 : -1
      const actual = Number(valor[campo] || '0')
      if (campo === 'dia') {
        const anioNum = Number(valor.anio) || new Date().getFullYear()
        const mesNum = Math.min(12, Math.max(1, Number(valor.mes) || 1))
        const maxD = diasEnMes(anioNum, mesNum)
        const next = ((actual - 1 + delta + maxD) % maxD) + 1
        onChange({ ...valor, dia: pad2(next) })
      } else if (campo === 'mes') {
        const next = ((actual - 1 + delta + 12) % 12) + 1
        onChange({ ...valor, mes: pad2(next) })
      } else if (campo === 'anio') {
        const base = actual >= 2000 ? actual : new Date().getFullYear()
        onChange({ ...valor, anio: String(Math.max(2000, Math.min(2100, base + delta))) })
      } else if (campo === 'hora') {
        const base = actual >= 1 && actual <= 12 ? actual : 12
        const next = ((base - 1 + delta + 12) % 12) + 1
        onChange({ ...valor, hora: pad2(next) })
      } else if (campo === 'minuto') {
        const next = (actual + delta + 60) % 60
        onChange({ ...valor, minuto: pad2(next) })
      }
    }
  }

  function abrirCalendario() {
    if (deshabilitado) return
    if (popover === 'calendario') {
      setPopover(null)
      return
    }
    const anioNum = Number(valor.anio)
    const mesNum = Number(valor.mes)
    if (anioNum >= 2000 && anioNum <= 2100 && mesNum >= 1 && mesNum <= 12) {
      setMesVisible({ anio: anioNum, mes: mesNum })
    } else {
      const hoy = new Date()
      setMesVisible({ anio: hoy.getFullYear(), mes: hoy.getMonth() + 1 })
    }
    setPopover('calendario')
  }

  function cambiarMes(delta: number) {
    setMesVisible(actual => {
      let nuevoMes = actual.mes + delta
      let nuevoAnio = actual.anio
      if (nuevoMes < 1) {
        nuevoMes = 12
        nuevoAnio -= 1
      } else if (nuevoMes > 12) {
        nuevoMes = 1
        nuevoAnio += 1
      }
      return { anio: nuevoAnio, mes: nuevoMes }
    })
  }

  const celdasMes = useMemo(() => {
    const primero = new Date(mesVisible.anio, mesVisible.mes - 1, 1)
    const offset = (primero.getDay() + 6) % 7
    const total = diasEnMes(mesVisible.anio, mesVisible.mes)
    const celdas: (number | null)[] = []
    for (let i = 0; i < offset; i += 1) celdas.push(null)
    for (let d = 1; d <= total; d += 1) celdas.push(d)
    return celdas
  }, [mesVisible])

  const hoy = new Date()
  const estiloPopover: CSSProperties = {
    left: `${posicion.left}px`,
    ...(posicion.top !== undefined ? { top: `${posicion.top}px` } : { bottom: `${posicion.bottom}px` }),
  }

  return (
    <div className={`axFhGrid${soloFecha ? ' soloFecha' : ''}`}>
      <div className="axFhGrupo">
        <span className="axFhEtiqueta">{etiquetaFecha}</span>
        <div className={`axFhCaja${deshabilitado ? ' deshabilitado' : ''}${invalido ? ' invalido' : ''}`}>
          <div className="axFhSegmentos" role="group" aria-label="Fecha en formato día, mes y año">
            <input
              ref={diaRef}
              type="text"
              inputMode="numeric"
              className="axFhSeg axFhSeg2"
              aria-label="Día"
              placeholder="DD"
              value={valor.dia}
              disabled={deshabilitado}
              onFocus={ev => ev.target.select()}
              onChange={ev => actualizarSegmento('dia', ev.target.value, 2, 0)}
              onKeyDown={ev => manejarTeclaSegmento(ev, 0, 'dia')}
            />
            <span className="axFhSep" aria-hidden="true">/</span>
            <input
              ref={mesRef}
              type="text"
              inputMode="numeric"
              className="axFhSeg axFhSeg2"
              aria-label="Mes"
              placeholder="MM"
              value={valor.mes}
              disabled={deshabilitado}
              onFocus={ev => ev.target.select()}
              onChange={ev => actualizarSegmento('mes', ev.target.value, 2, 1)}
              onKeyDown={ev => manejarTeclaSegmento(ev, 1, 'mes')}
            />
            <span className="axFhSep" aria-hidden="true">/</span>
            <input
              ref={anioRef}
              type="text"
              inputMode="numeric"
              className="axFhSeg axFhSeg4"
              aria-label="Año"
              placeholder="AAAA"
              value={valor.anio}
              disabled={deshabilitado}
              onFocus={ev => ev.target.select()}
              onChange={ev => actualizarSegmento('anio', ev.target.value, 4, 2)}
              onKeyDown={ev => manejarTeclaSegmento(ev, 2, 'anio')}
            />
          </div>
          <button
            ref={btnCalRef}
            type="button"
            className={`axFhIconBtn${popover === 'calendario' ? ' activo' : ''}`}
            aria-label="Abrir calendario visual"
            aria-expanded={popover === 'calendario'}
            title="Seleccionar fecha en calendario"
            disabled={deshabilitado}
            onClick={abrirCalendario}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          </button>
        </div>
      </div>

      {!soloFecha && <div className="axFhGrupo">
        <span className="axFhEtiqueta">Hora</span>
        <div className={`axFhCaja${deshabilitado ? ' deshabilitado' : ''}${invalido ? ' invalido' : ''}`}>
          <div className="axFhSegmentos" role="group" aria-label="Hora en formato de 12 horas">
            <input
              ref={horaRef}
              type="text"
              inputMode="numeric"
              className="axFhSeg axFhSeg2"
              aria-label="Hora"
              placeholder="hh"
              value={valor.hora}
              disabled={deshabilitado}
              onFocus={ev => ev.target.select()}
              onChange={ev => actualizarSegmento('hora', ev.target.value, 2, 3)}
              onKeyDown={ev => manejarTeclaSegmento(ev, 3, 'hora')}
            />
            <span className="axFhSep" aria-hidden="true">:</span>
            <input
              ref={minRef}
              type="text"
              inputMode="numeric"
              className="axFhSeg axFhSeg2"
              aria-label="Minutos"
              placeholder="mm"
              value={valor.minuto}
              disabled={deshabilitado}
              onFocus={ev => ev.target.select()}
              onChange={ev => actualizarSegmento('minuto', ev.target.value, 2, 4)}
              onKeyDown={ev => manejarTeclaSegmento(ev, 4, 'minuto')}
            />
            <button
              type="button"
              className="axFhPeriodoBtn"
              aria-label={`Período horario, actual ${valor.periodo}`}
              title="Cambiar entre AM y PM"
              disabled={deshabilitado}
              onClick={() => onChange({ ...valor, periodo: valor.periodo === 'AM' ? 'PM' : 'AM' })}
              onKeyDown={ev => {
                if (ev.key === 'a' || ev.key === 'A') {
                  ev.preventDefault()
                  onChange({ ...valor, periodo: 'AM' })
                } else if (ev.key === 'p' || ev.key === 'P') {
                  ev.preventDefault()
                  onChange({ ...valor, periodo: 'PM' })
                } else if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') {
                  ev.preventDefault()
                  onChange({ ...valor, periodo: valor.periodo === 'AM' ? 'PM' : 'AM' })
                }
              }}
            >
              {valor.periodo}
            </button>
          </div>
          <button
            ref={btnRelojRef}
            type="button"
            className={`axFhIconBtn${popover === 'reloj' ? ' activo' : ''}`}
            aria-label="Abrir selector visual de hora"
            aria-expanded={popover === 'reloj'}
            title="Seleccionar hora, minutos y período"
            disabled={deshabilitado}
            onClick={() => !deshabilitado && setPopover(actual => actual === 'reloj' ? null : 'reloj')}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
          </button>
        </div>
      </div>}

      {popover === 'calendario' && createPortal(
        <div ref={panelRef} className="axFhPopover axFhCalendario" style={estiloPopover} role="dialog" aria-label="Calendario">
          <div className="axFhCalHeader">
            <button type="button" className="axFhCalNav" aria-label="Mes anterior" onClick={() => cambiarMes(-1)}>‹</button>
            <strong>{MESES_ES[mesVisible.mes - 1]} {mesVisible.anio}</strong>
            <button type="button" className="axFhCalNav" aria-label="Mes siguiente" onClick={() => cambiarMes(1)}>›</button>
          </div>
          <div className="axFhCalSemana" aria-hidden="true">
            {DIAS_SEMANA.map(d => <span key={d}>{d}</span>)}
          </div>
          <div className="axFhCalDias">
            {celdasMes.map((diaNum, i) => {
              if (diaNum === null) return <span key={`v-${i}`} />
              const finDeDiaMs = new Date(mesVisible.anio, mesVisible.mes - 1, diaNum, 23, 59, 0, 0).getTime()
              const bloqueado = fechaMinimaMs !== null && finDeDiaMs <= fechaMinimaMs
              const esSeleccionado =
                Number(valor.anio) === mesVisible.anio
                && Number(valor.mes) === mesVisible.mes
                && Number(valor.dia) === diaNum
              const esHoy =
                hoy.getFullYear() === mesVisible.anio
                && hoy.getMonth() + 1 === mesVisible.mes
                && hoy.getDate() === diaNum
              return (
                <button
                  key={diaNum}
                  type="button"
                  disabled={bloqueado}
                  className={`axFhCalDia${esSeleccionado ? ' elegido' : ''}${esHoy ? ' hoy' : ''}`}
                  aria-pressed={esSeleccionado}
                  onClick={() => {
                    onChange({
                      ...valor,
                      dia: pad2(diaNum),
                      mes: pad2(mesVisible.mes),
                      anio: String(mesVisible.anio),
                    })
                    setPopover(null)
                  }}
                >
                  {diaNum}
                </button>
              )
            })}
          </div>
        </div>,
        document.body,
      )}

      {popover === 'reloj' && createPortal(
        <div ref={panelRef} className="axFhPopover axFhReloj axFhReloj12" style={estiloPopover} role="dialog" aria-label="Selector de hora">
          <div className="axFhRelojCol">
            <span className="axFhRelojTitulo">Hora</span>
            <div className="axFhRelojLista">
              {HORAS_12.map(h => {
                const activa = valor.hora.padStart(2, '0') === h
                return (
                  <button
                    key={h}
                    type="button"
                    className={`axFhRelojItem${activa ? ' elegido' : ''}`}
                    aria-pressed={activa}
                    onClick={() => onChange({ ...valor, hora: h })}
                  >
                    {h}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="axFhRelojCol">
            <span className="axFhRelojTitulo">Minutos</span>
            <div className="axFhRelojLista">
              {MINUTOS_60.map(m => {
                const activa = valor.minuto.padStart(2, '0') === m
                return (
                  <button
                    key={m}
                    type="button"
                    className={`axFhRelojItem${activa ? ' elegido' : ''}`}
                    aria-pressed={activa}
                    onClick={() => onChange({ ...valor, minuto: m })}
                  >
                    {m}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="axFhRelojCol">
            <span className="axFhRelojTitulo">Período</span>
            <div className="axFhRelojPeriodoLista">
              {(['AM', 'PM'] as const).map(per => {
                const activo = valor.periodo === per
                return (
                  <button
                    key={per}
                    type="button"
                    className={`axFhRelojItem${activo ? ' elegido' : ''}`}
                    aria-pressed={activo}
                    onClick={() => onChange({ ...valor, periodo: per })}
                  >
                    {per}
                  </button>
                )
              })}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  )
}

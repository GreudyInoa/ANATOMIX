import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EditorEducativoVisual } from './EditorEducativoVisual'
import { SelectorBuscable } from './SelectorBuscable'
import {
  SelectorFechaHora,
  convertir12a24,
  segmentosDesdeFecha,
  validarSegmentosFechaHora,
  type FechaHoraSegmentos,
} from './SelectorFechaHora'
import { validarPlazoAmpliacion } from '../features/docente/ModalAmpliacionDocente'

afterEach(() => {
  cleanup()
})

describe('SelectorBuscable (079.5.2)', () => {
  it('filtra opciones con buscador, permite selección por teclado y conserva asociación histórica', () => {
    const onChange = vi.fn()
    const opciones = Array.from({ length: 12 }, (_, i) => ({
      valor: `est-${i + 1}`,
      etiqueta: i === 7 ? 'Córnea anterior' : `Estructura anatómica ${i + 1}`,
    }))

    render(
      <SelectorBuscable
        id="sel-est"
        valor="est-historica"
        opciones={opciones}
        etiquetaVacia="Sin estructura específica"
        etiquetaValorHistorico="Nervio óptico (histórico)"
        placeholderBusqueda="Buscar estructura…"
        onChange={onChange}
      />,
    )

    const boton = screen.getByRole('combobox')
    expect(boton.textContent).toContain('Nervio óptico (histórico)')

    fireEvent.click(boton)
    const buscador = screen.getByPlaceholderText('Buscar estructura…')
    fireEvent.change(buscador, { target: { value: 'cornea' } })

    expect(screen.getByRole('option', { name: 'Córnea anterior' })).toBeTruthy()
    fireEvent.keyDown(buscador, { key: 'Enter' })
    expect(onChange).toHaveBeenCalledWith('est-8')
  })
})

describe('EditorEducativoVisual (079.5.2)', () => {
  it('ofrece herramientas comprensibles sin H3 y sanitiza contenido pegado contra XSS', () => {
    const onChange = vi.fn()
    render(
      <EditorEducativoVisual
        claveEdicion="ficha-1"
        valorHtml=""
        onChange={onChange}
      />,
    )

    expect(screen.getByRole('option', { name: 'Texto normal' })).toBeTruthy()
    expect(screen.getByRole('option', { name: 'Título' })).toBeTruthy()
    expect(screen.getByRole('option', { name: 'Subtítulo' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Negrita' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Cursiva' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Subrayado' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Lista con viñetas' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Lista numerada' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Deshacer' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Rehacer' })).toBeTruthy()
    expect(screen.queryByText('H3')).toBeNull()

    const area = screen.getByRole('textbox')
    fireEvent.paste(area, {
      clipboardData: {
        getData: (tipo: string) => tipo === 'text/html'
          ? '<p onclick="alert(1)">Repaso <strong>clave</strong><script>evil()</script></p>'
          : 'Repaso clave',
      },
    })

    expect(onChange).toHaveBeenCalled()
    const ultimoHtml = onChange.mock.calls.at(-1)?.[0] as string
    expect(ultimoHtml).toContain('<strong>clave</strong>')
    expect(ultimoHtml).not.toContain('script')
    expect(ultimoHtml).not.toContain('onclick')
  })
})

describe('SelectorFechaHora 12 h AM/PM y validación inmediata de plazos (079.5.3)', () => {
  it('convierte exactamente horas de 12 h AM/PM a 24 h sin desplazar el instante', () => {
    expect(convertir12a24(12, 'AM')).toBe(0)
    expect(convertir12a24(12, 'PM')).toBe(12)
    expect(convertir12a24(1, 'PM')).toBe(13)
    expect(convertir12a24(11, 'PM')).toBe(23)
  })

  it('rechaza fechas inexistentes, valida bisiestos y exige hora 01–12 y minutos 00–59', () => {
    expect(validarSegmentosFechaHora({ dia: '31', mes: '02', anio: '2027', hora: '12', minuto: '00', periodo: 'PM' }).valida).toBe(false)
    expect(validarSegmentosFechaHora({ dia: '29', mes: '02', anio: '2027', hora: '12', minuto: '00', periodo: 'PM' }).valida).toBe(false)
    expect(validarSegmentosFechaHora({ dia: '29', mes: '02', anio: '2028', hora: '12', minuto: '00', periodo: 'PM' }).valida).toBe(true)
    expect(validarSegmentosFechaHora({ dia: '10', mes: '01', anio: '2027', hora: '00', minuto: '00', periodo: 'AM' }).valida).toBe(false)
    expect(validarSegmentosFechaHora({ dia: '10', mes: '01', anio: '2027', hora: '13', minuto: '00', periodo: 'PM' }).valida).toBe(false)
    expect(validarSegmentosFechaHora({ dia: '10', mes: '01', anio: '2027', hora: '11', minuto: '60', periodo: 'PM' }).valida).toBe(false)
    expect(validarSegmentosFechaHora({ dia: '10', mes: '01', anio: '2027', hora: '11', minuto: '59', periodo: 'PM' }).valida).toBe(true)
  })

  it('valida ampliación estrictamente posterior al instante actual y al plazo vigente, permitiendo mismo día con hora posterior', () => {
    const ahora = new Date(2027, 0, 1, 10, 0, 0).getTime()
    const plazoVigente = new Date(2027, 0, 3, 14, 0, 0).toISOString()

    const pasada = validarPlazoAmpliacion(
      { dia: '31', mes: '12', anio: '2026', hora: '10', minuto: '00', periodo: 'AM' },
      plazoVigente,
      ahora,
    )
    expect(pasada.valida).toBe(false)
    if (!pasada.valida) expect(pasada.error).toBe('La fecha límite no puede estar en el pasado.')

    const anteriorAlPlazo = validarPlazoAmpliacion(
      { dia: '02', mes: '01', anio: '2027', hora: '06', minuto: '00', periodo: 'PM' },
      plazoVigente,
      ahora,
    )
    expect(anteriorAlPlazo.valida).toBe(false)
    if (!anteriorAlPlazo.valida) expect(anteriorAlPlazo.error).toBe('El nuevo plazo debe ser posterior al plazo vigente.')

    const identicaAlPlazo = validarPlazoAmpliacion(
      { dia: '03', mes: '01', anio: '2027', hora: '02', minuto: '00', periodo: 'PM' },
      plazoVigente,
      ahora,
    )
    expect(identicaAlPlazo.valida).toBe(false)

    const mismoDiaPosterior = validarPlazoAmpliacion(
      { dia: '03', mes: '01', anio: '2027', hora: '02', minuto: '01', periodo: 'PM' },
      plazoVigente,
      ahora,
    )
    expect(mismoDiaPosterior.valida).toBe(true)
  })

  it('mantiene conversión exacta en zona America/Santiago para medianoche, mediodía, verano (UTC-3) e invierno (UTC-4)', () => {
    const medianocheVerano = validarSegmentosFechaHora({
      dia: '10',
      mes: '01',
      anio: '2027',
      hora: '12',
      minuto: '00',
      periodo: 'AM',
    })
    expect(medianocheVerano.valida).toBe(true)
    if (medianocheVerano.valida) {
      expect(medianocheVerano.iso).toBe('2027-01-10T03:00:00.000Z')
      expect(segmentosDesdeFecha(new Date(medianocheVerano.iso))).toEqual({
        dia: '10',
        mes: '01',
        anio: '2027',
        hora: '12',
        minuto: '00',
        periodo: 'AM',
      })
    }

    const mediodiaVerano = validarSegmentosFechaHora({
      dia: '10',
      mes: '01',
      anio: '2027',
      hora: '12',
      minuto: '00',
      periodo: 'PM',
    })
    expect(mediodiaVerano.valida).toBe(true)
    if (mediodiaVerano.valida) {
      expect(mediodiaVerano.iso).toBe('2027-01-10T15:00:00.000Z')
      expect(segmentosDesdeFecha(new Date(mediodiaVerano.iso))).toEqual({
        dia: '10',
        mes: '01',
        anio: '2027',
        hora: '12',
        minuto: '00',
        periodo: 'PM',
      })
    }

    const invierno = validarSegmentosFechaHora({
      dia: '15',
      mes: '07',
      anio: '2027',
      hora: '11',
      minuto: '59',
      periodo: 'PM',
    })
    expect(invierno.valida).toBe(true)
    if (invierno.valida) {
      expect(invierno.iso).toBe('2027-07-16T03:59:00.000Z')
      expect(segmentosDesdeFecha(new Date(invierno.iso))).toEqual({
        dia: '15',
        mes: '07',
        anio: '2027',
        hora: '11',
        minuto: '59',
        periodo: 'PM',
      })
    }
  })

  it('sincroniza edición manual, período AM/PM, calendario con fechas bloqueadas y selector visual de 12 h', () => {
    const onChange = vi.fn()
    const valor: FechaHoraSegmentos = { dia: '10', mes: '01', anio: '2027', hora: '02', minuto: '30', periodo: 'PM' }
    const minMs = new Date(2027, 0, 5, 12, 0, 0).getTime()

    render(<SelectorFechaHora valor={valor} fechaMinimaMs={minMs} onChange={onChange} />)

    expect(screen.queryByText(/24 h/i)).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /Período horario/i }))
    expect(onChange).toHaveBeenLastCalledWith({ ...valor, periodo: 'AM' })

    fireEvent.click(screen.getByRole('button', { name: 'Abrir calendario visual' }))
    expect((screen.getByRole('button', { name: '4' }) as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByRole('button', { name: '5' }) as HTMLButtonElement).disabled).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: '15' }))
    expect(onChange).toHaveBeenLastCalledWith({ ...valor, dia: '15' })

    fireEvent.click(screen.getByRole('button', { name: 'Abrir selector visual de hora' }))
    fireEvent.click(screen.getAllByRole('button', { name: '09' })[0])
    expect(onChange).toHaveBeenLastCalledWith({ ...valor, hora: '09' })
  })
})

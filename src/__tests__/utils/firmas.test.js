import { describe, it, expect } from 'vitest'
import {
  AREA_FIRMA,
  CODIGO_AUTORIZACION_DATOS,
  contarPuntos,
  construirPayloadFirma,
  construirPayloadFirmas,
  documentoFirmado,
  estadoFirmaClass,
  estadoFirmaTexto,
  firmanteEditable,
  firmanteStatusClass,
  ordenarParaCaptura,
  puntoDesdeEvento,
  reglaHuella,
  resumenEstadoFirmas,
  rolFirmaLabel,
  siguienteClaveFirma,
  validarEspaciosFirma,
} from '@/utils/firmas.js'

describe('siguienteClaveFirma', () => {
  it('empieza en firma_1 y salta las claves en uso', () => {
    expect(siguienteClaveFirma([])).toBe('firma_1')
    expect(siguienteClaveFirma([{ clave: 'firma_1' }, { clave: 'firma_3' }])).toBe('firma_2')
    expect(siguienteClaveFirma([{ clave: 'firma_1' }, { clave: 'firma_2' }])).toBe('firma_3')
  })
})

describe('validarEspaciosFirma', () => {
  const valido = { clave: 'firma_1', etiqueta: 'Contratante', rol: 'contratante', con_huella: true }

  it('acepta una lista válida y la lista vacía', () => {
    expect(validarEspaciosFirma([valido])).toBe('')
    expect(validarEspaciosFirma([])).toBe('')
  })

  it('rechaza claves mal formadas o repetidas', () => {
    expect(validarEspaciosFirma([{ ...valido, clave: 'Firma 1' }])).toContain('clave')
    expect(validarEspaciosFirma([{ ...valido, clave: '1firma' }])).toContain('clave')
    expect(validarEspaciosFirma([valido, { ...valido }])).toContain('repetida')
  })

  it('exige etiqueta y un rol conocido', () => {
    expect(validarEspaciosFirma([{ ...valido, etiqueta: '  ' }])).toContain('quién firma')
    expect(validarEspaciosFirma([{ ...valido, rol: 'testigo' }])).toContain('rol')
  })

  it('un funcionario necesita firmante aprobado', () => {
    const funcionario = { clave: 'firma_2', etiqueta: 'Representante', rol: 'funcionario' }
    expect(validarEspaciosFirma([funcionario])).toContain('firmante aprobado')
    expect(validarEspaciosFirma([{ ...funcionario, firmante_id: '4' }])).toBe('')
  })
})

describe('construirPayloadFirmas', () => {
  it('solo envía el firmante en los espacios de funcionario y lo convierte a número', () => {
    expect(construirPayloadFirmas([
      { clave: 'firma_1', etiqueta: ' Contratante ', rol: 'contratante', con_huella: true, firmante_id: '9' },
      { clave: 'firma_2', etiqueta: 'Representante', rol: 'funcionario', firmante_id: '4' },
    ])).toEqual([
      { clave: 'firma_1', etiqueta: 'Contratante', rol: 'contratante', con_huella: true },
      { clave: 'firma_2', etiqueta: 'Representante', rol: 'funcionario', con_huella: false, firmante_id: 4 },
    ])
  })
})

describe('trazos de la firma', () => {
  const trazos = [
    [{ x: 10.123, y: 20.987, p: 0.456, t: 0.4 }, { x: 30, y: 40, p: 0.7, t: 12.6 }],
    [],
    [{ x: 1, y: 2, p: 0.5, t: 100 }],
  ]

  it('contarPuntos suma los puntos de todos los trazos', () => {
    expect(contarPuntos(trazos)).toBe(3)
    expect(contarPuntos([])).toBe(0)
  })

  it('construirPayloadFirma descarta trazos vacíos, redondea y lleva el área', () => {
    const payload = construirPayloadFirma(trazos)

    expect(payload.ancho).toBe(AREA_FIRMA.ancho)
    expect(payload.alto).toBe(AREA_FIRMA.alto)
    expect(payload.trazos).toHaveLength(2)
    expect(payload.trazos[0][0]).toEqual({ x: 10.12, y: 20.99, p: 0.46, t: 0 })
    expect(payload.trazos[0][1].t).toBe(13)
  })

  it('sin puntos no hay firma', () => {
    expect(construirPayloadFirma([])).toBeNull()
    expect(construirPayloadFirma([[]])).toBeNull()
  })

  describe('puntoDesdeEvento', () => {
    const rect = { left: 100, top: 50, width: 300, height: 100 }

    it('escala la posición del puntero al área lógica de la firma', () => {
      const punto = puntoDesdeEvento({ clientX: 250, clientY: 100, pointerType: 'mouse' }, rect, AREA_FIRMA, 15)

      expect(punto).toEqual({ x: 300, y: 100, p: 0.5, t: 15 })
    })

    it('usa la presión solo si viene de un lápiz', () => {
      expect(puntoDesdeEvento({ clientX: 100, clientY: 50, pointerType: 'pen', pressure: 0.8 }, rect, AREA_FIRMA, 0).p).toBe(0.8)
      expect(puntoDesdeEvento({ clientX: 100, clientY: 50, pointerType: 'touch', pressure: 1 }, rect, AREA_FIRMA, 0).p).toBe(0.5)
      expect(puntoDesdeEvento({ clientX: 100, clientY: 50, pointerType: 'pen', pressure: 0 }, rect, AREA_FIRMA, 0).p).toBe(0.5)
    })

    it('mantiene el punto dentro del área aunque el puntero salga del lienzo', () => {
      const punto = puntoDesdeEvento({ clientX: 9999, clientY: -50 }, rect, AREA_FIRMA, 0)

      expect(punto.x).toBe(AREA_FIRMA.ancho)
      expect(punto.y).toBe(0)
    })
  })
})

describe('estado de las firmas', () => {
  const firmas = [
    { requerida: true,  firmado: true,  captura: { contenido_vigente: true } },
    { requerida: true,  firmado: false, captura: null },
    { requerida: false, firmado: false, captura: null },
    { requerida: true,  firmado: true,  captura: { contenido_vigente: false } },
  ]

  it('resumenEstadoFirmas cuenta solo los espacios requeridos', () => {
    expect(resumenEstadoFirmas(firmas)).toEqual({ total: 3, firmadas: 2, pendientes: 1, modificadas: 1 })
  })

  it('estadoFirmaTexto y estadoFirmaClass distinguen cada situación', () => {
    expect(estadoFirmaTexto(firmas[0])).toBe('Firmado')
    expect(estadoFirmaTexto(firmas[1])).toBe('Pendiente')
    expect(estadoFirmaTexto(firmas[2])).toBe('No aplica')
    expect(estadoFirmaTexto(firmas[3])).toBe('Documento modificado')
    expect(estadoFirmaClass(firmas[3])).toContain('red')
  })

  it('documentoFirmado exige al menos un espacio requerido y todos firmados', () => {
    expect(documentoFirmado([{ requerida: true, firmado: true }, { requerida: false, firmado: false }])).toBe(true)
    expect(documentoFirmado([{ requerida: true, firmado: true }, { requerida: true, firmado: false }])).toBe(false)
    expect(documentoFirmado([])).toBe(false)
  })
})

describe('reglaHuella', () => {
  it('la propia autorización puede llevar huella: firmarla es el consentimiento', () => {
    expect(reglaHuella(CODIGO_AUTORIZACION_DATOS, { presente: true, firmada: false }).permitida).toBe(true)
  })

  it('sin autorización vigente no se capturan huellas', () => {
    const regla = reglaHuella('CONTRATO', { presente: false, firmada: false })

    expect(regla.permitida).toBe(false)
    expect(regla.motivo).toContain('jurídica')
  })

  it('con la autorización sin firmar pide firmarla primero', () => {
    const regla = reglaHuella('CONTRATO', { presente: true, firmada: false })

    expect(regla.permitida).toBe(false)
    expect(regla.motivo).toContain('Primero')
  })

  it('con la autorización firmada se permite', () => {
    expect(reglaHuella('CONTRATO', { presente: true, firmada: true })).toEqual({ permitida: true, motivo: '' })
  })
})

describe('ordenarParaCaptura', () => {
  it('pone la autorización de datos primero y conserva el resto del orden', () => {
    const docs = [{ codigo: 'HOJA_MATRICULA' }, { codigo: 'CONTRATO' }, { codigo: CODIGO_AUTORIZACION_DATOS }, { codigo: 'PAGARE' }]

    expect(ordenarParaCaptura(docs).map((d) => d.codigo)).toEqual([CODIGO_AUTORIZACION_DATOS, 'HOJA_MATRICULA', 'CONTRATO', 'PAGARE'])
    expect(docs[0].codigo).toBe('HOJA_MATRICULA')
  })
})

describe('firmantes', () => {
  it('solo un firmante En Proceso se edita', () => {
    expect(firmanteEditable({ status: 1 })).toBe(true)
    expect(firmanteEditable({ status: 2 })).toBe(false)
    expect(firmanteEditable(null)).toBe(false)
  })

  it('etiquetas y clases por estado', () => {
    expect(firmanteStatusClass(2)).toContain('green')
    expect(firmanteStatusClass(99)).toContain('slate')
    expect(rolFirmaLabel('acudiente')).toBe('Acudiente')
    expect(rolFirmaLabel('otro')).toBe('—')
  })
})

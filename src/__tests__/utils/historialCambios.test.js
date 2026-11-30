import { describe, it, expect } from 'vitest'
import { etiquetaCampoCambio, valorCambio, camposDelHistorial } from '@/utils/historialCambios.js'

describe('etiquetaCampoCambio', () => {
  it('usa la etiqueta conocida del campo', () => {
    expect(etiquetaCampoCambio('direccion')).toBe('Dirección')
    expect(etiquetaCampoCambio('acudiente_documento')).toBe('Documento del acudiente')
  })

  it('humaniza los campos desconocidos', () => {
    expect(etiquetaCampoCambio('lugar_origen_id')).toBe('Lugar origen')
    expect(etiquetaCampoCambio('tipo_sangre')).toBe('Tipo sangre')
    expect(etiquetaCampoCambio('')).toBe('—')
  })
})

describe('valorCambio', () => {
  it('muestra «(vacío)» para nulos y cadenas vacías pero conserva el 0', () => {
    expect(valorCambio(null)).toBe('(vacío)')
    expect(valorCambio('')).toBe('(vacío)')
    expect(valorCambio(0)).toBe('0')
    expect(valorCambio('Carrera 9 # 8-7')).toBe('Carrera 9 # 8-7')
  })
})

describe('camposDelHistorial', () => {
  it('lista los campos sin repetir y ordenados por su etiqueta', () => {
    const cambios = [{ campo: 'telefono' }, { campo: 'direccion' }, { campo: 'telefono' }, { campo: 'monto' }]

    expect(camposDelHistorial(cambios)).toEqual(['direccion', 'monto', 'telefono'])
  })
})

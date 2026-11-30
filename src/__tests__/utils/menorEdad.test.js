import { describe, it, expect } from 'vitest'
import { calcularEdad, esMenorDeEdad, faltantesAcudiente, CAMPOS_ACUDIENTE } from '@/utils/menorEdad.js'

describe('calcularEdad', () => {
  it('cuenta los años cumplidos a la fecha de referencia', () => {
    expect(calcularEdad('2008-06-15', '2026-06-14')).toBe(17)
    expect(calcularEdad('2008-06-15', '2026-06-15')).toBe(18)
    expect(calcularEdad('2008-06-15', '2026-12-31')).toBe(18)
  })

  it('devuelve null si falta una fecha, está mal escrita o el nacimiento es posterior', () => {
    expect(calcularEdad('', '2026-06-15')).toBeNull()
    expect(calcularEdad('2008-06-15', '')).toBeNull()
    expect(calcularEdad('15/06/2008', '2026-06-15')).toBeNull()
    expect(calcularEdad('2030-01-01', '2026-06-15')).toBeNull()
  })

  it('acepta fechas con hora (ISO completo)', () => {
    expect(calcularEdad('2010-01-01T00:00:00.000000Z', '2026-06-15')).toBe(16)
  })
})

describe('esMenorDeEdad', () => {
  it('es menor con menos de 18 años el día de la matrícula', () => {
    expect(esMenorDeEdad('2010-03-01', '2026-06-15')).toBe(true)
    expect(esMenorDeEdad('2008-06-16', '2026-06-15')).toBe(true)
  })

  it('el mismo día de los 18 años ya es mayor', () => {
    expect(esMenorDeEdad('2008-06-15', '2026-06-15')).toBe(false)
  })

  it('la edad se mide a la fecha de la matrícula, no a hoy', () => {
    expect(esMenorDeEdad('2000-01-01', '2016-01-01')).toBe(true)
    expect(esMenorDeEdad('2000-01-01', '2026-01-01')).toBe(false)
  })

  it('sin fecha de nacimiento se trata como mayor', () => {
    expect(esMenorDeEdad('', '2026-06-15')).toBe(false)
    expect(esMenorDeEdad(null, '2026-06-15')).toBe(false)
  })
})

describe('faltantesAcudiente', () => {
  const completo = {
    nombre_contacto: 'Ana Ruiz',
    telefono_contacto: '3001234567',
    acudiente_tipo_identificacion: 'CC',
    acudiente_documento: '52998877',
    acudiente_parentesco: 'Madre',
  }

  it('sin faltantes cuando están los cinco datos obligatorios', () => {
    expect(faltantesAcudiente(completo)).toEqual([])
  })

  it('lista lo que falta, ignorando espacios en blanco', () => {
    expect(faltantesAcudiente({ ...completo, acudiente_documento: '   ', acudiente_parentesco: '' }))
      .toEqual(['el documento del acudiente', 'el parentesco del acudiente'])
    expect(faltantesAcudiente({})).toHaveLength(5)
  })

  it('el correo y la dirección del acudiente son opcionales', () => {
    expect(CAMPOS_ACUDIENTE).toContain('acudiente_direccion')
    expect(faltantesAcudiente({ ...completo, acudiente_direccion: '', correo_contacto: '' })).toEqual([])
  })
})

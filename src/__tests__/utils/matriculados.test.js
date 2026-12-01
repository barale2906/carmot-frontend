import { describe, it, expect } from 'vitest'
import {
  FILTROS_INFORME_VACIOS, construirParametrosInforme, validarFiltrosInforme, primerosMensajes
} from '@/utils/matriculados.js'

describe('construirParametrosInforme', () => {
  it('omite los filtros vacíos', () => {
    expect(construirParametrosInforme({ ...FILTROS_INFORME_VACIOS })).toEqual({})
  })

  it('envía los ids como número y las fechas tal cual', () => {
    expect(construirParametrosInforme({
      ...FILTROS_INFORME_VACIOS,
      sede_id: '2', curso_id: '5', estado_academico: '7',
      fecha_matricula_inicio: '2026-01-01', fecha_matricula_fin: '2026-06-30'
    })).toEqual({
      sede_id: 2, curso_id: 5, estado_academico: 7,
      fecha_matricula_inicio: '2026-01-01', fecha_matricula_fin: '2026-06-30'
    })
  })

  it('conserva el estado académico 0 numérico solo si se indica', () => {
    expect(construirParametrosInforme({ ciclo_id: 0 })).toEqual({ ciclo_id: 0 })
  })
})

describe('validarFiltrosInforme', () => {
  it('sin fechas es válido', () => {
    expect(validarFiltrosInforme({})).toEqual({})
  })

  it('exige enviar el rango completo', () => {
    expect(validarFiltrosInforme({ fecha_matricula_inicio: '2026-01-01' })).toHaveProperty('fecha_matricula_fin')
    expect(validarFiltrosInforme({ fecha_matricula_fin: '2026-01-01' })).toHaveProperty('fecha_matricula_inicio')
  })

  it('rechaza una fecha final anterior a la inicial', () => {
    const errores = validarFiltrosInforme({ fecha_matricula_inicio: '2026-03-01', fecha_matricula_fin: '2026-02-01' })
    expect(errores.fecha_matricula_fin).toMatch(/anterior/)
  })

  it('acepta un rango de un solo día', () => {
    expect(validarFiltrosInforme({ fecha_matricula_inicio: '2026-03-01', fecha_matricula_fin: '2026-03-01' })).toEqual({})
  })
})

describe('primerosMensajes', () => {
  it('toma el primer mensaje de cada campo', () => {
    expect(primerosMensajes({ a: ['uno', 'dos'], b: 'solo' })).toEqual({ a: 'uno', b: 'solo' })
  })

  it('tolera errores ausentes', () => {
    expect(primerosMensajes(undefined)).toEqual({})
  })
})

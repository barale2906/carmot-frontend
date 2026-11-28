import { describe, it, expect } from 'vitest'
import {
  TIPOS_TRASLADO, etiquetaTipo, claseTipo, puedeTrasladar, deducirTipo, admitePrecio, aplicaNivelacion,
  etiquetaCiclo, opcionesCiclos, opcionesProgramaciones, opcionesPrecios, cuotasEditables, totalCuotas,
  planValido, construirPayload, estadoNivelacion
} from '@/utils/traslados.js'

const matricula = { sede_id: 1, curso_id: 10 }

describe('tipos de traslado', () => {
  it('replica los cuatro tipos del backend', () => {
    expect(TIPOS_TRASLADO.map((t) => t.value)).toEqual(['programacion', 'curso', 'sede', 'sede_curso'])
    expect(etiquetaTipo('sede_curso')).toBe('Cambio de sede y de curso')
    expect(etiquetaTipo('otro')).toBe('—')
    expect(claseTipo('otro')).toContain('slate')
  })

  it('deduce el tipo comparando el destino con el origen, aunque lleguen como texto', () => {
    expect(deducirTipo(matricula, { sede_id: '1', curso_id: '10' })).toBe('programacion')
    expect(deducirTipo(matricula, { sede_id: '1', curso_id: '11' })).toBe('curso')
    expect(deducirTipo(matricula, { sede_id: '2', curso_id: '10' })).toBe('sede')
    expect(deducirTipo(matricula, { sede_id: '2', curso_id: '11' })).toBe('sede_curso')
  })

  it('no deduce nada sin sede o sin curso', () => {
    expect(deducirTipo(matricula, { sede_id: '', curso_id: '10' })).toBeNull()
    expect(deducirTipo(null, { sede_id: '1', curso_id: '10' })).toBeNull()
  })

  it('el precio se ofrece al cambiar de sede o de curso y la nivelación solo en el mismo curso', () => {
    expect(admitePrecio('programacion')).toBe(false)
    expect(admitePrecio(null)).toBe(false)
    expect(['curso', 'sede', 'sede_curso'].every(admitePrecio)).toBe(true)
    expect(aplicaNivelacion('programacion')).toBe(true)
    expect(aplicaNivelacion('sede')).toBe(true)
    expect(aplicaNivelacion('curso')).toBe(false)
    expect(aplicaNivelacion('sede_curso')).toBe(false)
  })
})

describe('puedeTrasladar', () => {
  it('solo matrículas vigentes que siguen cursando', () => {
    expect(puedeTrasladar({ status: 1, estado_academico: 1 })).toBe(true)
    expect(puedeTrasladar({ status: 1, estado_academico: 2 })).toBe(true)
    expect(puedeTrasladar({ status: 1, estado_academico: 7 })).toBe(true)
    expect(puedeTrasladar({ status: 1, estado_academico: 3 })).toBe(false)
    expect(puedeTrasladar({ status: 0, estado_academico: 1 })).toBe(false)
    expect(puedeTrasladar({ status: 2, estado_academico: 1 })).toBe(false)
    expect(puedeTrasladar(null)).toBe(false)
  })
})

describe('opciones de selectores', () => {
  it('describe el ciclo con sus fechas y jornadas', () => {
    const ciclo = { id: 5, nombre: 'Ciclo B1', fecha_inicio: '2027-02-01', fecha_fin: '2027-06-30', jornadas: [0, 2] }
    expect(etiquetaCiclo(ciclo)).toBe('Ciclo B1 · 01/02/2027 – 30/06/2027 · Mañana / Noche')
    expect(opcionesCiclos([ciclo])).toEqual([{ value: '5', label: etiquetaCiclo(ciclo) }])
    expect(etiquetaCiclo({ nombre: 'Sin fechas' })).toBe('Sin fechas')
  })

  it('arma las opciones de programación y de precio', () => {
    expect(opcionesProgramaciones([{ id: 9, nombre: 'Programación A', jornada: 0 }])).toEqual([{ value: '9', label: 'Programación A — Mañana' }])
    expect(opcionesPrecios([{ id: 77, producto: 'Curso X', lista: 'Lista 2027', matricula: 300000, numero_cuotas: 4, precio_total: 1300000 }]))
      .toEqual([{ value: '77', label: 'Curso X · Lista 2027 — $1.300.000 (matrícula 300.000 + 4 cuotas)' }])
    expect(opcionesPrecios([{ id: 1, producto: 'Curso', lista: 'L', matricula: 0, numero_cuotas: 0, precio_total: 500000 }])[0].label).toContain('de contado')
    expect(opcionesCiclos(undefined)).toEqual([])
  })
})

describe('plan de pagos acordado', () => {
  const cuotas = [{ valor: 300000, fecha_vencimiento: '2027-03-01' }, { valor: '150000.5', fecha_vencimiento: '2027-04-01' }]

  it('copia las cuotas propuestas y suma el total', () => {
    const copia = cuotasEditables([{ numero_cuota: 2, valor: 300000, fecha_vencimiento: '2027-03-01' }])
    expect(copia).toEqual([{ valor: 300000, fecha_vencimiento: '2027-03-01' }])
    expect(totalCuotas(cuotas)).toBe(450000.5)
    expect(totalCuotas([])).toBe(0)
  })

  it('exige cuotas con valor y fecha', () => {
    expect(planValido(cuotas)).toBe(true)
    expect(planValido([])).toBe(false)
    expect(planValido([{ valor: 0, fecha_vencimiento: '2027-03-01' }])).toBe(false)
    expect(planValido([{ valor: 10, fecha_vencimiento: '' }])).toBe(false)
  })
})

describe('construirPayload', () => {
  const form = {
    sede_id: '2', curso_id: '10', ciclo_id: '31', programacion_id: '', lp_precio_producto_id: '77',
    fecha: '', condonar_costo: false, recalcular_descuentos: true, acordar_plan: false,
    cuotas: [{ valor: 100, fecha_vencimiento: '2027-03-01' }]
  }

  it('convierte a números y omite lo vacío', () => {
    expect(construirPayload(form, 4)).toEqual({
      matricula_id: 4, sede_id: 2, curso_id: 10, ciclo_id: 31, programacion_id: null, lp_precio_producto_id: 77,
      cuotas: null, condonar_costo: false, recalcular_descuentos: true
    })
  })

  it('envía la fecha y el plan solo cuando se eligieron', () => {
    const payload = construirPayload({ ...form, fecha: '2027-02-10', acordar_plan: true, programacion_id: '9', lp_precio_producto_id: '' }, 4)
    expect(payload.fecha).toBe('2027-02-10')
    expect(payload.programacion_id).toBe(9)
    expect(payload.lp_precio_producto_id).toBeNull()
    expect(payload.cuotas).toEqual([{ valor: 100, fecha_vencimiento: '2027-03-01' }])
  })
})

describe('estadoNivelacion', () => {
  it('distingue no aplica, pendiente, resuelta y sin pendientes', () => {
    expect(estadoNivelacion({ nivelacion: { aplica: false } }).texto).toBe('No aplica')
    expect(estadoNivelacion({ nivelacion: { aplica: true }, nivelacion_pendiente: true }).texto).toBe('Pendiente')
    expect(estadoNivelacion({ nivelacion: { aplica: true }, nivelacion_pendiente: false, nivelacion_resuelta_at: '2027-02-01 10:00:00' }).texto).toBe('Resuelta')
    expect(estadoNivelacion({ nivelacion: { aplica: true }, nivelacion_pendiente: false }).texto).toBe('Sin pendientes')
    expect(estadoNivelacion(null).texto).toBe('No aplica')
  })
})

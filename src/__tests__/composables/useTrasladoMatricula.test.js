import { describe, it, expect, beforeEach, vi } from 'vitest'
import { nextTick } from 'vue'
import { useTrasladoMatricula } from '@/composables/useTrasladoMatricula.js'
import { withSetup } from '../helpers.js'

vi.mock('@/services/trasladoService.js', () => ({
  default: { opciones: vi.fn(), listar: vi.fn(), simular: vi.fn(), crear: vi.fn() },
}))

import trasladoService from '@/services/trasladoService.js'

const matricula = { id: 4, sede_id: 1, curso_id: 10, ciclo_id: 20 }

const OPCIONES = {
  ciclos: [
    { id: 31, nombre: 'Ciclo B1', fecha_inicio: '2027-02-01', fecha_fin: '2027-06-30', jornadas: [0], programaciones: [{ id: 9, nombre: 'Programación A', jornada: 0 }] },
    { id: 32, nombre: 'Ciclo B2', fecha_inicio: '2027-03-01', fecha_fin: '2027-07-30', jornadas: [2], programaciones: [{ id: 9, nombre: 'Programación A', jornada: 0 }, { id: 10, nombre: 'Programación B', jornada: 2 }] },
  ],
  precios: [{ id: 77, producto: 'Curso X', lista: 'Lista 2027', matricula: 300000, numero_cuotas: 4, precio_total: 1300000 }],
}

/** Composable montado, con la matrícula abierta y esperando a que carguen opciones e historial. */
async function abrir() {
  trasladoService.opciones.mockResolvedValue({ data: OPCIONES })
  trasladoService.listar.mockResolvedValue({ data: [{ id: 1 }] })
  const [t] = withSetup(() => useTrasladoMatricula())
  await t.abrir(matricula)
  await nextTick(); await nextTick()
  return t
}

const cambiarDestino = async (t, cambios) => { Object.assign(t.form, cambios); await nextTick(); await nextTick() }

beforeEach(() => vi.clearAllMocks())

describe('abrir', () => {
  it('parte del origen, carga las opciones del destino y el historial de la matrícula', async () => {
    const t = await abrir()

    expect(t.form.sede_id).toBe('1')
    expect(t.form.curso_id).toBe('10')
    expect(trasladoService.opciones).toHaveBeenCalledWith({ matricula_id: 4, sede_id: '1', curso_id: '10' })
    expect(trasladoService.listar).toHaveBeenCalledWith({ matricula_id: 4, per_page: 50 })
    expect(t.ciclosOpciones.value).toHaveLength(2)
    expect(t.historial.value).toEqual([{ id: 1 }])
    expect(t.tipo.value).toBe('programacion')
  })

  it('un error al pedir las opciones deja el mensaje y la lista vacía', async () => {
    trasladoService.opciones.mockRejectedValue({ response: { status: 500, data: { message: 'Falla del servidor' } } })
    trasladoService.listar.mockResolvedValue({ data: [] })
    const [t] = withSetup(() => useTrasladoMatricula())
    await t.abrir(matricula)
    await nextTick(); await nextTick()

    expect(t.error.value).toBe('Falla del servidor')
    expect(t.ciclosOpciones.value).toEqual([])
  })
})

describe('destino', () => {
  it('cambiar la sede deduce el tipo, vuelve a pedir las opciones y descarta lo elegido', async () => {
    const t = await abrir()
    await cambiarDestino(t, { ciclo_id: '31' })

    await cambiarDestino(t, { sede_id: '2' })

    expect(t.tipo.value).toBe('sede')
    expect(t.admitePrecioDestino.value).toBe(true)
    expect(t.form.ciclo_id).toBe('')
    expect(trasladoService.opciones).toHaveBeenLastCalledWith({ matricula_id: 4, sede_id: '2', curso_id: '10' })
  })

  it('elige sola la programación única del ciclo, pero no elige precio: sin precio la cartera pasa tal cual', async () => {
    const t = await abrir()
    await cambiarDestino(t, { sede_id: '2' })

    await cambiarDestino(t, { ciclo_id: '31' })
    expect(t.form.programacion_id).toBe('9')
    expect(t.form.lp_precio_producto_id).toBe('')

    await cambiarDestino(t, { ciclo_id: '32' })
    expect(t.form.programacion_id).toBe('')
    expect(t.programacionesOpciones.value).toHaveLength(2)
  })

  it('el precio es opcional: la primera opción es no elegir ninguno y el destino ya está completo sin él', async () => {
    const t = await abrir()
    await cambiarDestino(t, { sede_id: '2' })
    await cambiarDestino(t, { ciclo_id: '31' })

    expect(t.preciosOpciones.value[0]).toEqual({ value: '', label: 'Sin cambio de precio (la cartera pasa tal cual)' })
    expect(t.preciosOpciones.value).toHaveLength(2)
    expect(t.form.lp_precio_producto_id).toBe('')
    expect(t.destinoCompleto.value).toBe(true)

    await cambiarDestino(t, { lp_precio_producto_id: '77' })
    expect(t.destinoCompleto.value).toBe(true)
  })
})

describe('simular y registrar', () => {
  it('simula con el destino elegido y guarda el resultado', async () => {
    const t = await abrir()
    await cambiarDestino(t, { sede_id: '2' })
    await cambiarDestino(t, { ciclo_id: '31' })
    await cambiarDestino(t, { lp_precio_producto_id: '77' })
    trasladoService.simular.mockResolvedValue({ data: { tipo: 'sede', financiero: { cuotas_nuevas: [{ valor: 300000, fecha_vencimiento: '2027-03-01' }] } } })

    await t.simular()

    expect(trasladoService.simular).toHaveBeenCalledWith({
      matricula_id: 4, sede_id: 2, curso_id: 10, ciclo_id: 31, programacion_id: 9, lp_precio_producto_id: 77,
      cuotas: null, condonar_costo: false, recalcular_descuentos: false,
    })
    expect(t.simulacion.value.tipo).toBe('sede')
  })

  it('cambiar el destino descarta la simulación', async () => {
    const t = await abrir()
    await cambiarDestino(t, { ciclo_id: '31' })
    trasladoService.simular.mockResolvedValue({ data: { tipo: 'programacion' } })
    await t.simular()
    expect(t.simulacion.value).not.toBeNull()

    await cambiarDestino(t, { fecha: '2027-02-10' })

    expect(t.simulacion.value).toBeNull()
  })

  it('un 422 de la simulación deja los errores por campo', async () => {
    const t = await abrir()
    await cambiarDestino(t, { ciclo_id: '31' })
    trasladoService.simular.mockRejectedValue({ response: { status: 422, data: { message: 'inválido', errors: { ciclo_id: ['El ciclo de destino ya finalizó.'] } } } })

    await t.simular()

    expect(t.simulacion.value).toBeNull()
    expect(t.errores.value.ciclo_id[0]).toBe('El ciclo de destino ya finalizó.')
    expect(t.error.value).toBe('inválido')
  })

  it('solo se puede registrar con simulación y un motivo de al menos 5 caracteres', async () => {
    const t = await abrir()
    await cambiarDestino(t, { ciclo_id: '31' })
    expect(t.puedeRegistrar.value).toBe(false)

    trasladoService.simular.mockResolvedValue({ data: { tipo: 'programacion' } })
    await t.simular()
    expect(t.puedeRegistrar.value).toBe(false)

    t.form.motivo = 'Cambio de horario laboral'
    expect(t.puedeRegistrar.value).toBe(true)
  })

  it('registra con el motivo y devuelve el traslado; si falla devuelve null y deja el error', async () => {
    const t = await abrir()
    await cambiarDestino(t, { ciclo_id: '31' })
    t.form.motivo = '  Cambio de horario laboral  '
    trasladoService.crear.mockResolvedValue({ message: 'ok', data: { id: 99 } })

    expect(await t.registrar()).toEqual({ id: 99 })
    expect(trasladoService.crear).toHaveBeenCalledWith(expect.objectContaining({ matricula_id: 4, ciclo_id: 31, motivo: 'Cambio de horario laboral' }))

    trasladoService.crear.mockRejectedValue({ response: { status: 422, data: { message: 'No procede', errors: { matricula_id: ['Solo se puede trasladar una matrícula vigente.'] } } } })
    expect(await t.registrar()).toBeNull()
    expect(t.errores.value.matricula_id).toHaveLength(1)
    expect(t.registrando.value).toBe(false)
  })
})

describe('plan de pagos acordado', () => {
  async function conSimulacion() {
    const t = await abrir()
    await cambiarDestino(t, { sede_id: '2' })
    await cambiarDestino(t, { ciclo_id: '31' })
    await cambiarDestino(t, { lp_precio_producto_id: '77' })
    trasladoService.simular.mockResolvedValue({ data: { tipo: 'sede', financiero: { cuotas_nuevas: [{ numero_cuota: 2, valor: 300000, fecha_vencimiento: '2027-03-01' }, { numero_cuota: 3, valor: 300000, fecha_vencimiento: '2027-04-01' }] } } })
    await t.simular()
    return t
  }

  it('al acordar parte de las cuotas propuestas y se envían en el registro', async () => {
    const t = await conSimulacion()

    t.form.acordar_plan = true
    await nextTick()
    expect(t.form.cuotas).toEqual([{ valor: 300000, fecha_vencimiento: '2027-03-01' }, { valor: 300000, fecha_vencimiento: '2027-04-01' }])

    t.form.cuotas[0].valor = 500000
    t.form.motivo = 'Acuerdo con el estudiante'
    trasladoService.crear.mockResolvedValue({ data: { id: 1 } })
    await t.registrar()

    expect(trasladoService.crear.mock.calls[0][0].cuotas).toEqual([
      { valor: 500000, fecha_vencimiento: '2027-03-01' }, { valor: 300000, fecha_vencimiento: '2027-04-01' },
    ])
  })

  it('un plan sin valores válidos impide registrar y se puede editar', async () => {
    const t = await conSimulacion()
    t.form.acordar_plan = true
    await nextTick()
    t.form.motivo = 'Acuerdo con el estudiante'
    expect(t.puedeRegistrar.value).toBe(true)

    t.agregarCuota()
    expect(t.form.cuotas).toHaveLength(3)
    expect(t.puedeRegistrar.value).toBe(false)

    t.quitarCuota(2)
    expect(t.puedeRegistrar.value).toBe(true)
  })

  it('quitar el acuerdo vuelve al plan propuesto: no envía cuotas', async () => {
    const t = await conSimulacion()
    t.form.acordar_plan = true
    await nextTick()
    t.form.acordar_plan = false
    await nextTick()

    expect(t.form.cuotas).toEqual([])
  })
})

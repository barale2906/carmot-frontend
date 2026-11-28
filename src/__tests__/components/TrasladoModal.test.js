import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import TrasladoModal from '@/components/traslados/TrasladoModal.vue'
import TrasladoNivelacionPanel from '@/components/traslados/TrasladoNivelacionPanel.vue'
import TrasladoDetalleModal from '@/components/traslados/TrasladoDetalleModal.vue'
import FormSelect from '@/components/forms/FormSelect.vue'
import trasladoService from '@/services/trasladoService.js'

vi.mock('@/services/trasladoService.js', () => ({
  default: { opciones: vi.fn(), listar: vi.fn(), simular: vi.fn(), crear: vi.fn(), resolverNivelacion: vi.fn() },
}))

const matricula = {
  id: 4, sede_id: 1, curso_id: 10, ciclo_id: 20, fecha_matricula: '2026-11-01',
  estudiante: { name: 'Ana Pérez' }, curso: { nombre: 'Electricidad' }, ciclo: { nombre: 'Ciclo A1' },
}
const sedes  = [{ id: 1, nombre: 'Sede Norte' }, { id: 2, nombre: 'Sede Sur' }]
const cursos = [{ id: 10, nombre: 'Electricidad' }]

const OPCIONES = {
  ciclos: [{ id: 31, nombre: 'Ciclo B1', fecha_inicio: '2027-02-01', fecha_fin: '2027-06-30', jornadas: [0], programaciones: [{ id: 9, nombre: 'Programación A', jornada: 0 }] }],
  precios: [{ id: 77, producto: 'Electricidad', lista: 'Lista 2027', matricula: 300000, numero_cuotas: 4, precio_total: 1300000 }],
}

const SIMULACION = {
  tipo: 'sede', tipo_texto: 'Cambio de sede', fecha: '2026-11-28',
  origen: { ciclo: { nombre: 'Ciclo A1' } }, destino: { ciclo: { nombre: 'Ciclo B1' }, sede: { nombre: 'Sede Sur' } },
  financiero: {
    regenera_cartera: true, cambia_precio: true, valor_pagado: 400000, precio_destino: 1300000, saldo_anulado: 600000, mora_pendiente: 0,
    saldo_nuevo: 900000, monto: 1300000, tarifa_traslado: 50000, costo_traslado: 50000,
    carteras_a_cancelar: [{ id: 12, numero_cuota: 2, concepto: 'Pago de mensualidad', saldo: 200000, fecha_vencimiento: '2027-03-01' }],
    cuotas_nuevas: [{ numero_cuota: 2, valor: 900000, fecha_vencimiento: '2027-03-01' }],
  },
  nivelacion: {
    aplica: true, coincide: false, requiere_nivelacion: true, mensaje: 'Al estudiante le faltan por dictar 2 tema(s) (4 h) que el ciclo de destino ya dictó: defina la nivelación.',
    tema_actual_origen: null, tema_actual_destino: { tema: 'Tema 2', modulo: 'Módulo 1' },
    faltante_por_dictar: [{ modulo_id: 1, modulo: 'Módulo 1', horas: 4, temas: [{ tema_id: 5, tema: 'Tema 1', topico: 'Tópico 1', horas: 2, fecha_fin: '2027-02-01' }] }],
    horas_faltantes: 4, repite: [], horas_repite: 0,
  },
}

/** ModalBase real con Teleport desactivado para poder inspeccionar el contenido. */
async function montar(props = {}) {
  trasladoService.opciones.mockResolvedValue({ data: OPCIONES })
  trasladoService.listar.mockResolvedValue({ data: [] })
  const wrapper = mount(TrasladoModal, {
    props: { modelValue: false, matricula, sedes, cursos, ...props },
    global: { stubs: { teleport: true } },
  })
  await wrapper.setProps({ modelValue: true })
  await flushPromises()
  return wrapper
}

const select = (wrapper, etiqueta) => wrapper.findAllComponents(FormSelect).find((c) => c.props('label') === etiqueta)
const boton = (wrapper, texto) => wrapper.findAll('button').find((b) => b.text().includes(texto))

/** El botón es de tipo submit y el wrapper no está en el documento: se envía el formulario directamente. */
async function simular(wrapper) {
  await wrapper.find('form').trigger('submit')
  await flushPromises()
}

async function elegir(wrapper, etiqueta, valor) {
  select(wrapper, etiqueta).vm.$emit('update:modelValue', valor)
  await flushPromises()
}

beforeEach(() => vi.clearAllMocks())

describe('TrasladoModal', () => {
  it('al abrir carga los ciclos del destino y parte de la sede y el curso actuales', async () => {
    const wrapper = await montar()

    expect(trasladoService.opciones).toHaveBeenCalledWith({ matricula_id: 4, sede_id: '1', curso_id: '10' })
    expect(wrapper.text()).toContain('Sede Norte · Electricidad · Ciclo A1')
    expect(wrapper.text()).toContain('Esta matrícula no se ha trasladado.')
    expect(boton(wrapper, 'Simular traslado').attributes('disabled')).toBeDefined()
  })

  it('al elegir otra sede ofrece el precio (opcional), deduce el tipo y se puede simular', async () => {
    const wrapper = await montar()
    await elegir(wrapper, 'Sede de destino', '2')
    await elegir(wrapper, 'Ciclo de destino', '31')

    expect(wrapper.text()).toContain('Cambio de sede')
    expect(select(wrapper, 'Precio de lista del destino')).toBeTruthy()
    expect(boton(wrapper, 'Simular traslado').attributes('disabled')).toBeUndefined()
  })

  it('simula y muestra la cartera y la nivelación; registra con el motivo', async () => {
    const wrapper = await montar()
    await elegir(wrapper, 'Sede de destino', '2')
    await elegir(wrapper, 'Ciclo de destino', '31')
    await elegir(wrapper, 'Precio de lista del destino', '77')
    trasladoService.simular.mockResolvedValue({ data: SIMULACION })

    await simular(wrapper)

    expect(wrapper.text()).toContain('Cambio de sede')
    expect(wrapper.text()).toContain('$900.000')
    expect(wrapper.text()).toContain('Falta por dictar al estudiante')
    expect(wrapper.text()).toContain('Tema 1')
    expect(boton(wrapper, 'Registrar traslado').attributes('disabled')).toBeDefined()

    await wrapper.find('textarea').setValue('Cambio de domicilio del estudiante')
    trasladoService.crear.mockResolvedValue({ message: 'Traslado registrado exitosamente.', data: { id: 99 } })
    await boton(wrapper, 'Registrar traslado').trigger('click')
    await flushPromises()

    expect(trasladoService.crear).toHaveBeenCalledWith(expect.objectContaining({
      matricula_id: 4, sede_id: 2, curso_id: 10, ciclo_id: 31, programacion_id: 9, lp_precio_producto_id: 77,
      motivo: 'Cambio de domicilio del estudiante',
    }))
    expect(wrapper.emitted('saved')[0][0]).toEqual({ id: 99 })
    expect(wrapper.emitted('update:modelValue').at(-1)).toEqual([false])
  })

  it('sin elegir precio se simula y registra enviando el precio vacío: la cartera pasa tal cual', async () => {
    const wrapper = await montar()
    await elegir(wrapper, 'Sede de destino', '2')
    await elegir(wrapper, 'Ciclo de destino', '31')
    trasladoService.simular.mockResolvedValue({ data: {
      ...SIMULACION,
      financiero: { ...SIMULACION.financiero, cambia_precio: false, precio_destino: null, saldo_nuevo: 600000, monto: null },
    } })

    await simular(wrapper)

    expect(trasladoService.simular).toHaveBeenCalledWith(expect.objectContaining({ lp_precio_producto_id: null }))
    expect(wrapper.text()).toContain('Sin cambio')
    expect(wrapper.text()).toContain('pasa tal cual, con los mismos valores y vencimientos')

    await wrapper.find('textarea').setValue('Cambio de domicilio del estudiante')
    trasladoService.crear.mockResolvedValue({ message: 'ok', data: { id: 5 } })
    await boton(wrapper, 'Registrar traslado').trigger('click')
    await flushPromises()

    expect(trasladoService.crear).toHaveBeenCalledWith(expect.objectContaining({ lp_precio_producto_id: null }))
  })

  it('un error del backend se muestra y no cierra el modal', async () => {
    const wrapper = await montar()
    await elegir(wrapper, 'Sede de destino', '2')
    await elegir(wrapper, 'Ciclo de destino', '31')
    trasladoService.simular.mockRejectedValue({ response: { status: 422, data: { message: 'inválido', errors: { matricula_id: ['Solo se puede trasladar una matrícula vigente.'] } } } })

    await simular(wrapper)

    expect(wrapper.text()).toContain('Solo se puede trasladar una matrícula vigente.')
    expect(wrapper.emitted('saved')).toBeUndefined()
  })

  it('el plan de pagos y la condonación solo se ofrecen con el permiso especial', async () => {
    const sinPermiso = await montar()
    await elegir(sinPermiso, 'Sede de destino', '2')
    await elegir(sinPermiso, 'Ciclo de destino', '31')
    trasladoService.simular.mockResolvedValue({ data: SIMULACION })
    await simular(sinPermiso)
    expect(sinPermiso.text()).not.toContain('Acordar el plan de pagos')
    expect(sinPermiso.text()).not.toContain('Condonar el cobro')

    const conPermiso = await montar({ puedeAcordarPago: true })
    await elegir(conPermiso, 'Sede de destino', '2')
    await elegir(conPermiso, 'Ciclo de destino', '31')
    await simular(conPermiso)
    expect(conPermiso.text()).toContain('Acordar el plan de pagos')
    expect(conPermiso.text()).toContain('Condonar el cobro del traslado ($50.000)')

    const acordar = conPermiso.findAll('input[type="checkbox"]').at(1)
    await acordar.setValue(true)
    expect(conPermiso.text()).toContain('Plan de pagos acordado')
    expect(conPermiso.text()).toContain('Total acordado: $900.000')
  })
})

describe('TrasladoNivelacionPanel', () => {
  it('explica lo que falta por dictar por módulo y tema', () => {
    const wrapper = mount(TrasladoNivelacionPanel, { props: { nivelacion: SIMULACION.nivelacion } })

    expect(wrapper.text()).toContain('defina la nivelación')
    expect(wrapper.text()).toContain('Falta por dictar al estudiante')
    expect(wrapper.text()).toContain('Módulo 1')
    expect(wrapper.text()).toContain('Tema 1')
    expect(wrapper.text()).toContain('Sin tema en curso ni por dictar')
    expect(wrapper.text()).not.toContain('El estudiante repetirá')
  })

  it('cuando no aplica solo muestra el mensaje', () => {
    const wrapper = mount(TrasladoNivelacionPanel, {
      props: { nivelacion: { aplica: false, requiere_nivelacion: false, mensaje: 'El cambio de curso inicia el curso nuevo desde el principio; no requiere nivelación.' } },
    })

    expect(wrapper.text()).toContain('no requiere nivelación')
    expect(wrapper.text()).not.toContain('Tema que le sigue en su ciclo actual')
  })

  it('no pinta nada sin nivelación', () => {
    expect(mount(TrasladoNivelacionPanel, { props: { nivelacion: null } }).html()).toBe('<!--v-if-->')
  })
})

describe('TrasladoDetalleModal', () => {
  const traslado = {
    id: 7, tipo: 'sede', tipo_texto: 'Cambio de sede', fecha: '2026-11-28', motivo: 'Cambio de domicilio', usuario: { name: 'Coordinadora' },
    estudiante: { name: 'Ana Pérez' },
    origen: { sede: { nombre: 'Sede Norte' }, curso: { nombre: 'Electricidad' }, ciclo: { nombre: 'Ciclo A1' }, programacion: { nombre: null } },
    destino: { sede: { nombre: 'Sede Sur' }, curso: { nombre: 'Electricidad' }, ciclo: { nombre: 'Ciclo B1' }, programacion: { nombre: 'Programación A' } },
    financiero: { valor_pagado: 400000, saldo_anulado: 600000, saldo_nuevo: 900000, costo_traslado: 0 },
    reposiciones_canceladas: 0, nivelacion: SIMULACION.nivelacion, nivelacion_pendiente: true,
  }

  async function montarDetalle(props = {}) {
    const wrapper = mount(TrasladoDetalleModal, {
      props: { modelValue: false, traslado, ...props },
      global: { stubs: { teleport: true } },
    })
    await wrapper.setProps({ modelValue: true })
    return wrapper
  }

  it('muestra origen, destino, cartera y la nivelación pendiente', async () => {
    const wrapper = await montarDetalle()

    expect(wrapper.text()).toContain('Sede Norte')
    expect(wrapper.text()).toContain('Programación A')
    expect(wrapper.text()).toContain('$900.000')
    expect(wrapper.text()).toContain('Sin cobro')
    expect(wrapper.text()).toContain('Pendiente')
    expect(wrapper.find('textarea').exists()).toBe(false)
  })

  it('quien puede resolver cierra la nivelación con lo acordado', async () => {
    const wrapper = await montarDetalle({ puedeResolver: true })
    trasladoService.resolverNivelacion.mockResolvedValue({ message: 'Nivelación marcada como resuelta.', data: { id: 7 } })

    expect(boton(wrapper, 'Marcar nivelación como resuelta').attributes('disabled')).toBeDefined()
    await wrapper.find('textarea').setValue('Refuerzo los sábados')
    await boton(wrapper, 'Marcar nivelación como resuelta').trigger('click')
    await flushPromises()

    expect(trasladoService.resolverNivelacion).toHaveBeenCalledWith(7, { observaciones: 'Refuerzo los sábados' })
    expect(wrapper.emitted('changed')[0][0]).toEqual({ id: 7 })
  })
})

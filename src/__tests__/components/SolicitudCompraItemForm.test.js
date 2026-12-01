import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import SolicitudCompraItemForm from '@/components/inventario/SolicitudCompraItemForm.vue'
import { itemVacio, ORIGENES } from '@/utils/solicitudesCompra.js'

const stubs = {
  InvProductoBuscador: { name: 'InvProductoBuscador', props: ['selectedProduct'], emits: ['select', 'clear'], template: '<div class="buscador" />' },
  SearchableSelect: { name: 'SearchableSelect', props: ['options', 'modelValue'], emits: ['select'], template: '<div class="alternos" />' },
  FormInput: { name: 'FormInput', props: ['modelValue', 'label', 'error'], template: '<div class="input">{{ label }}</div>' },
  FormSelect: { name: 'FormSelect', props: ['modelValue', 'label', 'error', 'options'], template: '<div class="select">{{ label }}</div>' },
  FormTextarea: { name: 'FormTextarea', props: ['modelValue', 'label', 'required'], template: '<div class="textarea">{{ label }}</div>' },
  FuentesCompraEditor: { name: 'FuentesCompraEditor', props: ['modelValue', 'errors'], template: '<div class="fuentes" />' },
}

const montar = (item, props = {}) => mount(SolicitudCompraItemForm, { props: { item, ...props }, global: { stubs } })
const botonOrigen = (wrapper, texto) => wrapper.findAll('[role="group"] button').find(b => b.text() === texto)

describe('SolicitudCompraItemForm', () => {
  it('un elemento de inventario muestra el buscador y la justificación es opcional', () => {
    const wrapper = montar(itemVacio(ORIGENES.INVENTARIO))

    expect(wrapper.find('.buscador').exists()).toBe(true)
    const justificacion = wrapper.findAllComponents({ name: 'FormTextarea' }).find(c => c.props('label').startsWith('Justificación'))
    expect(justificacion.props('label')).toContain('opcional')
    expect(justificacion.props('required')).toBe(false)
  })

  it('un alterno o un elemento nuevo exigen la justificación', () => {
    for (const origen of [ORIGENES.ALTERNO, ORIGENES.NUEVO]) {
      const wrapper = montar(itemVacio(origen))
      const justificacion = wrapper.findAllComponents({ name: 'FormTextarea' }).find(c => c.props('label').startsWith('Justificación'))
      expect(justificacion.props('required')).toBe(true)
    }
  })

  it('un elemento nuevo pide nombre, clasificación y lugares de compra', () => {
    const wrapper = montar(itemVacio(ORIGENES.NUEVO))
    const etiquetas = [...wrapper.findAll('.input'), ...wrapper.findAll('.select')].map(e => e.text())

    expect(etiquetas).toEqual(expect.arrayContaining(['Nombre del elemento', 'Clasificación', 'Precio estimado']))
    expect(wrapper.find('.fuentes').exists()).toBe(true)
  })

  it('cambiar el origen edita el elemento en sitio', async () => {
    const item = itemVacio(ORIGENES.INVENTARIO)
    const wrapper = montar(item)

    await botonOrigen(wrapper, 'Elemento nuevo').trigger('click')

    expect(item.origen).toBe(ORIGENES.NUEVO)
    expect(wrapper.find('.buscador').exists()).toBe(false)
  })

  it('al elegir un producto del inventario lo guarda en el elemento', () => {
    const item = itemVacio(ORIGENES.INVENTARIO)
    const wrapper = montar(item)

    wrapper.findComponent({ name: 'InvProductoBuscador' }).vm.$emit('select', { id: 12, nombre: 'Cable' })

    expect(item.producto).toEqual({ id: 12, nombre: 'Cable' })
  })

  it('al elegir un alterno registrado guarda el producto completo (con su id)', () => {
    const item = itemVacio(ORIGENES.ALTERNO)
    const wrapper = montar(item, { alternos: [{ id: 7, nombre: 'Punta', grupo: 'herramienta' }] })

    const select = wrapper.findComponent({ name: 'SearchableSelect' })
    expect(select.props('options')).toEqual([expect.objectContaining({ value: 7, label: 'Punta' })])
    select.vm.$emit('select', select.props('options')[0])

    expect(item.productoAlterno).toMatchObject({ id: 7, nombre: 'Punta' })
  })

  it('deshabilita los orígenes que el rol no puede usar', () => {
    const wrapper = montar(itemVacio(ORIGENES.NUEVO), { puedeCatalogo: false, puedeAlternos: false })

    expect(botonOrigen(wrapper, 'Catálogo de inventario').attributes('disabled')).toBeDefined()
    expect(botonOrigen(wrapper, 'Alterno registrado').attributes('disabled')).toBeDefined()
    expect(botonOrigen(wrapper, 'Elemento nuevo').attributes('disabled')).toBeUndefined()
  })

  it('el botón Quitar solo aparece si hay más de una fila y avisa al padre', async () => {
    const solo = montar(itemVacio(), { puedeQuitar: false })
    expect(solo.text()).not.toContain('Quitar')

    const varias = montar(itemVacio())
    await varias.findAll('button').find(b => b.text().includes('Quitar')).trigger('click')
    expect(varias.emitted('quitar')).toHaveLength(1)
  })

  it('muestra el error del campo cantidad', () => {
    const wrapper = montar(itemVacio(), { errors: { cantidad: 'La cantidad debe ser al menos 1.' } })
    const cantidad = wrapper.findAllComponents({ name: 'FormInput' }).find(c => c.props('label') === 'Cantidad')
    expect(cantidad.props('error')).toBe('La cantidad debe ser al menos 1.')
  })
})

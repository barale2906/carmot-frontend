import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import SolicitudCompraDecisionPanel from '@/components/inventario/SolicitudCompraDecisionPanel.vue'
import invSolicitudCompraService from '@/services/invSolicitudCompraService.js'

vi.mock('@/services/invSolicitudCompraService.js', () => ({ default: { decidir: vi.fn() } }))
vi.mock('@/services/invProveedorService.js', () => ({
  default: { getActivos: vi.fn().mockResolvedValue({ data: [{ id: 2, razon_social: 'Gestora Silva' }] }) },
}))
vi.mock('@/services/invAlmacenService.js', () => ({
  default: { getActivos: vi.fn().mockResolvedValue({ data: [{ id: 3, nombre: 'Bodega Duitama' }, { id: 4, nombre: 'Bodega Norte' }] }) },
}))

const FormInputStub = { name: 'FormInput', props: ['modelValue', 'label', 'error'], emits: ['update:modelValue'], template: '<div class="input">{{ label }} {{ error }}</div>' }
const FormSelectStub = { name: 'FormSelect', props: ['modelValue', 'label', 'error', 'options'], emits: ['update:modelValue'], template: '<div class="select">{{ label }} {{ error }}</div>' }

const solicitud = {
  id: 1,
  items: [
    { id: 10, origen: 'inventario', producto: { nombre: 'Cable' }, cantidad: 10, status: 'pendiente' },
    { id: 11, origen: 'alterno', producto_alterno: { nombre: 'Punta' }, cantidad: 1, status: 'pendiente' },
    { id: 12, origen: 'alterno', producto_alterno: { nombre: 'Ya decidido' }, cantidad: 1, status: 'aprobado' },
  ],
}

async function montar() {
  const wrapper = mount(SolicitudCompraDecisionPanel, {
    props: { solicitud },
    global: { stubs: { FormInput: FormInputStub, FormSelect: FormSelectStub } },
  })
  await flushPromises()
  return wrapper
}

const botones = (wrapper, texto) => wrapper.findAll('button').filter(b => b.text() === texto)
const registrar = (wrapper) => botones(wrapper, 'Registrar decisión')[0]

beforeEach(() => vi.clearAllMocks())

describe('SolicitudCompraDecisionPanel', () => {
  it('lista solo los elementos pendientes', async () => {
    const wrapper = await montar()
    expect(botones(wrapper, 'Aprobar')).toHaveLength(2)
    expect(wrapper.text()).not.toContain('Ya decidido')
  })

  it('no registra nada mientras no se decida algún elemento', async () => {
    const wrapper = await montar()
    await registrar(wrapper).trigger('click')

    expect(invSolicitudCompraService.decidir).not.toHaveBeenCalled()
    expect(wrapper.find('[role="alert"]').text()).toMatch(/al menos un elemento/i)
  })

  it('aprobar un elemento de inventario exige proveedor y almacén', async () => {
    const wrapper = await montar()
    await botones(wrapper, 'Aprobar')[0].trigger('click')
    await registrar(wrapper).trigger('click')

    expect(invSolicitudCompraService.decidir).not.toHaveBeenCalled()
    expect(wrapper.text()).toMatch(/proveedor es obligatorio/i)
    expect(wrapper.text()).toMatch(/Elige el almacén destino/i)
  })

  it('rechazar exige el motivo', async () => {
    const wrapper = await montar()
    await botones(wrapper, 'Rechazar')[1].trigger('click')
    await registrar(wrapper).trigger('click')

    expect(invSolicitudCompraService.decidir).not.toHaveBeenCalled()
    expect(wrapper.text()).toMatch(/motivo del rechazo/i)
  })

  it('aprobar un alterno no pide proveedor ni almacén y se envía como autorización', async () => {
    invSolicitudCompraService.decidir.mockResolvedValue({ data: { id: 1 }, ordenes_compra: [] })

    const wrapper = await montar()
    await botones(wrapper, 'Aprobar')[1].trigger('click')
    await registrar(wrapper).trigger('click')
    await flushPromises()

    expect(invSolicitudCompraService.decidir).toHaveBeenCalledWith(1, {
      decisiones: [{ item_id: 11, aprobado: true, cantidad_aprobada: 1 }],
    })
    expect(wrapper.emitted('decidida')[0][0].ordenes_compra).toEqual([])
  })

  it('un 422 por elemento ya decidido pide recargar la solicitud', async () => {
    invSolicitudCompraService.decidir.mockRejectedValue({
      response: { status: 422, data: { message: 'El ítem #11 ya fue decidido.' } },
    })

    const wrapper = await montar()
    await botones(wrapper, 'Aprobar')[1].trigger('click')
    await registrar(wrapper).trigger('click')
    await flushPromises()

    expect(wrapper.emitted('recargar')).toHaveLength(1)
    expect(wrapper.find('[role="alert"]').text()).toMatch(/ya fue decidido/)
  })

  it('un error por campo del backend se muestra en el elemento correcto', async () => {
    invSolicitudCompraService.decidir.mockRejectedValue({
      response: { status: 422, data: { message: 'x', errors: { 'decisiones.0.cantidad_aprobada': ['La cantidad aprobada no puede superar la solicitada (1).'] } } },
    })

    const wrapper = await montar()
    await botones(wrapper, 'Aprobar')[1].trigger('click')
    await registrar(wrapper).trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('no puede superar la solicitada')
  })
})

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import FirmaCapturaModal from '@/components/firmas/FirmaCapturaModal.vue'
import docFirmaService from '@/services/docFirmaService.js'

vi.mock('@/services/docFirmaService.js', () => ({ default: { capturar: vi.fn() } }))

const ModalBaseStub = { template: '<div><slot /><slot name="footer" /></div>' }
const FirmaPadStub = {
  name: 'FirmaPad',
  props: ['modelValue'],
  emits: ['update:modelValue', 'dispositivo'],
  template: '<div class="pad" />',
}
const HuellaStub = { name: 'HuellaCaptura', props: ['modelValue'], emits: ['update:modelValue'], template: '<div class="huella" />' }

const espacio = { clave: 'firma_1', etiqueta: 'Estudiante', rol: 'estudiante', con_huella: true, firmado: false }
const documento = { tipo_documento_id: 7, tipo_documento: 'Hoja de matrícula' }
const trazos = [[{ x: 10, y: 20, p: 0.5, t: 0 }, { x: 50, y: 60, p: 0.5, t: 20 }]]

const montar = (props = {}) => mount(FirmaCapturaModal, {
  props: { modelValue: true, espacio, documento, matriculaId: 48, ...props },
  global: { stubs: { ModalBase: ModalBaseStub, FirmaPad: FirmaPadStub, HuellaCaptura: HuellaStub } },
})

const guardar = (wrapper) => wrapper.findAll('button').find(b => b.text().includes('Guardar firma'))

beforeEach(() => vi.clearAllMocks())

describe('FirmaCapturaModal', () => {
  it('sin firma dibujada no deja guardar', () => {
    expect(guardar(montar()).attributes('disabled')).toBeDefined()
  })

  it('guarda solo la firma (sin lector de huellas): el payload no lleva huella', async () => {
    docFirmaService.capturar.mockResolvedValue({})
    const wrapper = montar({ huellaPermitida: false, motivoHuella: 'Sin lector' })

    const pad = wrapper.findComponent({ name: 'FirmaPad' })
    pad.vm.$emit('dispositivo', 'Mouse')
    pad.vm.$emit('update:modelValue', trazos)
    await wrapper.vm.$nextTick()
    await guardar(wrapper).trigger('click')
    await flushPromises()

    const payload = docFirmaService.capturar.mock.calls[0][0]
    expect(payload).toMatchObject({ tipo_documento_id: 7, entidad_id: 48, clave: 'firma_1', dispositivo_firma: 'Mouse' })
    expect(payload.firma).toMatchObject({ ancho: 600, alto: 200 })
    expect(payload.firma.trazos[0]).toHaveLength(2)
    expect(payload).not.toHaveProperty('huella')
    expect(wrapper.emitted('capturada')[0]).toEqual([7])
  })

  it('si la huella no está permitida explica el motivo y aclara que la firma sí se guarda', () => {
    const wrapper = montar({ huellaPermitida: false, motivoHuella: 'Primero debe firmarse la autorización.' })
    expect(wrapper.text()).toContain('Primero debe firmarse la autorización.')
    expect(wrapper.text()).toContain('La firma sí se puede guardar ahora')
    expect(wrapper.find('.huella').exists()).toBe(false)
  })

  it('aclara que no hace falta una tableta', () => {
    expect(montar().text()).toMatch(/No se necesita una tableta/)
  })

  it('muestra el error del backend si no se pudo guardar', async () => {
    docFirmaService.capturar.mockRejectedValue({ response: { data: { errors: { huella: ['Falta la autorización.'] } } } })
    const wrapper = montar()
    wrapper.findComponent({ name: 'FirmaPad' }).vm.$emit('update:modelValue', trazos)
    await wrapper.vm.$nextTick()
    await guardar(wrapper).trigger('click')
    await flushPromises()

    expect(wrapper.find('[role="alert"]').text()).toBe('Falta la autorización.')
    expect(wrapper.emitted('capturada')).toBeUndefined()
  })
})

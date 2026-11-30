import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import MatriculaHistorialCambiosModal from '@/components/academico/MatriculaHistorialCambiosModal.vue'
import matriculaService from '@/services/matriculaService.js'

vi.mock('@/services/matriculaService.js', () => ({
  default: { getHistorialCambios: vi.fn() },
}))

/** ModalBase real usa Teleport; este stub pinta el contenido y el footer en línea. */
const ModalBaseStub = { template: '<div><slot /><slot name="footer" /></div>' }
const FormSelectStub = {
  name: 'FormSelect',
  props: ['modelValue', 'options'],
  emits: ['update:modelValue', 'change'],
  template: '<select />',
}

const matricula = { id: 345, estudiante: { name: 'Juan Pérez' }, curso: { nombre: 'Soldadura' } }

const cambio = (extra = {}) => ({
  id: 41, campo: 'direccion', valor_anterior: 'Calle 1 # 2-3', valor_nuevo: 'Carrera 9 # 8-7',
  motivo: 'Corrección de digitación', usuario: { id: 7, name: 'Ana Torres' }, created_at: '2026-07-20T15:00:00.000000Z', ...extra,
})

async function abrir() {
  const wrapper = mount(MatriculaHistorialCambiosModal, {
    props: { modelValue: false, matricula },
    global: { stubs: { ModalBase: ModalBaseStub, FormSelect: FormSelectStub } },
  })
  await wrapper.setProps({ modelValue: true })
  await flushPromises()
  return wrapper
}

beforeEach(() => vi.clearAllMocks())

describe('MatriculaHistorialCambiosModal', () => {
  it('al abrirse pide la primera página del historial de la matrícula', async () => {
    matriculaService.getHistorialCambios.mockResolvedValue({ data: [cambio()], meta: { current_page: 1, last_page: 1, total: 1 } })

    await abrir()

    expect(matriculaService.getHistorialCambios).toHaveBeenCalledWith(345, { page: 1, per_page: 15 })
  })

  it('muestra el campo, el antes y después, el motivo y quién lo hizo', async () => {
    matriculaService.getHistorialCambios.mockResolvedValue({ data: [cambio()], meta: { current_page: 1, last_page: 1, total: 1 } })

    const wrapper = await abrir()
    const texto = wrapper.find('tbody').text()

    expect(texto).toContain('Dirección')
    expect(texto).toContain('Calle 1 # 2-3')
    expect(texto).toContain('Carrera 9 # 8-7')
    expect(texto).toContain('Corrección de digitación')
    expect(texto).toContain('Ana Torres')
  })

  it('los valores vacíos se muestran como «(vacío)» y un cambio sin motivo como guion', async () => {
    matriculaService.getHistorialCambios.mockResolvedValue({
      data: [cambio({ valor_anterior: null, motivo: null })],
      meta: { current_page: 1, last_page: 1, total: 1 },
    })

    const wrapper = await abrir()

    expect(wrapper.find('tbody').text()).toContain('(vacío)')
    expect(wrapper.findAll('tbody td')[4].text()).toBe('—')
  })

  it('sin cambios explica que el historial empieza con el módulo', async () => {
    matriculaService.getHistorialCambios.mockResolvedValue({ data: [], meta: { current_page: 1, last_page: 1, total: 0 } })

    const wrapper = await abrir()

    expect(wrapper.find('table').exists()).toBe(false)
    expect(wrapper.text()).toContain('no tiene cambios registrados')
  })

  it('pagina el historial', async () => {
    matriculaService.getHistorialCambios.mockResolvedValue({ data: [cambio()], meta: { current_page: 1, last_page: 3, total: 40 } })
    const wrapper = await abrir()
    matriculaService.getHistorialCambios.mockClear()

    await wrapper.findAll('button').find((b) => b.text() === 'Siguiente').trigger('click')

    expect(matriculaService.getHistorialCambios).toHaveBeenCalledWith(345, { page: 2, per_page: 15 })
    expect(wrapper.text()).toContain('Página 1 de 3 · 40 cambios')
  })

  it('el filtro por campo usa los campos ya vistos y vuelve a la primera página', async () => {
    matriculaService.getHistorialCambios.mockResolvedValue({
      data: [cambio(), cambio({ id: 42, campo: 'monto' })],
      meta: { current_page: 1, last_page: 1, total: 2 },
    })
    const wrapper = await abrir()
    matriculaService.getHistorialCambios.mockClear()

    const filtro = wrapper.findComponent(FormSelectStub)
    expect(filtro.props('options').map((o) => o.value)).toEqual(['', 'direccion', 'monto'])

    filtro.vm.$emit('update:modelValue', 'monto')
    filtro.vm.$emit('change', 'monto')
    await flushPromises()

    expect(matriculaService.getHistorialCambios).toHaveBeenCalledWith(345, { page: 1, per_page: 15, campo: 'monto' })
  })

  it('explica un 403 con un mensaje claro', async () => {
    matriculaService.getHistorialCambios.mockRejectedValue({ response: { status: 403 } })

    const wrapper = await abrir()

    expect(wrapper.text()).toContain('No tienes permiso para ver el historial')
  })
})

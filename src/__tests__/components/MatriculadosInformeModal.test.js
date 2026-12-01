import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import MatriculadosInformeModal from '@/components/academico/MatriculadosInformeModal.vue'
import matriculaService from '@/services/matriculaService.js'
import { descargarBlob } from '@/utils/descargas.js'

vi.mock('@/services/matriculaService.js', () => ({
  default: { descargarReporteMatriculados: vi.fn() },
}))
vi.mock('@/utils/descargas.js', async (importOriginal) => ({
  ...(await importOriginal()),
  descargarBlob: vi.fn(),
}))

const ModalBaseStub = { template: '<div><slot /><slot name="footer" /></div>' }
const FormSelectStub = {
  name: 'FormSelect',
  props: ['modelValue', 'options', 'label', 'error'],
  emits: ['update:modelValue'],
  template: '<div><span class="error">{{ error }}</span></div>',
}
const FormInputStub = {
  name: 'FormInput',
  props: ['modelValue', 'label', 'error'],
  emits: ['update:modelValue'],
  template: '<div><span class="error">{{ error }}</span></div>',
}

const montar = () => mount(MatriculadosInformeModal, {
  props: { modelValue: true, sedes: [{ id: 1, nombre: 'Duitama' }], cursos: [{ id: 5, nombre: 'Soldadura' }], ciclos: [] },
  global: { stubs: { ModalBase: ModalBaseStub, FormSelect: FormSelectStub, FormInput: FormInputStub } },
})

const campo = (wrapper, etiqueta) =>
  wrapper.findAllComponents({ name: 'FormSelect' }).concat(wrapper.findAllComponents({ name: 'FormInput' }))
    .find(c => c.props('label') === etiqueta)

const botonDescargar = (wrapper) => wrapper.findAll('button').find(b => b.text().includes('Descargar informe'))

/** Error de axios con `responseType: 'blob'`: el JSON del backend llega envuelto en un Blob. */
const errorBlob = (status, cuerpo) => ({ response: { status, data: new Blob([JSON.stringify(cuerpo)]) } })

beforeEach(() => vi.clearAllMocks())

describe('MatriculadosInformeModal', () => {
  it('sin filtros descarga el informe completo y entrega el archivo con el nombre del backend', async () => {
    const archivo = new Blob(['xls'])
    matriculaService.descargarReporteMatriculados.mockResolvedValue({ archivo, nombre: 'matriculados-2026-11-30.xls' })

    const wrapper = montar()
    await botonDescargar(wrapper).trigger('click')
    await flushPromises()

    expect(matriculaService.descargarReporteMatriculados).toHaveBeenCalledWith({})
    expect(descargarBlob).toHaveBeenCalledWith(archivo, 'matriculados-2026-11-30.xls')
  })

  it('envía solo los filtros elegidos', async () => {
    matriculaService.descargarReporteMatriculados.mockResolvedValue({ archivo: new Blob([]), nombre: 'm.xls' })

    const wrapper = montar()
    campo(wrapper, 'Sede').vm.$emit('update:modelValue', '1')
    campo(wrapper, 'Estado académico').vm.$emit('update:modelValue', '7')
    await wrapper.vm.$nextTick()
    await botonDescargar(wrapper).trigger('click')
    await flushPromises()

    expect(matriculaService.descargarReporteMatriculados).toHaveBeenCalledWith({ sede_id: 1, estado_academico: 7 })
  })

  it('no llama al backend si el rango de fechas está incompleto', async () => {
    const wrapper = montar()
    campo(wrapper, 'Matriculados desde').vm.$emit('update:modelValue', '2026-01-01')
    await wrapper.vm.$nextTick()
    await botonDescargar(wrapper).trigger('click')
    await flushPromises()

    expect(matriculaService.descargarReporteMatriculados).not.toHaveBeenCalled()
    expect(campo(wrapper, 'Matriculados hasta').props('error')).toMatch(/fecha final/i)
  })

  it('un 422 llega como blob: muestra el error en el campo que lo causó', async () => {
    matriculaService.descargarReporteMatriculados.mockRejectedValue(errorBlob(422, {
      message: 'Revisa los filtros.',
      errors: { fecha_matricula_fin: ['La fecha final no puede ser anterior a la inicial.'] },
    }))

    const wrapper = montar()
    await botonDescargar(wrapper).trigger('click')
    await flushPromises()

    // jsdom no tiene Blob.text(): el cuerpo se lee con FileReader, que resuelve fuera de la cola de promesas
    await vi.waitFor(() =>
      expect(campo(wrapper, 'Matriculados hasta').props('error')).toBe('La fecha final no puede ser anterior a la inicial.')
    )
    expect(descargarBlob).not.toHaveBeenCalled()
  })

  it('un 403 indica que falta el permiso', async () => {
    matriculaService.descargarReporteMatriculados.mockRejectedValue(errorBlob(403, { message: 'Sin permiso' }))

    const wrapper = montar()
    await botonDescargar(wrapper).trigger('click')
    await flushPromises()

    await vi.waitFor(() => expect(wrapper.find('[role="alert"]').text()).toMatch(/permiso/i))
  })

  it('mientras genera el informe deshabilita el botón', async () => {
    let terminar
    matriculaService.descargarReporteMatriculados.mockReturnValue(new Promise(resolve => { terminar = resolve }))

    const wrapper = montar()
    await botonDescargar(wrapper)?.trigger('click')
    const enCurso = wrapper.findAll('button').find(b => b.text().includes('Generando'))

    expect(enCurso.attributes('disabled')).toBeDefined()
    terminar({ archivo: new Blob([]), nombre: 'm.xls' })
    await flushPromises()
  })
})

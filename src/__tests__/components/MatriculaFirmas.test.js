import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import MatriculaFirmas from '@/components/academico/MatriculaFirmas.vue'
import docFirmaService from '@/services/docFirmaService.js'

vi.mock('@/services/docFirmaService.js', () => ({
  default: { getEstado: vi.fn(), revocar: vi.fn() },
}))
vi.mock('@/composables/useConfirm.js', () => ({
  useConfirm: () => ({ confirm: vi.fn().mockResolvedValue(true) }),
}))

const CapturaStub = { name: 'FirmaCapturaModal', props: ['modelValue', 'espacio', 'documento', 'matriculaId', 'huellaPermitida', 'motivoHuella'], template: '<div />' }

const documentos = [
  { tipo_documento_id: 1, codigo: 'CONTRATO', tipo_documento: 'Contrato' },
  { tipo_documento_id: 2, codigo: 'AUTORIZACION_TRATAMIENTO_DATOS', tipo_documento: 'Autorización de datos' },
  { tipo_documento_id: 3, codigo: 'PAGARE', tipo_documento: 'Pagaré' },
]

const espacio = (extra = {}) => ({
  clave: 'firma_1', etiqueta: 'Contratante', rol: 'contratante', con_huella: true,
  requerida: true, firmado: false, captura: null, ...extra,
})

const estadoPorDocumento = {
  1: { firmas: [espacio(), espacio({ clave: 'firma_2', etiqueta: 'Representante legal', rol: 'funcionario', con_huella: false, firmado: true })] },
  2: { firmas: [espacio({ firmado: true, captura: { id: 41, rol: 'acudiente', con_firma: true, con_huella: true, capturado_at: '2026-06-10T14:12:00.000000Z', contenido_vigente: true } })] },
  3: { firmas: [] },
}

function montar(props = {}) {
  return mount(MatriculaFirmas, {
    props: { matriculaId: 345, documentos, puedeCapturar: true, puedeRevocar: true, ...props },
    global: { stubs: { FirmaCapturaModal: CapturaStub } },
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  docFirmaService.getEstado.mockImplementation(async ({ tipo_documento_id }) => ({ data: estadoPorDocumento[tipo_documento_id] }))
})

describe('MatriculaFirmas', () => {
  it('consulta el estado de cada documento con la autorización de datos primero', async () => {
    montar()
    await flushPromises()

    expect(docFirmaService.getEstado.mock.calls.map(([params]) => params.tipo_documento_id)).toEqual([2, 1, 3])
    expect(docFirmaService.getEstado).toHaveBeenCalledWith({ tipo_documento_id: 1, entidad_id: 345 }, { _silent: true })
  })

  it('muestra solo los documentos con espacios de firma y el avance', async () => {
    const wrapper = montar()
    await flushPromises()

    const titulos = wrapper.findAll('h4').map((h) => h.text())
    expect(titulos).toEqual(['Autorización de datos', 'Contrato'])
    expect(wrapper.text()).toContain('2 de 3 firmadas')
    expect(wrapper.text()).toContain('Pendiente')
  })

  it('un funcionario no se captura aquí: firma con la firma registrada en su ficha', async () => {
    const wrapper = montar()
    await flushPromises()

    const fila = wrapper.findAll('li').find((li) => li.text().includes('Representante legal'))
    expect(fila.text()).toContain('Firmado')
    expect(fila.findAll('button')).toHaveLength(0)
  })

  it('sin permiso de captura no ofrece capturar ni revocar', async () => {
    const wrapper = montar({ puedeCapturar: false, puedeRevocar: false })
    await flushPromises()

    expect(wrapper.findAll('button')).toHaveLength(0)
  })

  it('al capturar abre la ventana con el espacio y avisa que la huella no está permitida si la autorización no está firmada', async () => {
    docFirmaService.getEstado.mockImplementation(async ({ tipo_documento_id }) => ({
      data: tipo_documento_id === 2 ? { firmas: [espacio()] } : estadoPorDocumento[tipo_documento_id],
    }))
    const wrapper = montar()
    await flushPromises()

    const fila = wrapper.findAll('article').find((a) => a.find('h4').text() === 'Contrato').findAll('li')[0]
    await fila.findAll('button').find((b) => b.text() === 'Capturar').trigger('click')

    const modal = wrapper.findComponent(CapturaStub)
    expect(modal.props('modelValue')).toBe(true)
    expect(modal.props('documento').codigo).toBe('CONTRATO')
    expect(modal.props('espacio').clave).toBe('firma_1')
    expect(modal.props('huellaPermitida')).toBe(false)
    expect(modal.props('motivoHuella')).toContain('Primero')
  })

  it('con la autorización firmada permite la huella en los demás documentos', async () => {
    const wrapper = montar()
    await flushPromises()

    const fila = wrapper.findAll('article').find((a) => a.find('h4').text() === 'Contrato').findAll('li')[0]
    await fila.findAll('button').find((b) => b.text() === 'Capturar').trigger('click')

    expect(wrapper.findComponent(CapturaStub).props('huellaPermitida')).toBe(true)
  })

  it('tras capturar vuelve a consultar y avisa para refrescar el documento', async () => {
    const wrapper = montar()
    await flushPromises()
    docFirmaService.getEstado.mockClear()

    wrapper.findComponent(CapturaStub).vm.$emit('capturada', 1)
    await flushPromises()

    expect(docFirmaService.getEstado).toHaveBeenCalledTimes(3)
    expect(wrapper.emitted('actualizado')).toEqual([[1]])
  })

  it('revoca la captura y avisa para refrescar el documento', async () => {
    docFirmaService.revocar.mockResolvedValue({})
    const wrapper = montar()
    await flushPromises()

    const fila = wrapper.findAll('article').find((a) => a.find('h4').text() === 'Autorización de datos').find('li')
    await fila.findAll('button').find((b) => b.text() === 'Revocar').trigger('click')
    await flushPromises()

    expect(docFirmaService.revocar).toHaveBeenCalledWith(41)
    expect(wrapper.emitted('actualizado')).toEqual([[2]])
  })

  it('un documento cuya consulta falla simplemente no muestra firmas', async () => {
    docFirmaService.getEstado.mockImplementation(async ({ tipo_documento_id }) => {
      if (tipo_documento_id === 1) throw new Error('403')
      return { data: estadoPorDocumento[tipo_documento_id] }
    })
    const wrapper = montar()
    await flushPromises()

    expect(wrapper.findAll('h4').map((h) => h.text())).toEqual(['Autorización de datos'])
  })

  it('no muestra nada si ningún documento define firmas', async () => {
    docFirmaService.getEstado.mockResolvedValue({ data: { firmas: [] } })
    const wrapper = montar()
    await flushPromises()

    expect(wrapper.find('section').exists()).toBe(false)
  })
})

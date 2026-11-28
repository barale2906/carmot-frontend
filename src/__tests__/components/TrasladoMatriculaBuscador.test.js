import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import TrasladoMatriculaBuscador from '@/components/traslados/TrasladoMatriculaBuscador.vue'
import estudianteService from '@/services/estudianteService.js'
import matriculaService from '@/services/matriculaService.js'

vi.mock('@/services/estudianteService.js', () => ({
  default: { buscar: vi.fn() },
}))
vi.mock('@/services/matriculaService.js', () => ({
  default: { getAll: vi.fn() },
}))

const ana = { id: 7, name: 'Ana Daniela Pérez Alfonso', documento: '102030' }

const matricula = (id, curso, extra = {}) => ({
  id, status: 1, estado_academico: 1, estado_academico_texto: 'Activo',
  curso: { nombre: curso }, ciclo: { nombre: 'Ciclo A1' }, ...extra,
})

/** ModalBase real con Teleport desactivado para poder inspeccionar el contenido. */
async function montar() {
  const wrapper = mount(TrasladoMatriculaBuscador, {
    props: { modelValue: false },
    global: { stubs: { teleport: true } },
  })
  await wrapper.setProps({ modelValue: true })
  return wrapper
}

async function escribir(wrapper, texto) {
  await wrapper.find('input').setValue(texto)
  vi.advanceTimersByTime(400)
  await flushPromises()
}

const boton = (wrapper, texto) => wrapper.findAll('button').find((b) => b.text().includes(texto))

async function elegirAna(wrapper) {
  estudianteService.buscar.mockResolvedValue({ data: [ana] })
  await escribir(wrapper, '102030')
  await boton(wrapper, 'Ana Daniela').trigger('click')
  await flushPromises()
}

beforeEach(() => { vi.useFakeTimers(); vi.clearAllMocks() })
afterEach(() => vi.useRealTimers())

describe('TrasladoMatriculaBuscador', () => {
  it('no consulta hasta que se escriben al menos 2 caracteres', async () => {
    const wrapper = await montar()

    expect(wrapper.text()).toContain('Escribe al menos 2 letras')
    await escribir(wrapper, 'A')

    expect(estudianteService.buscar).not.toHaveBeenCalled()
  })

  it('busca al estudiante por nombre o documento con el servicio de estudiantes', async () => {
    estudianteService.buscar.mockResolvedValue({ data: [ana] })
    const wrapper = await montar()

    await escribir(wrapper, '102030')

    expect(estudianteService.buscar).toHaveBeenCalledWith({ search: '102030', per_page: 8 })
    expect(wrapper.text()).toContain('Ana Daniela Pérez Alfonso')
    expect(wrapper.text()).toContain('102030')
  })

  describe('foco', () => {
    async function montarEnDocumento() {
      const wrapper = mount(TrasladoMatriculaBuscador, {
        props: { modelValue: false },
        attachTo: document.body,
        global: { stubs: { teleport: true } },
      })
      await wrapper.setProps({ modelValue: true })
      await flushPromises()
      return wrapper
    }

    it('al abrir el modal el foco queda en el campo del estudiante', async () => {
      const wrapper = await montarEnDocumento()

      expect(document.activeElement).toBe(wrapper.find('input').element)
      wrapper.unmount()
    })

    it('"Cambiar" devuelve el foco al campo del estudiante', async () => {
      matriculaService.getAll.mockResolvedValue({ data: [] })
      const wrapper = await montarEnDocumento()
      estudianteService.buscar.mockResolvedValue({ data: [ana] })
      await escribir(wrapper, '102030')
      await boton(wrapper, 'Ana Daniela').trigger('click')
      await flushPromises()

      await boton(wrapper, 'Cambiar').trigger('click')
      await flushPromises()

      expect(document.activeElement).toBe(wrapper.find('input').element)
      wrapper.unmount()
    })
  })

  describe('selección con teclado y mouse', () => {
    const beto = { id: 8, name: 'Beto Gómez', documento: '405060' }
    const opciones = (wrapper) => wrapper.findAll('[role="option"]')

    async function buscarDos() {
      estudianteService.buscar.mockResolvedValue({ data: [ana, beto] })
      matriculaService.getAll.mockResolvedValue({ data: [] })
      const wrapper = await montar()
      await escribir(wrapper, 'a')
      await escribir(wrapper, 'ab')
      return wrapper
    }

    it('deja resaltado el primer resultado y Enter lo elige', async () => {
      const wrapper = await buscarDos()
      expect(opciones(wrapper)[0].attributes('aria-selected')).toBe('true')

      await wrapper.find('input').trigger('keydown', { key: 'Enter' })
      await flushPromises()

      expect(matriculaService.getAll).toHaveBeenCalledWith({ estudiante_id: 7, per_page: 50 })
    })

    it('las flechas mueven el resaltado y Enter elige el resaltado', async () => {
      const wrapper = await buscarDos()
      const input = wrapper.find('input')

      await input.trigger('keydown', { key: 'ArrowDown' })
      expect(opciones(wrapper)[1].attributes('aria-selected')).toBe('true')

      await input.trigger('keydown', { key: 'ArrowDown' })
      expect(opciones(wrapper)[0].attributes('aria-selected')).toBe('true')

      await input.trigger('keydown', { key: 'ArrowUp' })
      await input.trigger('keydown', { key: 'Enter' })
      await flushPromises()

      expect(matriculaService.getAll).toHaveBeenCalledWith({ estudiante_id: 8, per_page: 50 })
    })

    it('al pasar el mouse sobre una fila queda resaltada', async () => {
      const wrapper = await buscarDos()

      await opciones(wrapper)[1].find('button').trigger('mousemove')

      expect(opciones(wrapper)[1].attributes('aria-selected')).toBe('true')
    })
  })

  it('avisa cuando ningún estudiante coincide', async () => {
    estudianteService.buscar.mockResolvedValue({ data: [] })
    const wrapper = await montar()

    await escribir(wrapper, 'Zzz')

    expect(wrapper.text()).toContain('Ningún estudiante coincide.')
  })

  it('al elegir al estudiante lista solo sus matrículas que se pueden trasladar', async () => {
    matriculaService.getAll.mockResolvedValue({ data: [
      matricula(1, 'Electricidad'),
      matricula(2, 'Soldadura', { estado_academico: 2, estado_academico_texto: 'Aplazado' }),
      matricula(3, 'Mecánica', { status: 2 }),
      matricula(4, 'Plomería', { estado_academico: 3, estado_academico_texto: 'Desertado' }),
    ] })
    const wrapper = await montar()

    await elegirAna(wrapper)

    expect(matriculaService.getAll).toHaveBeenCalledWith({ estudiante_id: 7, per_page: 50 })
    expect(wrapper.text()).toContain('Electricidad')
    expect(wrapper.text()).toContain('Soldadura')
    expect(wrapper.text()).not.toContain('Mecánica')
    expect(wrapper.text()).not.toContain('Plomería')
  })

  it('avisa cuando el estudiante no tiene matrículas trasladables', async () => {
    matriculaService.getAll.mockResolvedValue({ data: [] })
    const wrapper = await montar()

    await elegirAna(wrapper)

    expect(wrapper.text()).toContain('no tiene matrículas vigentes que se puedan trasladar')
  })

  it('muestra el error de la API al cargar las matrículas', async () => {
    matriculaService.getAll.mockRejectedValue({ response: { data: { message: 'No tiene permiso para ver matrículas.' } } })
    const wrapper = await montar()

    await elegirAna(wrapper)

    expect(wrapper.text()).toContain('No tiene permiso para ver matrículas.')
  })

  it('al elegir una matrícula avisa cuál es', async () => {
    const electricidad = matricula(1, 'Electricidad')
    matriculaService.getAll.mockResolvedValue({ data: [electricidad] })
    const wrapper = await montar()
    await elegirAna(wrapper)

    await boton(wrapper, 'Trasladar').trigger('click')

    expect(wrapper.emitted('seleccionada')[0][0]).toEqual(electricidad)
  })

  it('"Cambiar" vuelve a la búsqueda del estudiante', async () => {
    matriculaService.getAll.mockResolvedValue({ data: [matricula(1, 'Electricidad')] })
    const wrapper = await montar()
    await elegirAna(wrapper)

    await boton(wrapper, 'Cambiar').trigger('click')

    expect(wrapper.find('input').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('Electricidad')
  })

  it('al reabrirlo parte de una búsqueda vacía', async () => {
    matriculaService.getAll.mockResolvedValue({ data: [matricula(1, 'Electricidad')] })
    const wrapper = await montar()
    await elegirAna(wrapper)

    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ modelValue: true })

    expect(wrapper.find('input').element.value).toBe('')
    expect(wrapper.text()).not.toContain('Ana Daniela')
  })
})

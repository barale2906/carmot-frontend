import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import TrasladosView from '@/views/traslados/TrasladosView.vue'
import TrasladoMatriculaBuscador from '@/components/traslados/TrasladoMatriculaBuscador.vue'

vi.mock('vue-router', () => ({ useRoute: () => ({ meta: {} }) }))
vi.mock('@/services/trasladoService.js', () => ({
  default: { listar: vi.fn().mockResolvedValue({ data: [], meta: { current_page: 1, last_page: 1, total: 0 } }) },
}))
vi.mock('@/services/sedeService.js', () => ({ default: { getActivas: vi.fn().mockResolvedValue({ data: [] }) } }))
vi.mock('@/services/matriculaService.js', () => ({ default: { getFilters: vi.fn().mockResolvedValue({ data: {} }), getAll: vi.fn() } }))
vi.mock('@/services/estudianteService.js', () => ({ default: { buscar: vi.fn() } }))
vi.mock('@/services/authService.js', () => ({
  authService: { getUserPermissions: vi.fn().mockResolvedValue(['tra_trasladoCrear']) },
}))

const matricula = { id: 1, status: 1, estado_academico: 1, curso: { nombre: 'Electricidad' }, ciclo: { nombre: 'A1' } }

describe('TrasladosView · foco del botón "Nuevo traslado"', () => {
  let wrapper
  let boton

  beforeEach(async () => {
    wrapper = mount(TrasladosView, { attachTo: document.body, global: { stubs: { teleport: true } } })
    await flushPromises()
    boton = wrapper.findAll('button').find((b) => b.text().includes('Nuevo traslado'))
    await boton.trigger('click')
    await flushPromises()
  })

  afterEach(() => wrapper.unmount())

  it('al abrir el buscador el foco pasa al campo del estudiante', () => {
    expect(document.activeElement).toBe(wrapper.find('input[type="search"]').element)
  })

  it('al cancelar el buscador el foco vuelve al botón', async () => {
    await wrapper.findAll('button').find((b) => b.text() === 'Cancelar').trigger('click')
    await flushPromises()

    expect(document.activeElement).toBe(boton.element)
  })

  it('al cerrar con el botón ✕ el foco vuelve al botón', async () => {
    await wrapper.find('button[aria-label="Cerrar"]').trigger('click')
    await flushPromises()

    expect(document.activeElement).toBe(boton.element)
  })

  it('si se elige una matrícula el foco no se roba al modal del traslado', async () => {
    wrapper.findComponent(TrasladoMatriculaBuscador).vm.$emit('seleccionada', matricula)
    await flushPromises()

    expect(document.activeElement).not.toBe(boton.element)
  })
})

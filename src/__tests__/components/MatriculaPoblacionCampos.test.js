import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import MatriculaPoblacionCampos from '@/components/academico/MatriculaPoblacionCampos.vue'

const FormSelectStub = {
  name: 'FormSelect',
  props: ['modelValue', 'options', 'label', 'error'],
  emits: ['update:modelValue'],
  template: '<div />',
}

const modelo = (extra = {}) => ({
  situacion_ocupacional: '', nivel_sisben: '',
  desplazado: false, poblacion_frontera: false, cabeza_familia: false, reinsertado: false, ...extra,
})

const montar = (modelValue = modelo(), props = {}) => mount(MatriculaPoblacionCampos, {
  props: {
    modelValue,
    situacionesOcupacionales: [{ value: 'EM', label: 'Empleado' }],
    nivelesSisben: [{ value: '1', label: 'Sisbén V2 - Nivel 1' }],
    ...props,
  },
  global: { stubs: { FormSelect: FormSelectStub } },
})

describe('MatriculaPoblacionCampos', () => {
  it('ofrece los catálogos que entrega el backend', () => {
    const wrapper = montar()
    const [ocupacion, sisben] = wrapper.findAllComponents({ name: 'FormSelect' })
    expect(ocupacion.props('options')).toEqual([{ value: 'EM', label: 'Empleado' }])
    expect(sisben.props('options')).toEqual([{ value: '1', label: 'Sisbén V2 - Nivel 1' }])
  })

  it('muestra marcadas las casillas de población que ya tiene la matrícula', () => {
    const wrapper = montar(modelo({ desplazado: true, reinsertado: true }))
    const marcadas = wrapper.findAll('input[type="checkbox"]').map(c => c.element.checked)
    expect(marcadas).toEqual([true, false, false, true])
  })

  it('al marcar una casilla emite el objeto completo con ese campo cambiado', async () => {
    const wrapper = montar(modelo({ nivel_sisben: '3' }))
    await wrapper.findAll('input[type="checkbox"]')[2].setValue(true)

    expect(wrapper.emitted('update:modelValue')[0][0]).toEqual(modelo({ nivel_sisben: '3', cabeza_familia: true }))
  })

  it('al elegir la situación ocupacional emite el valor sin tocar el resto', () => {
    const wrapper = montar()
    wrapper.findAllComponents({ name: 'FormSelect' })[0].vm.$emit('update:modelValue', 'DE')

    expect(wrapper.emitted('update:modelValue')[0][0]).toEqual(modelo({ situacion_ocupacional: 'DE' }))
  })

  it('muestra el error del backend de cada campo', () => {
    const wrapper = montar(modelo(), { errors: { nivel_sisben: ['El nivel del Sisbén no es válido.'] } })
    expect(wrapper.findAllComponents({ name: 'FormSelect' })[1].props('error')).toBe('El nivel del Sisbén no es válido.')
  })
})

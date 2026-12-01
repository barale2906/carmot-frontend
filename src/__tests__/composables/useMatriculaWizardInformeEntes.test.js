/**
 * Campos de la matrícula que alimentan el informe de matriculados (situación ocupacional,
 * Sisbén y marcas de población): catálogos, precarga del estudiante y payload de creación.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ref } from 'vue'

vi.mock('@/services/matriculaService.js', () => ({
  default: {
    getFilters: vi.fn(),
    precargaEstudiante: vi.fn(),
    getAll: vi.fn().mockResolvedValue({ data: [] }),
    validar: vi.fn().mockResolvedValue({}),
    create: vi.fn().mockResolvedValue({ data: { id: 9 } }),
  },
}))
vi.mock('@/services/cicloService.js', () => ({ default: {} }))
vi.mock('@/services/estudianteService.js', () => ({ default: { update: vi.fn() } }))
vi.mock('@/services/precioProductoService.js', () => ({ default: {} }))
vi.mock('@/services/poblacionService.js', () => ({ default: { getAll: vi.fn().mockResolvedValue({ data: [], meta: { last_page: 1 } }) } }))
vi.mock('@/services/epsService.js', () => ({ default: { getActivas: vi.fn().mockResolvedValue({ data: [] }) } }))
vi.mock('@/services/authService.js', () => ({ authService: { getUser: vi.fn().mockResolvedValue({ id: 1 }) } }))

import matriculaService from '@/services/matriculaService.js'
import { useMatriculaWizard } from '@/composables/useMatriculaWizard.js'

const crearWizard = () => useMatriculaWizard({ cursos: ref([]), sedes: ref([]), comerciales: ref([]) })

const FILTERS = {
  data: {
    situaciones_ocupacionales: { EM: 'Empleado', DE: 'Desempleado' },
    niveles_sisben: { 1: 'Sisbén V2 - Nivel 1', 13: 'Sisbén V3 - Rango de 90% a 100%' },
  },
}

beforeEach(() => {
  vi.clearAllMocks()
  matriculaService.getFilters.mockResolvedValue(FILTERS)
  matriculaService.getAll.mockResolvedValue({ data: [] })
  matriculaService.validar.mockResolvedValue({})
  matriculaService.create.mockResolvedValue({ data: { id: 9 } })
})

describe('useMatriculaWizard · datos del informe a entes de control', () => {
  it('toma los catálogos de matriculas/filters sin dejarlos fijos en el código', async () => {
    const wizard = crearWizard()
    await wizard.loadCatalogs()

    expect(wizard.catalogOpts.value.situacionesOcupacionales).toEqual([
      { value: 'EM', label: 'Empleado' }, { value: 'DE', label: 'Desempleado' },
    ])
    expect(wizard.catalogOpts.value.nivelesSisben.map(o => o.value)).toEqual(['1', '13'])
  })

  it('un estudiante sin los datos nuevos arranca con todo en blanco', () => {
    const { datosPersonales } = crearWizard()
    expect(datosPersonales).toMatchObject({
      situacion_ocupacional: '', nivel_sisben: '',
      desplazado: false, poblacion_frontera: false, cabeza_familia: false, reinsertado: false,
    })
  })

  it('la precarga del estudiante trae los datos nuevos al formulario', async () => {
    matriculaService.precargaEstudiante.mockResolvedValue({
      data: { situacion_ocupacional: 'DE', nivel_sisben: 4, desplazado: true, poblacion_frontera: false, cabeza_familia: true, reinsertado: false },
    })
    const wizard = crearWizard()

    await wizard.seleccionarCandidato({ id: 5, primer_nombre: 'Ana' })

    expect(wizard.datosPersonales).toMatchObject({
      situacion_ocupacional: 'DE', nivel_sisben: '4',
      desplazado: true, poblacion_frontera: false, cabeza_familia: true, reinsertado: false,
    })
  })

  it('una precarga de matrícula anterior al cambio (sin los campos) los deja en blanco', async () => {
    matriculaService.precargaEstudiante.mockResolvedValue({ data: { genero: 'F' } })
    const wizard = crearWizard()

    await wizard.seleccionarCandidato({ id: 5 })

    expect(wizard.datosPersonales.situacion_ocupacional).toBe('')
    expect(wizard.datosPersonales.nivel_sisben).toBe('')
    expect(wizard.datosPersonales.desplazado).toBe(false)
  })

  it('al guardar envía la situación, el Sisbén como número y las cuatro marcas', async () => {
    matriculaService.precargaEstudiante.mockResolvedValue({ data: {} })
    const wizard = crearWizard()
    await wizard.seleccionarCandidato({ id: 5 })
    Object.assign(wizard.datosPersonales, {
      situacion_ocupacional: 'EM', nivel_sisben: '13', desplazado: true, reinsertado: true,
    })

    await wizard.submit()

    const payload = matriculaService.create.mock.calls[0][0]
    expect(payload).toMatchObject({
      situacion_ocupacional: 'EM', nivel_sisben: 13,
      desplazado: true, poblacion_frontera: false, cabeza_familia: false, reinsertado: true,
    })
  })

  it('sin datos nuevos no envía situación ni Sisbén pero sí las marcas en falso', async () => {
    matriculaService.precargaEstudiante.mockResolvedValue({ data: {} })
    const wizard = crearWizard()
    await wizard.seleccionarCandidato({ id: 5 })

    await wizard.submit()

    const payload = matriculaService.create.mock.calls[0][0]
    expect(payload).not.toHaveProperty('situacion_ocupacional')
    expect(payload).not.toHaveProperty('nivel_sisben')
    expect(payload.desplazado).toBe(false)
  })

  it('un 422 en estos campos lleva al paso de datos personales', async () => {
    matriculaService.precargaEstudiante.mockResolvedValue({ data: {} })
    matriculaService.validar.mockRejectedValue({
      response: { status: 422, data: { message: 'x', errors: { nivel_sisben: ['El nivel del Sisbén no es válido.'] } } },
    })
    const wizard = crearWizard()
    await wizard.seleccionarCandidato({ id: 5 })

    await wizard.submit()

    expect(wizard.currentStep.value).toBe(4)
    expect(wizard.fieldErrors.value.nivel_sisben[0]).toMatch(/Sisbén/)
  })
})

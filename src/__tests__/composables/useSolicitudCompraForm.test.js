import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useSolicitudCompraForm } from '@/composables/useSolicitudCompraForm.js'
import { ORIGENES } from '@/utils/solicitudesCompra.js'

const permisos = vi.hoisted(() => ({ lista: [] }))

vi.mock('@/services/invSolicitudCompraService.js', () => ({
  default: { getFilters: vi.fn(), getById: vi.fn(), create: vi.fn(), update: vi.fn() },
}))
vi.mock('@/services/invProductoAlternoService.js', () => ({ default: { getActivos: vi.fn() } }))
vi.mock('@/services/sedeService.js', () => ({ default: { getActivas: vi.fn() } }))
vi.mock('@/services/cursoService.js', () => ({ default: { getAll: vi.fn() } }))
vi.mock('@/composables/usePermisos.js', () => ({
  usePermisos: () => ({ can: (p) => permisos.lista.includes(p), loadPermisos: vi.fn() }),
}))

import invSolicitudCompraService from '@/services/invSolicitudCompraService.js'
import invProductoAlternoService from '@/services/invProductoAlternoService.js'
import sedeService from '@/services/sedeService.js'
import cursoService from '@/services/cursoService.js'

beforeEach(() => {
  vi.clearAllMocks()
  permisos.lista = ['inv_solicitudesCrear', 'inv_productos', 'inv_productosAlternos']
  sedeService.getActivas.mockResolvedValue({ data: [{ id: 1, nombre: 'Duitama' }] })
  cursoService.getAll.mockResolvedValue({ data: [{ id: 4, nombre: 'Mecánica' }] })
  invSolicitudCompraService.getFilters.mockResolvedValue({ data: { grupos: ['repuesto', 'insumo'], estados: [] } })
  invProductoAlternoService.getActivos.mockResolvedValue({ data: [{ id: 7, nombre: 'Punta', grupo: 'herramienta' }] })
})

describe('useSolicitudCompraForm · crear', () => {
  it('carga sedes, programas, clasificaciones del backend y alternos activos', async () => {
    const form = useSolicitudCompraForm()
    await form.cargar()

    expect(form.sedesOpciones.value).toEqual([{ value: '1', label: 'Duitama' }])
    expect(form.cursosOpciones.value.map(o => o.label)).toEqual(['Sin programa', 'Mecánica'])
    expect(form.grupos.value).toEqual(['repuesto', 'insumo'])
    expect(form.alternos.value).toHaveLength(1)
    expect(form.cabecera.fecha_solicitud).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('con acceso al catálogo la primera fila arranca en inventario', async () => {
    const form = useSolicitudCompraForm()
    await form.cargar()
    expect(form.items.value[0].origen).toBe(ORIGENES.INVENTARIO)
  })

  it('sin permiso sobre el catálogo (profesor/auxiliar) degrada a «elemento nuevo» y no pide alternos', async () => {
    permisos.lista = ['inv_solicitudesCrear']
    const form = useSolicitudCompraForm()
    await form.cargar()

    expect(form.items.value[0].origen).toBe(ORIGENES.NUEVO)
    expect(form.puedeCatalogo.value).toBe(false)
    expect(invProductoAlternoService.getActivos).not.toHaveBeenCalled()
  })

  it('no llama al backend si falta la sede o un elemento está incompleto', async () => {
    const form = useSolicitudCompraForm()
    await form.cargar()

    const guardada = await form.guardar()

    expect(guardada).toBeNull()
    expect(invSolicitudCompraService.create).not.toHaveBeenCalled()
    expect(form.erroresCabecera.value.sede_id).toBeTruthy()
    expect(form.erroresItems.value[0].producto).toBeTruthy()
  })

  it('guarda un borrador con un producto nuevo y devuelve la solicitud creada', async () => {
    invSolicitudCompraService.create.mockResolvedValue({ data: { id: 31, status: 'borrador' } })
    const form = useSolicitudCompraForm()
    await form.cargar()
    form.cabecera.sede_id = '1'
    Object.assign(form.items.value[0], {
      origen: ORIGENES.NUEVO, cantidad: 2, justificacion: 'Para práctica',
      nuevo: { nombre: 'Punta lógica', grupo: 'herramienta', descripcion: '', precio_estimado: '', fuentes_compra: [] },
    })

    const guardada = await form.guardar()

    expect(guardada).toEqual({ id: 31, status: 'borrador' })
    expect(invSolicitudCompraService.create).toHaveBeenCalledWith(expect.objectContaining({
      sede_id: 1,
      items: [{ producto_alterno: { nombre: 'Punta lógica', grupo: 'herramienta' }, cantidad: 2, justificacion: 'Para práctica' }],
    }))
  })

  it('un 422 del backend marca la fila y el campo correspondiente', async () => {
    invSolicitudCompraService.create.mockRejectedValue({
      response: { status: 422, data: { message: 'Datos inválidos', errors: { 'items.0.producto_id': ['El producto de inventario no existe, está inactivo o es un grupo.'], sede_id: ['La sede es obligatoria.'] } } },
    })
    const form = useSolicitudCompraForm()
    await form.cargar()
    form.cabecera.sede_id = '1'
    Object.assign(form.items.value[0], { origen: ORIGENES.INVENTARIO, producto: { id: 99, nombre: 'X' } })

    expect(await form.guardar()).toBeNull()
    expect(form.erroresItems.value[0].producto).toMatch(/inactivo/)
    expect(form.erroresCabecera.value.sede_id).toBe('La sede es obligatoria.')
    expect(form.guardando.value).toBe(false)
  })

  it('quitar un elemento limpia los errores para no marcar la fila equivocada', async () => {
    const form = useSolicitudCompraForm()
    await form.cargar()
    form.agregarItem()
    await form.guardar()
    expect(Object.keys(form.erroresItems.value).length).toBeGreaterThan(0)

    form.quitarItem(0)

    expect(form.items.value).toHaveLength(1)
    expect(form.erroresItems.value).toEqual({})
  })
})

describe('useSolicitudCompraForm · editar un borrador', () => {
  const borrador = {
    id: 12, status: 'borrador', sede: { id: 1 }, curso: null, fecha_solicitud: '2026-11-30', observaciones: 'Urgente',
    items: [
      { id: 1, origen: 'inventario', producto: { id: 12, nombre: 'Cable' }, producto_alterno: null, cantidad: 10, aplicacion: 'maqueta' },
      { id: 2, origen: 'alterno', producto: null, producto_alterno: { id: 7, nombre: 'Punta' }, cantidad: 1, justificacion: 'Medir' },
    ],
  }

  it('carga la cabecera y los elementos del borrador', async () => {
    invSolicitudCompraService.getById.mockResolvedValue({ data: borrador })
    const form = useSolicitudCompraForm({ id: 12 })
    await form.cargar()

    expect(form.esEdicion.value).toBe(true)
    expect(form.cabecera).toMatchObject({ sede_id: '1', curso_id: '', observaciones: 'Urgente' })
    expect(form.items.value.map(i => i.origen)).toEqual([ORIGENES.INVENTARIO, ORIGENES.ALTERNO])
  })

  it('al guardar reenvía la lista completa y el alterno ya registrado por su id (sin duplicarlo)', async () => {
    invSolicitudCompraService.getById.mockResolvedValue({ data: borrador })
    invSolicitudCompraService.update.mockResolvedValue({ data: borrador })
    const form = useSolicitudCompraForm({ id: 12 })
    await form.cargar()

    await form.guardar()

    expect(invSolicitudCompraService.update).toHaveBeenCalledWith(12, {
      sede_id: 1, fecha_solicitud: '2026-11-30', observaciones: 'Urgente',
      items: [
        { producto_id: 12, cantidad: 10, aplicacion: 'maqueta' },
        { producto_alterno_id: 7, cantidad: 1, justificacion: 'Medir' },
      ],
    })
    expect(invSolicitudCompraService.create).not.toHaveBeenCalled()
  })

  it('si no se puede cargar muestra el error del backend', async () => {
    invSolicitudCompraService.getById.mockRejectedValue({ response: { status: 403, data: { message: 'No tiene acceso a esta solicitud.' } } })
    const form = useSolicitudCompraForm({ id: 12 })
    await form.cargar()

    expect(form.errorCarga.value).toBe('No tiene acceso a esta solicitud.')
    expect(form.cargando.value).toBe(false)
  })
})

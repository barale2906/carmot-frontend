import { describe, it, expect, beforeEach, vi } from 'vitest'

vi.mock('@/services/api.js', () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))

import api from '@/services/api.js'
import docFirmanteService  from '@/services/docFirmanteService.js'
import docFirmaService     from '@/services/docFirmaService.js'
import docPlantillaService from '@/services/docPlantillaService.js'
import institutoService    from '@/services/institutoService.js'
import matriculaService    from '@/services/matriculaService.js'

const ok = (data) => Promise.resolve({ data })

beforeEach(() => vi.clearAllMocks())

describe('docFirmanteService', () => {
  const BASE = '/academico/documentacion/firmantes'

  it('lista con filtros y consulta uno', async () => {
    api.get.mockReturnValue(ok({ data: [] }))

    await docFirmanteService.getAll({ status: 2, search: 'laura' })
    expect(api.get).toHaveBeenCalledWith(BASE, { params: { status: 2, search: 'laura' } })

    await docFirmanteService.getById(4)
    expect(api.get).toHaveBeenCalledWith(`${BASE}/4`)
  })

  it('crea y actualiza enviando el cuerpo tal cual (firma y huella incluidas)', async () => {
    api.post.mockReturnValue(ok({ data: { id: 4 } }))
    api.put.mockReturnValue(ok({ data: { id: 4 } }))
    const payload = { nombre: 'Laura', firma: { ancho: 600, alto: 200, trazos: [] }, huella: null }

    await docFirmanteService.create(payload)
    expect(api.post).toHaveBeenCalledWith(BASE, payload)

    await docFirmanteService.update(4, { firma: null })
    expect(api.put).toHaveBeenCalledWith(`${BASE}/4`, { firma: null })
  })

  it('flujo de aprobación: aprobar, inactivar y reemplazar', async () => {
    api.post.mockReturnValue(ok({ data: {} }))

    await docFirmanteService.aprobar(4)
    await docFirmanteService.inactivar(4)
    await docFirmanteService.reemplazar(4)

    expect(api.post.mock.calls.map(([url]) => url)).toEqual([`${BASE}/4/aprobar`, `${BASE}/4/inactivar`, `${BASE}/4/reemplazar`])
  })

  it('elimina, lista la papelera, restaura y pide las opciones', async () => {
    api.get.mockReturnValue(ok({ data: [] }))
    api.post.mockReturnValue(ok({ data: {} }))
    api.delete.mockReturnValue(ok({ message: 'ok' }))

    await docFirmanteService.delete(4)
    await docFirmanteService.getTrashed({ per_page: 50 })
    await docFirmanteService.restore(4)
    await docFirmanteService.getFilters()

    expect(api.delete).toHaveBeenCalledWith(`${BASE}/4`)
    expect(api.get).toHaveBeenCalledWith(`${BASE}/trashed`, { params: { per_page: 50 } })
    expect(api.post).toHaveBeenCalledWith(`${BASE}/4/restore`)
    expect(api.get).toHaveBeenCalledWith(`${BASE}/filters`)
  })
})

describe('docFirmaService', () => {
  const BASE = '/academico/documentacion/firmas'

  it('consulta el estado de los espacios de firma', async () => {
    api.get.mockReturnValue(ok({ data: { firmas: [] } }))

    const res = await docFirmaService.getEstado({ tipo_documento_id: 1, entidad_id: 345 }, { _silent: true })

    expect(api.get).toHaveBeenCalledWith(`${BASE}/estado`, { params: { tipo_documento_id: 1, entidad_id: 345 }, _silent: true })
    expect(res.data.firmas).toEqual([])
  })

  it('captura y revoca sin mostrar el aviso global de error (el modal lo explica)', async () => {
    api.post.mockReturnValue(ok({ data: { id: 41 } }))
    api.delete.mockReturnValue(ok({ message: 'ok' }))
    const payload = { tipo_documento_id: 1, entidad_id: 345, clave: 'firma_1', firma: { ancho: 600, alto: 200, trazos: [] } }

    await docFirmaService.capturar(payload)
    await docFirmaService.revocar(41)

    expect(api.post).toHaveBeenCalledWith(BASE, payload, { _silent: true })
    expect(api.delete).toHaveBeenCalledWith(`${BASE}/41`, { _silent: true })
  })
})

describe('docPlantillaService — espacios de firma', () => {
  it('consulta y reemplaza la lista completa de espacios', async () => {
    api.get.mockReturnValue(ok({ data: [] }))
    api.put.mockReturnValue(ok({ data: [] }))
    const firmas = [{ clave: 'firma_1', etiqueta: 'Contratante', rol: 'contratante', con_huella: true }]

    await docPlantillaService.getFirmas(7)
    await docPlantillaService.syncFirmas(7, firmas)

    expect(api.get).toHaveBeenCalledWith('/academico/documentacion/plantillas/7/firmas')
    expect(api.put).toHaveBeenCalledWith('/academico/documentacion/plantillas/7/firmas', { firmas })
  })
})

describe('institutoService', () => {
  const BASE = '/configuracion/institutos'

  it('consulta el vigente y las opciones de filtros', async () => {
    api.get.mockReturnValue(ok({ data: null }))

    await institutoService.getVigente()
    await institutoService.getFilterOptions()

    expect(api.get).toHaveBeenCalledWith(`${BASE}/vigente`)
    expect(api.get).toHaveBeenCalledWith(`${BASE}/filters/options`)
  })

  it('crea, actualiza y elimina', async () => {
    api.post.mockReturnValue(ok({ data: {} }))
    api.put.mockReturnValue(ok({ data: {} }))
    api.delete.mockReturnValue(ok({}))

    await institutoService.create({ razon_social: 'X', nombre_comercial: 'X', nit: '900123456' })
    await institutoService.update(2, { status: 1 })
    await institutoService.delete(2)

    expect(api.post).toHaveBeenCalledWith(BASE, expect.objectContaining({ nit: '900123456' }))
    expect(api.put).toHaveBeenCalledWith(`${BASE}/2`, { status: 1 })
    expect(api.delete).toHaveBeenCalledWith(`${BASE}/2`)
  })

  it('la papelera restaura con la ruta `restore/{id}` del backend', async () => {
    api.get.mockReturnValue(ok({ data: [] }))
    api.post.mockReturnValue(ok({ data: {} }))

    await institutoService.getTrashed({ per_page: 50 })
    await institutoService.restore(2)

    expect(api.get).toHaveBeenCalledWith(`${BASE}/trashed`, { params: { per_page: 50 } })
    expect(api.post).toHaveBeenCalledWith(`${BASE}/restore/2`)
  })
})

describe('matriculaService.getHistorialCambios', () => {
  it('pide el historial paginado y filtrable por campo', async () => {
    api.get.mockReturnValue(ok({ data: [], meta: { total: 0 } }))

    await matriculaService.getHistorialCambios(345, { campo: 'direccion', page: 2, per_page: 15 })

    expect(api.get).toHaveBeenCalledWith('/academico/matriculas/345/historial-cambios', {
      params: { campo: 'direccion', page: 2, per_page: 15 },
    })
  })
})

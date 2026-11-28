import { describe, it, expect, beforeEach, vi } from 'vitest'
import trasladoService from '@/services/trasladoService.js'

vi.mock('@/services/api.js', () => ({
  default: { get: vi.fn(), post: vi.fn() },
}))

import api from '@/services/api.js'

describe('trasladoService', () => {
  beforeEach(() => vi.clearAllMocks())

  it('lista con filtros y devuelve data + meta', async () => {
    api.get.mockResolvedValue({ data: { data: [{ id: 1 }], meta: { total: 1 } } })
    const res = await trasladoService.listar({ matricula_id: 4, nivelacion_pendiente: 1 })
    expect(api.get).toHaveBeenCalledWith('/traslados', { params: { matricula_id: 4, nivelacion_pendiente: 1 } })
    expect(res.meta.total).toBe(1)
  })

  it('pide las opciones del destino solo con matrícula, sede y curso', async () => {
    api.get.mockResolvedValue({ data: { data: { ciclos: [], precios: [] } } })
    await trasladoService.opciones({ matricula_id: 4, sede_id: 2, curso_id: 3, otro: 'x' })
    expect(api.get).toHaveBeenCalledWith('/traslados/opciones', { params: { matricula_id: 4, sede_id: 2, curso_id: 3 } })
  })

  it('simula y registra con el mismo cuerpo', async () => {
    api.post.mockResolvedValue({ data: { data: { tipo: 'sede' } } })
    const payload = { matricula_id: 4, sede_id: 2, curso_id: 3, ciclo_id: 9 }
    await trasladoService.simular(payload)
    await trasladoService.crear({ ...payload, motivo: 'Cambio de domicilio' })
    expect(api.post).toHaveBeenNthCalledWith(1, '/traslados/simular', payload)
    expect(api.post).toHaveBeenNthCalledWith(2, '/traslados', { ...payload, motivo: 'Cambio de domicilio' })
  })

  it('consulta un traslado y resuelve su nivelación', async () => {
    api.get.mockResolvedValue({ data: { data: { id: 7 } } })
    api.post.mockResolvedValue({ data: { message: 'ok' } })
    expect(await trasladoService.obtener(7)).toEqual({ data: { id: 7 } })
    await trasladoService.resolverNivelacion(7, { observaciones: 'Refuerzo los sábados' })
    expect(api.get).toHaveBeenCalledWith('/traslados/7')
    expect(api.post).toHaveBeenCalledWith('/traslados/7/nivelacion-resuelta', { observaciones: 'Refuerzo los sábados' })
  })
})

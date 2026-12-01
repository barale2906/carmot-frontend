import api from './api.js'

const BASE = '/inventarios/productos-alternos'

/**
 * Base de datos de compras ocasionales: productos que no pertenecen al catálogo de inventario
 * (sin stock ni precio de venta). Se alimenta sola cuando un solicitante registra un elemento nuevo.
 */
const invProductoAlternoService = {
  /** Params: search, status, grupo, sort_by, sort_direction, per_page, page */
  async getAll(params = {}) {
    const { data } = await api.get(BASE, { params })
    return data
  },

  /** Solo activos, sin paginar y por nombre. Params: search, grupo. Para selectores. */
  async getActivos(params = {}) {
    const { data } = await api.get(`${BASE}/activos`, { params })
    return data
  },

  async getTrashed(params = {}) {
    const { data } = await api.get(`${BASE}/trashed`, { params })
    return data
  },

  async getById(id) {
    const { data } = await api.get(`${BASE}/${id}`)
    return data
  },

  async create(payload) {
    const { data } = await api.post(BASE, payload)
    return data
  },

  /** `fuentes_compra` enviado reemplaza la lista completa. */
  async update(id, payload) {
    const { data } = await api.put(`${BASE}/${id}`, payload)
    return data
  },

  async delete(id) {
    const { data } = await api.delete(`${BASE}/${id}`)
    return data
  },

  async restore(id) {
    const { data } = await api.post(`${BASE}/${id}/restore`)
    return data
  },

  async forceDelete(id) {
    const { data } = await api.delete(`${BASE}/${id}/force-delete`)
    return data
  },
}

export default invProductoAlternoService

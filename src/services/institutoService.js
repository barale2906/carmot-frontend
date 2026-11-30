import api from './api.js'

const BASE = '/configuracion/institutos'

/**
 * Servicio de los datos del instituto que se imprimen en los documentos legales.
 * Solo uno está activo a la vez: al crear o activar uno, el anterior pasa a inactivo.
 * Permisos: co_institutos, co_institutosCrear, co_institutosEditar, co_institutosInactivar.
 */
const institutoService = {
  /** @param {Object} params - Filtros: search, status, page, per_page, sort_by, sort_direction */
  async getAll(params = {}) {
    const { data } = await api.get(BASE, { params })
    return data
  },

  /** Instituto activo (`data: null` si no hay ninguno). */
  async getVigente() {
    const { data } = await api.get(`${BASE}/vigente`)
    return data
  },

  async getById(id) {
    const { data } = await api.get(`${BASE}/${id}`)
    return data
  },

  async getFilterOptions() {
    const { data } = await api.get(`${BASE}/filters/options`)
    return data
  },

  /** @param {Object} payload - razon_social, nombre_comercial, nit (obligatorios) y el resto de datos */
  async create(payload) {
    const { data } = await api.post(BASE, payload)
    return data
  },

  async update(id, payload) {
    const { data } = await api.put(`${BASE}/${id}`, payload)
    return data
  },

  /** No deja eliminar el instituto activo. */
  async delete(id) {
    const { data } = await api.delete(`${BASE}/${id}`)
    return data
  },

  async getTrashed(params = {}) {
    const { data } = await api.get(`${BASE}/trashed`, { params })
    return data
  },

  async restore(id) {
    const { data } = await api.post(`${BASE}/restore/${id}`)
    return data
  },
}

export default institutoService

import api from './api.js'

const BASE = '/inventarios/solicitudes-compra'

/**
 * Solicitudes de compra (formato F-CO-06 «Solicitud de insumos»).
 * Ciclo: borrador → pendiente → resuelta (o cancelada). Cada elemento: pendiente → aprobado | rechazado.
 */
const invSolicitudCompraService = {
  /** Bandeja paginada. Params: status, sede_id, curso_id, solicitante_id, fecha_desde, fecha_hasta, per_page, page */
  async getAll(params = {}) {
    const { data } = await api.get(BASE, { params })
    return data
  },

  /** Opciones fijas: `{ data: { grupos, estados } }`. */
  async getFilters() {
    const { data } = await api.get(`${BASE}/filters`)
    return data
  },

  async getById(id) {
    const { data } = await api.get(`${BASE}/${id}`)
    return data
  },

  /** Crea la solicitud en estado borrador. */
  async create(payload) {
    const { data } = await api.post(BASE, payload)
    return data
  },

  /** Actualiza un borrador. Si se envía `items`, reemplaza por completo a los actuales. */
  async update(id, payload) {
    const { data } = await api.put(`${BASE}/${id}`, payload)
    return data
  },

  /** Radica la solicitud (borrador → pendiente). */
  async enviar(id) {
    const { data } = await api.post(`${BASE}/${id}/enviar`)
    return data
  },

  /** Cancela un borrador o una solicitud pendiente sin elementos decididos. */
  async cancelar(id) {
    const { data } = await api.post(`${BASE}/${id}/cancelar`)
    return data
  },

  /**
   * Aprueba o rechaza elementos. Los aprobados de inventario generan una orden de compra en
   * borrador por proveedor (respuesta: `data` + `ordenes_compra`).
   *
   * @param {number} id
   * @param {{ almacen_id?: number, decisiones: Array<{ item_id: number, aprobado: boolean,
   *   observacion?: string, cantidad_aprobada?: number, proveedor_id?: number,
   *   precio_costo_unitario?: number }> }} payload
   */
  async decidir(id, payload) {
    const { data } = await api.post(`${BASE}/${id}/decidir`, payload)
    return data
  },
}

export default invSolicitudCompraService

import api from './api.js'

const BASE = '/traslados'

/** Traslados de estudiantes: cambio de programación, de curso, de sede, o de sede y curso. */
const trasladoService = {
  /** GET /traslados — Listado paginado. Filtros: matricula_id, estudiante_id, tipo, sede_id, nivelacion_pendiente, fecha_inicio, fecha_fin. */
  async listar(params = {}) {
    const { data } = await api.get(BASE, { params })
    return data
  },

  /** GET /traslados/opciones — Ciclos (con su programación) y precios disponibles en el destino. */
  async opciones({ matricula_id, sede_id, curso_id }) {
    const { data } = await api.get(`${BASE}/opciones`, { params: { matricula_id, sede_id, curso_id } })
    return data
  },

  /** POST /traslados/simular — Calcula el traslado (tipo, cartera, nivelación) sin escribir nada. */
  async simular(payload) {
    const { data } = await api.post(`${BASE}/simular`, payload)
    return data
  },

  /** POST /traslados — Registra el traslado. */
  async crear(payload) {
    const { data } = await api.post(BASE, payload)
    return data
  },

  async obtener(id) {
    const { data } = await api.get(`${BASE}/${id}`)
    return data
  },

  /** POST /traslados/{id}/nivelacion-resuelta — Cierra la nivelación pendiente con lo acordado. */
  async resolverNivelacion(id, payload) {
    const { data } = await api.post(`${BASE}/${id}/nivelacion-resuelta`, payload)
    return data
  }
}

export default trasladoService

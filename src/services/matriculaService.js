import api from './api.js'

const BASE = '/academico/matriculas'

const matriculaService = {
  async getAll(params = {}) {
    const { data } = await api.get(BASE, { params })
    return data
  },

  async getById(id, params = {}) {
    const { data } = await api.get(`${BASE}/${id}`, { params })
    return data
  },

  async create(payload, config = {}) {
    const { data } = await api.post(BASE, payload, config)
    return data
  },

  async update(id, payload, config = {}) {
    const { data } = await api.put(`${BASE}/${id}`, payload, config)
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

  async getTrashed(params = {}) {
    const { data } = await api.get(`${BASE}/trashed`, { params })
    return data
  },

  /**
   * Historial de cambios de los datos de la matrícula (valor anterior, nuevo, quién y cuándo),
   * del más reciente al más antiguo. Los cambios de estado tienen su propio historial.
   * Permiso: aca_matriculas.
   *
   * @param {number} id
   * @param {{ campo?: string, page?: number, per_page?: number }} [params]
   */
  async getHistorialCambios(id, params = {}) {
    const { data } = await api.get(`${BASE}/${id}/historial-cambios`, { params })
    return data
  },

  async getFilters() {
    const { data } = await api.get(`${BASE}/filters`)
    return data
  },

  async getStatistics() {
    const { data } = await api.get(`${BASE}/statistics`)
    return data
  },

  async precargaEstudiante(estudianteId) {
    const { data } = await api.get(`${BASE}/precarga-estudiante/${estudianteId}`)
    return data
  },

  /**
   * Vista previa de los descuentos que se activan al matricular: total del curso, descuentos
   * que aplican con su detalle y descuentos de pronto pago aplicables después. No guarda nada.
   * @param {{ sede_id: number, curso_id: number, ciclo_id: number, programacion_id?: number|null,
   *           lp_precio_producto_id?: number|null, fecha_matricula?: string }} payload
   */
  async precalcularDescuentos(payload, config = {}) {
    const { data } = await api.post(`${BASE}/precalcular-descuentos`, payload, config)
    return data
  },

  /**
   * Valida la matrícula (y el bloque `estudiante` cuando es nuevo) sin guardar nada.
   * Responde 422 con los errores por campo; `estudiante.*` corresponde al estudiante nuevo.
   */
  async validar(payload, config = {}) {
    const { data } = await api.post(`${BASE}/validar`, payload, config)
    return data
  },

  /** Cambia el estado académico (aplazado, desertado, retirado, graduado…) con fecha y motivo. */
  async cambiarEstadoAcademico(id, payload) {
    const { data } = await api.post(`${BASE}/${id}/estado-academico`, payload)
    return data
  },

  /** Evaluación de cierre: ciclo terminado, notas por módulo, asistencia y saldo (requisitos para graduar). */
  async evaluacionCierre(id) {
    const { data } = await api.get(`${BASE}/${id}/evaluacion-cierre`)
    return data
  },

  async historialEstados(id) {
    const { data } = await api.get(`${BASE}/${id}/historial-estados`)
    return data
  }
}

export default matriculaService

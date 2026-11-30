import api from './api.js'

const BASE = '/academico/documentacion/firmantes'

/**
 * Servicio de firmantes aprobados del instituto (representante legal, profesores…).
 * Flujo de estados: En Proceso (1) → Aprobado (2) → Inactivo (0). Un firmante aprobado no se
 * modifica: se crea un reemplazo (`reemplazar`), se corrige y se aprueba; al aprobarlo el anterior
 * pasa a Inactivo. La API nunca devuelve la firma ni la huella, solo `tiene_firma`, `tiene_huella`
 * y el código corto de la huella.
 * Permisos: aca_docFirmantes, aca_docFirmanteCrear, aca_docFirmanteEditar,
 * aca_docFirmanteAprobar, aca_docFirmanteInactivar.
 */
const docFirmanteService = {
  /** @param {Object} params - Filtros: search, status, page, per_page */
  async getAll(params = {}) {
    const { data } = await api.get(BASE, { params })
    return data
  },

  async getById(id) {
    const { data } = await api.get(`${BASE}/${id}`)
    return data
  },

  /**
   * @param {{ nombre: string, tipo_identificacion: string, documento: string, cargo: string,
   *           user_id?: number|null, firma?: Object|null, huella?: Object|null }} payload
   *   `firma` son trazos (ver utils/firmas.js); `huella` es la plantilla del lector.
   */
  async create(payload) {
    const { data } = await api.post(BASE, payload)
    return data
  },

  /** Un campo ausente se conserva; `firma` o `huella` en `null` se quitan. Solo En Proceso. */
  async update(id, payload) {
    const { data } = await api.put(`${BASE}/${id}`, payload)
    return data
  },

  /** En Proceso → Aprobado. Si reemplazaba a otro, ese pasa a Inactivo. */
  async aprobar(id) {
    const { data } = await api.post(`${BASE}/${id}/aprobar`)
    return data
  },

  /** Aprobado → Inactivo. */
  async inactivar(id) {
    const { data } = await api.post(`${BASE}/${id}/inactivar`)
    return data
  },

  /** Copia un firmante aprobado como registro En Proceso para corregir su cargo o su firma. */
  async reemplazar(id) {
    const { data } = await api.post(`${BASE}/${id}/reemplazar`)
    return data
  },

  /** Solo se elimina un firmante En Proceso. */
  async delete(id) {
    const { data } = await api.delete(`${BASE}/${id}`)
    return data
  },

  async getTrashed(params = {}) {
    const { data } = await api.get(`${BASE}/trashed`, { params })
    return data
  },

  async restore(id) {
    const { data } = await api.post(`${BASE}/${id}/restore`)
    return data
  },

  /** Opciones: `status`, `roles`, `formatos_huella` y `dedos`. */
  async getFilters() {
    const { data } = await api.get(`${BASE}/filters`)
    return data
  },
}

export default docFirmanteService

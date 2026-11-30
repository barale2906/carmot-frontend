import api from './api.js'

const BASE = '/academico/documentacion/firmas'

/**
 * Servicio de firmas y huellas capturadas al matricular (tableta y lector de huellas).
 * El backend guarda códigos cifrados —trazos de la firma y plantilla de minucias de la huella—
 * y nunca los devuelve. Volver a capturar un espacio revoca la captura anterior.
 * Permisos: aca_documentos (estado), aca_firmaCapturar, aca_firmaRevocar.
 */
const docFirmaService = {
  /**
   * Estado de cada espacio de firma de la versión vigente del documento para una matrícula.
   *
   * @param {{ tipo_documento_id: number, entidad_id: number }} params
   * @returns {Promise<{ data: { plantilla_id: number, version: number, hash_actual: string,
   *   firmas: Array<{ clave: string, etiqueta: string, rol: string, con_huella: boolean,
   *     requerida: boolean, firmado: boolean, captura: Object|null }> } }>}
   */
  async getEstado(params, config = {}) {
    const { data } = await api.get(`${BASE}/estado`, { params, ...config })
    return data
  },

  /**
   * Captura la firma y/o la huella de un espacio. Debe venir al menos una.
   *
   * @param {{ tipo_documento_id: number, entidad_id: number, clave: string,
   *           firma?: { ancho: number, alto: number, trazos: Array }|null,
   *           huella?: { codigo: string, formato: string, dedo: string }|null,
   *           dispositivo_firma?: string, dispositivo_huella?: string }} payload
   */
  async capturar(payload) {
    const { data } = await api.post(BASE, payload, { _silent: true })
    return data
  },

  /** Revoca una captura: el espacio vuelve a quedar por firmar. */
  async revocar(id) {
    const { data } = await api.delete(`${BASE}/${id}`, { _silent: true })
    return data
  },
}

export default docFirmaService

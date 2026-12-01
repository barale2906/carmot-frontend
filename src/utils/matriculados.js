/**
 * Reglas puras del informe de matriculados para entes de control.
 */

/** Filtros del informe en blanco (todos opcionales). */
export const FILTROS_INFORME_VACIOS = Object.freeze({
  sede_id: '',
  curso_id: '',
  ciclo_id: '',
  estado_academico: '',
  fecha_matricula_inicio: '',
  fecha_matricula_fin: ''
})

/**
 * Parámetros que se envían al backend: sin los filtros vacíos y con los ids como número.
 *
 * @param {Object} filtros - Forma de `FILTROS_INFORME_VACIOS`
 */
export function construirParametrosInforme(filtros) {
  const numericos = ['sede_id', 'curso_id', 'ciclo_id', 'estado_academico']
  const params = {}
  Object.entries(filtros ?? {}).forEach(([campo, valor]) => {
    if (valor === '' || valor === null || valor === undefined) return
    params[campo] = numericos.includes(campo) ? Number(valor) : valor
  })
  return params
}

/**
 * Errores de los filtros antes de pedir el informe: el rango de fechas se envía completo
 * (inicio y fin juntos) y la fecha final no puede ser anterior a la inicial.
 *
 * @param {Object} filtros
 * @returns {Object<string, string>} Mensaje por campo; vacío si todo está bien
 */
export function validarFiltrosInforme({ fecha_matricula_inicio: inicio, fecha_matricula_fin: fin } = {}) {
  const errores = {}
  if (inicio && !fin) errores.fecha_matricula_fin = 'Indica la fecha final del rango.'
  if (fin && !inicio) errores.fecha_matricula_inicio = 'Indica la fecha inicial del rango.'
  if (inicio && fin && fin < inicio) errores.fecha_matricula_fin = 'La fecha final no puede ser anterior a la inicial.'
  return errores
}

/** Primer mensaje de cada campo de `errors` (formato Laravel: `{ campo: [mensajes] }`). */
export function primerosMensajes(errors) {
  return Object.fromEntries(
    Object.entries(errors ?? {}).map(([campo, mensajes]) => [campo, [].concat(mensajes)[0]])
  )
}

/**
 * Reglas de menoría de edad de la matrícula: un estudiante es menor si tiene menos de 18 años
 * cumplidos **el día de la matrícula**. Sin fecha de nacimiento se trata como mayor. Un menor no
 * firma los contratos: los firma su acudiente.
 */

export const MAYORIA_DE_EDAD = 18

/** Campos del acudiente que se envían en `POST/PUT /matriculas`. */
export const CAMPOS_ACUDIENTE = Object.freeze([
  'acudiente_tipo_identificacion',
  'acudiente_documento',
  'acudiente_departamento_expedicion',
  'acudiente_ciudad_expedicion',
  'acudiente_parentesco',
  'acudiente_direccion',
])

/** Datos obligatorios cuando el estudiante es menor (el nombre y el teléfono son los del contacto de emergencia). */
export const CAMPOS_OBLIGATORIOS_MENOR = Object.freeze([
  { campo: 'nombre_contacto',               label: 'el nombre del acudiente' },
  { campo: 'telefono_contacto',             label: 'el teléfono del acudiente' },
  { campo: 'acudiente_tipo_identificacion', label: 'el tipo de documento del acudiente' },
  { campo: 'acudiente_documento',           label: 'el documento del acudiente' },
  { campo: 'acudiente_parentesco',          label: 'el parentesco del acudiente' },
])

/** Parte numérica `YYYY-MM-DD` de una fecha ISO; `null` si no tiene ese formato. */
function partesFecha(fecha) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(fecha ?? '')
  return m ? { anio: +m[1], mes: +m[2], dia: +m[3] } : null
}

/**
 * Años cumplidos a una fecha. Se compara por año, mes y día para no depender de zonas horarias.
 *
 * @param {string} fechaNacimiento - `YYYY-MM-DD`
 * @param {string} fechaReferencia - `YYYY-MM-DD` (la fecha de la matrícula)
 * @returns {number|null} `null` si falta alguna fecha o la de nacimiento es posterior
 */
export function calcularEdad(fechaNacimiento, fechaReferencia) {
  const nace = partesFecha(fechaNacimiento)
  const ref  = partesFecha(fechaReferencia)
  if (!nace || !ref) return null

  let edad = ref.anio - nace.anio
  if (ref.mes < nace.mes || (ref.mes === nace.mes && ref.dia < nace.dia)) edad -= 1
  return edad >= 0 ? edad : null
}

/** Menor de 18 años el día de la matrícula. Sin fecha de nacimiento se trata como mayor. */
export function esMenorDeEdad(fechaNacimiento, fechaMatricula) {
  const edad = calcularEdad(fechaNacimiento, fechaMatricula)
  return edad !== null && edad < MAYORIA_DE_EDAD
}

/**
 * Datos del acudiente que faltan para matricular a un menor, en el orden del formulario.
 *
 * @param {Object} valores - Objeto con las claves de `CAMPOS_OBLIGATORIOS_MENOR`
 * @returns {string[]} Descripciones de lo que falta (vacío si está completo)
 */
export function faltantesAcudiente(valores = {}) {
  return CAMPOS_OBLIGATORIOS_MENOR
    .filter(({ campo }) => !String(valores[campo] ?? '').trim())
    .map(({ label }) => label)
}

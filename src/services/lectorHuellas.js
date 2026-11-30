/**
 * Puente con el lector de huellas del equipo.
 *
 * El navegador no puede leer un lector de huellas por sí solo: cada fabricante entrega un SDK
 * (o un servicio local por equipo) que devuelve la plantilla de minucias. Este módulo define el
 * contrato mínimo que debe cumplir ese SDK y nada más; el SDK concreto se conecta con
 * `registrarLectorHuellas` cuando se defina el hardware (SecuGen, HID/DigitalPersona, ZKTeco…).
 *
 * Mientras no haya un lector registrado, la captura de huellas no está disponible: nunca se
 * simula, porque lo que se guarda es un dato biométrico con valor legal.
 *
 * Adaptador esperado:
 * ```js
 * registrarLectorHuellas({
 *   nombre:  'SecuGen Hamster Pro 20',          // se envía como `dispositivo_huella`
 *   formato: 'ISO_19794_2',                     // o 'ANSI_378'
 *   capturar: async ({ dedo }) => ({ codigo }), // plantilla de minucias en base64
 * })
 * ```
 */

let adaptador = null

/**
 * Conecta el SDK del lector. Pasar `null` lo desconecta.
 *
 * @param {{ nombre: string, formato: string, capturar: (opciones: { dedo: string }) => Promise<{ codigo: string, formato?: string }> }|null} lector
 */
export function registrarLectorHuellas(lector) {
  if (lector !== null && (!lector?.nombre || !lector?.formato || typeof lector.capturar !== 'function')) {
    throw new Error('El lector de huellas debe indicar nombre, formato y capturar().')
  }
  adaptador = lector
}

export const lectorHuellasDisponible = () => adaptador !== null

/** Nombre del lector conectado, o cadena vacía. */
export const nombreLectorHuellas = () => adaptador?.nombre ?? ''

/**
 * Captura la huella de un dedo con el lector conectado.
 *
 * @param {{ dedo: string }} opciones
 * @returns {Promise<{ codigo: string, formato: string, dedo: string, dispositivo: string }>}
 * @throws {Error} Si no hay lector conectado o el lector no entrega la plantilla
 */
export async function capturarHuella({ dedo }) {
  if (!adaptador) throw new Error('No hay un lector de huellas conectado en este equipo.')

  const lectura = await adaptador.capturar({ dedo })
  if (!lectura?.codigo) throw new Error('El lector no entregó la huella. Intenta de nuevo.')

  return {
    codigo:      lectura.codigo,
    formato:     lectura.formato ?? adaptador.formato,
    dedo,
    dispositivo: adaptador.nombre,
  }
}

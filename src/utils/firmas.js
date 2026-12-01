/**
 * Reglas puras de firmas electrónicas: roles de los espacios de firma, trazos de la tableta,
 * catálogos de dedos y formatos de huella, y el payload que espera el backend.
 *
 * La firma no se guarda como imagen sino como trazos (puntos `x`, `y`, presión `p` y tiempo `t`);
 * la huella como plantilla de minucias del lector. Ver `guia_frontend.md` del backend, sección 11.
 */

/** Código del tipo de documento que contiene la autorización de tratamiento de datos biométricos. */
export const CODIGO_AUTORIZACION_DATOS = 'AUTORIZACION_TRATAMIENTO_DATOS'

export const ROL_FIRMA = Object.freeze({
  ESTUDIANTE:  'estudiante',
  ACUDIENTE:   'acudiente',
  CONTRATANTE: 'contratante',
  FUNCIONARIO: 'funcionario',
})

export const ROLES_FIRMA = Object.freeze([
  { value: ROL_FIRMA.ESTUDIANTE,  label: 'Estudiante',  ayuda: 'Firma el estudiante.' },
  { value: ROL_FIRMA.ACUDIENTE,   label: 'Acudiente',   ayuda: 'Firma el acudiente (solo si el estudiante es menor).' },
  { value: ROL_FIRMA.CONTRATANTE, label: 'Contratante', ayuda: 'Firma el estudiante si es mayor de edad; su acudiente si es menor.' },
  { value: ROL_FIRMA.FUNCIONARIO, label: 'Funcionario', ayuda: 'Firma un firmante aprobado del instituto.' },
])

export const FIRMANTE_STATUS = Object.freeze({
  INACTIVO:   0,
  EN_PROCESO: 1,
  APROBADO:   2,
})

export const FORMATOS_HUELLA = Object.freeze([
  { value: 'ISO_19794_2', label: 'ISO/IEC 19794-2' },
  { value: 'ANSI_378',    label: 'ANSI INCITS 378' },
])

export const DEDOS = Object.freeze([
  { value: 'pulgar_derecho',    label: 'Pulgar derecho' },
  { value: 'indice_derecho',    label: 'Índice derecho' },
  { value: 'medio_derecho',     label: 'Medio derecho' },
  { value: 'anular_derecho',    label: 'Anular derecho' },
  { value: 'menique_derecho',   label: 'Meñique derecho' },
  { value: 'pulgar_izquierdo',  label: 'Pulgar izquierdo' },
  { value: 'indice_izquierdo',  label: 'Índice izquierdo' },
  { value: 'medio_izquierdo',   label: 'Medio izquierdo' },
  { value: 'anular_izquierdo',  label: 'Anular izquierdo' },
  { value: 'menique_izquierdo', label: 'Meñique izquierdo' },
])

/** Dedo con que se huella por defecto (el más usado). */
export const DEDO_POR_DEFECTO = 'indice_derecho'

/** Dimensiones del área de firma que se envían al backend. */
export const AREA_FIRMA = Object.freeze({ ancho: 600, alto: 200 })

const buscarLabel = (lista, value) => lista.find((o) => o.value === value)?.label ?? ''

export const rolFirmaLabel   = (rol)   => buscarLabel(ROLES_FIRMA, rol) || '—'
export const dedoLabel       = (dedo)  => buscarLabel(DEDOS, dedo) || '—'
export const formatoHuellaLabel = (formato) => buscarLabel(FORMATOS_HUELLA, formato) || '—'

const FIRMANTE_STATUS_CLASS = {
  [FIRMANTE_STATUS.INACTIVO]:   'bg-slate-100 text-slate-600',
  [FIRMANTE_STATUS.EN_PROCESO]: 'bg-blue-50 text-blue-700',
  [FIRMANTE_STATUS.APROBADO]:   'bg-green-50 text-green-700',
}

export function firmanteStatusClass(status) {
  return FIRMANTE_STATUS_CLASS[status] ?? FIRMANTE_STATUS_CLASS[FIRMANTE_STATUS.INACTIVO]
}

/** Solo un firmante En Proceso se modifica o se elimina; uno aprobado se reemplaza. */
export const firmanteEditable = (firmante) => firmante?.status === FIRMANTE_STATUS.EN_PROCESO

// ─── Espacios de firma de una plantilla ──────────────────────────────────────

const PATRON_CLAVE_FIRMA = /^[a-z][a-z0-9_]*$/

/**
 * Clave libre para un espacio nuevo: `firma_N` con el menor N que no esté usado.
 *
 * @param {Array<{ clave: string }>} espacios
 */
export function siguienteClaveFirma(espacios = []) {
  const usadas = new Set(espacios.map((e) => e.clave))
  let n = 1
  while (usadas.has(`firma_${n}`)) n += 1
  return `firma_${n}`
}

/**
 * Valida la lista de espacios antes de enviarla; devuelve el primer problema o cadena vacía.
 * El backend aplica las mismas reglas (clave única, rol válido, firmante obligatorio al ser funcionario).
 *
 * @param {Array<{ clave: string, etiqueta: string, rol: string, firmante_id?: number|null }>} espacios
 */
export function validarEspaciosFirma(espacios = []) {
  const claves = new Set()
  for (const [i, espacio] of espacios.entries()) {
    const nombre = `Espacio ${i + 1}`
    if (!PATRON_CLAVE_FIRMA.test(espacio.clave ?? '')) return `${nombre}: la clave usa minúsculas, números y _, y empieza con una letra.`
    if (claves.has(espacio.clave)) return `La clave «${espacio.clave}» está repetida.`
    claves.add(espacio.clave)
    if (!(espacio.etiqueta ?? '').trim()) return `${nombre}: escribe quién firma (etiqueta).`
    if (!ROLES_FIRMA.some((r) => r.value === espacio.rol)) return `${nombre}: elige el rol.`
    if (espacio.rol === ROL_FIRMA.FUNCIONARIO && !espacio.firmante_id) return `${nombre}: elige el firmante aprobado.`
  }
  return ''
}

/**
 * Payload de `PUT /plantillas/{id}/firmas`. El firmante solo viaja en los espacios de funcionario.
 *
 * @param {Array<{ clave: string, etiqueta: string, rol: string, con_huella?: boolean, firmante_id?: number|null }>} espacios
 */
export function construirPayloadFirmas(espacios = []) {
  return espacios.map((e) => ({
    clave:      e.clave,
    etiqueta:   e.etiqueta.trim(),
    rol:        e.rol,
    con_huella: !!e.con_huella,
    ...(e.rol === ROL_FIRMA.FUNCIONARIO ? { firmante_id: Number(e.firmante_id) } : {}),
  }))
}

// ─── Trazos de la tableta ────────────────────────────────────────────────────

/** Cantidad de puntos de una firma de trazos. */
export const contarPuntos = (trazos = []) => trazos.reduce((total, trazo) => total + trazo.length, 0)

/**
 * Payload `firma` del backend a partir de los trazos capturados. `null` si no hay ningún punto.
 * Las coordenadas van en el área `ancho` × `alto` y se redondean para no inflar el JSON.
 *
 * @param {Array<Array<{ x: number, y: number, p: number, t: number }>>} trazos
 * @param {{ ancho: number, alto: number }} [area]
 */
export function construirPayloadFirma(trazos = [], area = AREA_FIRMA) {
  const utiles = trazos.filter((trazo) => trazo.length)
  if (!utiles.length) return null
  const redondear = (valor) => Math.round(valor * 100) / 100
  return {
    ancho: area.ancho,
    alto:  area.alto,
    trazos: utiles.map((trazo) => trazo.map(({ x, y, p, t }) => ({
      x: redondear(x),
      y: redondear(y),
      p: redondear(p),
      t: Math.round(t),
    }))),
  }
}

/**
 * Punto de un trazo a partir de un evento de puntero sobre el canvas.
 * `rect` es el tamaño visible del canvas; se escala al área lógica de la firma.
 *
 * @param {{ clientX: number, clientY: number, pressure?: number, pointerType?: string }} evento
 * @param {{ left: number, top: number, width: number, height: number }} rect
 * @param {{ ancho: number, alto: number }} area
 * @param {number} t - Milisegundos desde el primer punto de la firma
 */
export function puntoDesdeEvento(evento, rect, area, t) {
  const x = ((evento.clientX - rect.left) / rect.width) * area.ancho
  const y = ((evento.clientY - rect.top) / rect.height) * area.alto
  // Mouse y dedo no informan presión: se usa un valor medio fijo.
  const p = evento.pointerType === 'pen' && evento.pressure > 0 ? evento.pressure : 0.5
  return {
    x: Math.min(Math.max(x, 0), area.ancho),
    y: Math.min(Math.max(y, 0), area.alto),
    p,
    t,
  }
}

// ─── Estado de las firmas de una matrícula ───────────────────────────────────

/**
 * Resumen del estado de los espacios de firma para mostrar pendientes.
 *
 * @param {Array<{ requerida: boolean, firmado: boolean, captura: { contenido_vigente?: boolean }|null }>} firmas
 */
export function resumenEstadoFirmas(firmas = []) {
  const requeridas = firmas.filter((f) => f.requerida)
  return {
    total:      requeridas.length,
    firmadas:   requeridas.filter((f) => f.firmado).length,
    pendientes: requeridas.filter((f) => !f.firmado).length,
    modificadas: firmas.filter((f) => f.captura && f.captura.contenido_vigente === false).length,
  }
}

/** Texto del estado de un espacio de firma. */
export function estadoFirmaTexto(espacio) {
  if (!espacio.requerida && !espacio.firmado) return 'No aplica'
  if (!espacio.firmado) return 'Pendiente'
  if (espacio.captura?.contenido_vigente === false) return 'Documento modificado'
  return 'Firmado'
}

const ESTADO_FIRMA_CLASS = {
  'No aplica':            'bg-slate-100 text-slate-500',
  'Pendiente':            'bg-amber-50 text-amber-700',
  'Documento modificado': 'bg-red-50 text-red-700',
  'Firmado':              'bg-green-50 text-green-700',
}

export const estadoFirmaClass = (espacio) => ESTADO_FIRMA_CLASS[estadoFirmaTexto(espacio)]

/**
 * Orden de captura: la autorización de datos va primero (es el consentimiento de la huella).
 * Los documentos sin ese código conservan su orden.
 *
 * @param {Array<{ codigo: string }>} documentos
 * @param {string} codigoAutorizacion
 */
export function ordenarParaCaptura(documentos = [], codigoAutorizacion = CODIGO_AUTORIZACION_DATOS) {
  return [...documentos].sort((a, b) => Number(b.codigo === codigoAutorizacion) - Number(a.codigo === codigoAutorizacion))
}

/**
 * Si se puede capturar huella en un documento. La huella es un dato biométrico: solo se acepta si el
 * contratante ya firmó la autorización de tratamiento de datos (la propia autorización puede llevar
 * huella, porque firmarla es el consentimiento). El backend es quien lo exige; esto solo avisa antes.
 *
 * @param {string} codigoDocumento - Código del documento donde se captura
 * @param {{ presente: boolean, firmada: boolean }} autorizacion - Estado de la autorización entre los documentos de la matrícula
 * @returns {{ permitida: boolean, motivo: string }}
 */
export function reglaHuella(codigoDocumento, autorizacion) {
  if (codigoDocumento === CODIGO_AUTORIZACION_DATOS) return { permitida: true, motivo: '' }
  if (!autorizacion?.presente) {
    return {
      permitida: false,
      motivo: 'No hay una versión vigente de la autorización de tratamiento de datos para esta matrícula. Si ya está activa, revisa que el tipo de documento use la «Fecha de impresión» como fecha de referencia (así aplica también a matrículas anteriores); si no, el área jurídica debe aprobarla y activarla.',
    }
  }
  if (!autorizacion.firmada) {
    return { permitida: false, motivo: 'Primero debe firmarse la autorización de tratamiento de datos.' }
  }
  return { permitida: true, motivo: '' }
}

/** Todos los espacios requeridos del estado de un documento están firmados (y hay al menos uno). */
export function documentoFirmado(firmas = []) {
  const requeridas = firmas.filter((f) => f.requerida)
  return requeridas.length > 0 && requeridas.every((f) => f.firmado)
}

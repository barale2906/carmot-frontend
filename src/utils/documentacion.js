/**
 * Reglas puras del módulo de Documentación: estados, marcadores `{{ clave }}`
 * y la conversión del HTML entre el formato del backend y el del editor.
 */

export const PLANTILLA_STATUS = Object.freeze({
  INACTIVA:   0,
  EN_PROCESO: 1,
  APROBADA:   2,
  ACTIVA:     3,
})

export const DOCUMENTO_ORIGEN = Object.freeze({
  GENERADO: 0,
  SUBIDO:   1,
})

export const PREFIJO_BLOQUE = 'bloque.'

/**
 * Marcadores de firma: `{{ firma.firma_1 }}`, `{{ huella.firma_1 }}`, `{{ firma.firma_1.nombre }}` y
 * `{{ foto.estudiante }}`. No son variables del tipo: el backend los valida contra los espacios de
 * firma de la versión al aprobarla.
 */
export const PREFIJOS_FIRMA = Object.freeze(['firma.', 'huella.', 'foto.'])

/** Datos de quien firma que se pueden imprimir con `{{ firma.<espacio>.<dato> }}`. */
export const DATOS_FIRMANTE = Object.freeze([
  { clave: 'nombre',              label: 'Nombre' },
  { clave: 'documento',           label: 'Número de documento' },
  { clave: 'tipo_identificacion', label: 'Tipo de documento' },
  { clave: 'cargo',               label: 'Cargo' },
])

export const MARCADOR_FOTO_ESTUDIANTE = 'foto.estudiante'

/** Clase de la entidad Matrícula en el backend (`entidad_type` de la bitácora). */
export const ENTIDAD_MATRICULA = 'App\\Models\\Academico\\Matricula'

/** Código del tipo de documento de la hoja de matrícula (se siembra con DocDocumentosBaseSeeder). */
export const CODIGO_HOJA_MATRICULA = 'HOJA_MATRICULA'

/** Descripción con que se sube el escaneado de la hoja de matrícula (DocDocumento::DESCRIPCION_HOJA_MATRICULA). */
export const DESCRIPCION_HOJA_MATRICULA = 'Hoja de matrícula'

// Mismo patrón que usa el backend (DocVariableResolverService::PATRON_VARIABLE).
const PATRON_MARCADOR = /\{\{\s*([A-Za-z0-9_.]+)\s*\}\}/g

const PLANTILLA_STATUS_TEXT = {
  [PLANTILLA_STATUS.INACTIVA]:   'Inactiva',
  [PLANTILLA_STATUS.EN_PROCESO]: 'En Proceso',
  [PLANTILLA_STATUS.APROBADA]:   'Aprobada',
  [PLANTILLA_STATUS.ACTIVA]:     'Activa',
}

const PLANTILLA_STATUS_CLASS = {
  [PLANTILLA_STATUS.INACTIVA]:   'bg-slate-100 text-slate-600',
  [PLANTILLA_STATUS.EN_PROCESO]: 'bg-blue-50 text-blue-700',
  [PLANTILLA_STATUS.APROBADA]:   'bg-amber-50 text-amber-700',
  [PLANTILLA_STATUS.ACTIVA]:     'bg-green-50 text-green-700',
}

const DOCUMENTO_ORIGEN_CLASS = {
  [DOCUMENTO_ORIGEN.GENERADO]: 'bg-blue-50 text-blue-700',
  [DOCUMENTO_ORIGEN.SUBIDO]:   'bg-purple-50 text-purple-700',
}

const CAMPOS_FECHA_LABEL = {
  fecha_matricula:   'Fecha de matrícula',
  fecha_inicio:      'Fecha de inicio',
  fecha_vencimiento: 'Fecha de vencimiento',
  created_at:        'Fecha de creación del registro',
}

export function plantillaStatusText(status) {
  return PLANTILLA_STATUS_TEXT[status] ?? '—'
}

export function plantillaStatusClass(status) {
  return PLANTILLA_STATUS_CLASS[status] ?? PLANTILLA_STATUS_CLASS[PLANTILLA_STATUS.INACTIVA]
}

export function documentoOrigenClass(origen) {
  return DOCUMENTO_ORIGEN_CLASS[origen] ?? 'bg-slate-100 text-slate-600'
}

/** Solo las versiones En Proceso admiten cambios de contenido o de bloques. */
export function esPlantillaEditable(plantilla) {
  return plantilla?.status === PLANTILLA_STATUS.EN_PROCESO
}

/** Etiqueta legible de un campo de fecha de referencia (`fecha_matricula` → "Fecha de matrícula"). */
export function etiquetaCampoFecha(campo) {
  if (!campo) return ''
  if (CAMPOS_FECHA_LABEL[campo]) return CAMPOS_FECHA_LABEL[campo]
  const texto = campo.replace(/_/g, ' ')
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

/** Nombre corto de la clase de la entidad (`App\\Models\\Academico\\Matricula` → `Matricula`). */
export function entidadClaseCorta(entidadType) {
  if (!entidadType) return ''
  return entidadType.split('\\').pop()
}

/** El marcador es de firma, huella o foto (no una variable del catálogo). */
export function esMarcadorFirma(clave) {
  return PREFIJOS_FIRMA.some((prefijo) => clave.startsWith(prefijo))
}

/**
 * Claves únicas usadas en el contenido, separadas en variables, bloques y marcadores de firma
 * (los bloques se devuelven sin el prefijo `bloque.`; las firmas con su clave completa).
 *
 * @param {string} html
 * @returns {{ variables: string[], bloques: string[], firmas: string[] }}
 */
export function extraerMarcadores(html = '') {
  const variables = new Set()
  const bloques = new Set()
  const firmas = new Set()
  for (const [, clave] of (html ?? '').matchAll(PATRON_MARCADOR)) {
    if (clave.startsWith(PREFIJO_BLOQUE)) bloques.add(clave.slice(PREFIJO_BLOQUE.length))
    else if (esMarcadorFirma(clave)) firmas.add(clave)
    else variables.add(clave)
  }
  return { variables: [...variables], bloques: [...bloques], firmas: [...firmas] }
}

/**
 * Etiqueta legible de un marcador de firma según los espacios de la versión, o `null` si el
 * marcador no se puede resolver (espacio inexistente o dato desconocido).
 *
 * @param {string} clave - `firma.firma_1`, `huella.firma_1`, `firma.firma_1.cargo` o `foto.estudiante`
 * @param {Array<{ clave: string, etiqueta: string }>} espacios
 */
export function etiquetaMarcadorFirma(clave, espacios = []) {
  if (clave === MARCADOR_FOTO_ESTUDIANTE) return 'Foto del estudiante'

  const [prefijo, espacioClave, dato, ...resto] = clave.split('.')
  const espacio = espacios.find((e) => e.clave === espacioClave)
  if (!espacio || resto.length || !['firma', 'huella'].includes(prefijo)) return null

  if (!dato) return `${prefijo === 'firma' ? 'Firma' : 'Huella'}: ${espacio.etiqueta}`
  const datoFirmante = prefijo === 'firma' ? DATOS_FIRMANTE.find((d) => d.clave === dato) : null
  return datoFirmante ? `${datoFirmante.label}: ${espacio.etiqueta}` : null
}

/** Marcadores de firma usados en el contenido que no corresponden a un espacio de la versión. */
export function firmasNoResueltas(html, espacios = []) {
  return extraerMarcadores(html).firmas.filter((clave) => etiquetaMarcadorFirma(clave, espacios) === null)
}

// `{{ si clave }}`, `{{ si no clave }}` y `{{ /si }}`.
const PATRON_CONDICIONAL = /\{\{\s*(?:(si)(?:\s+(no))?\s+([A-Za-z0-9_.]+)|(\/si))\s*\}\}/g

/**
 * Condicionales `{{ si … }}` del contenido: variables que evalúan y si abren y cierran en orden.
 * El backend rechaza (422) los marcadores mal escritos, los sin cerrar y las variables no habilitadas.
 *
 * @param {string} html
 * @returns {{ variables: string[], balanceado: boolean }}
 */
export function analizarCondicionales(html = '') {
  const variables = new Set()
  let abiertos = 0
  let balanceado = true
  for (const [, si, , clave, cierre] of (html ?? '').matchAll(PATRON_CONDICIONAL)) {
    if (si) {
      variables.add(clave)
      abiertos += 1
    } else if (cierre && --abiertos < 0) {
      balanceado = false
    }
  }
  return { variables: [...variables], balanceado: balanceado && abiertos === 0 }
}

/** Variables evaluadas por un condicional que no están habilitadas para el tipo. */
export function condicionalesNoHabilitados(html, clavesHabilitadas = []) {
  const habilitadas = new Set(clavesHabilitadas)
  return analizarCondicionales(html).variables.filter((clave) => !habilitadas.has(clave))
}

/**
 * HTML de un condicional listo para insertar en el editor: el marcador de apertura, un párrafo
 * vacío para escribir el texto condicionado y el de cierre.
 *
 * @param {string} clave - Variable que se evalúa
 * @param {boolean} [negado] - `true` conserva el texto cuando la variable NO tiene valor
 */
export function construirCondicional(clave, negado = false) {
  return `<p>{{ si ${negado ? 'no ' : ''}${clave} }}</p><p></p><p>{{ /si }}</p>`
}

/**
 * Variables del contenido que no están habilitadas para el tipo. El backend
 * responde 422 al guardar/aprobar si hay alguna; se valida antes para avisar.
 *
 * @param {string} html
 * @param {string[]} clavesHabilitadas
 */
export function variablesNoHabilitadas(html, clavesHabilitadas = []) {
  const habilitadas = new Set(clavesHabilitadas)
  return extraerMarcadores(html).variables.filter((clave) => !habilitadas.has(clave))
}

/**
 * Agrupa las variables habilitadas del catálogo para el selector del editor.
 *
 * @param {Array<{ clave: string, label: string, grupo: string, habilitada: boolean }>} catalogo
 */
export function agruparVariablesHabilitadas(catalogo = []) {
  const habilitadas = catalogo.filter((v) => v.habilitada)
  return {
    entidad: habilitadas.filter((v) => v.grupo !== 'global'),
    global:  habilitadas.filter((v) => v.grupo === 'global'),
  }
}

/**
 * Convierte el HTML guardado (marcadores en texto plano) al formato que
 * entiende el editor: `<span data-variable>` para variables en línea y
 * `<div data-bloque>` para las tablas de consulta.
 *
 * @param {string} html
 * @returns {string}
 */
export function prepararContenidoEditor(html = '') {
  if (!html) return ''
  return limpiarContenidoEditor(html)
    // Un bloque solo en su párrafo se convierte en el nodo de bloque, sin el <p> envolvente.
    .replace(/<p[^>]*>\s*\{\{\s*bloque\.([A-Za-z0-9_]+)\s*\}\}\s*<\/p>/g, (_, clave) => `<div data-bloque="${clave}"></div>`)
    .replace(PATRON_MARCADOR, (_, clave) => (
      clave.startsWith(PREFIJO_BLOQUE)
        ? `<div data-bloque="${clave.slice(PREFIJO_BLOQUE.length)}"></div>`
        : `<span data-variable="${clave}"></span>`
    ))
}

/**
 * Convierte el HTML del editor al formato que guarda el backend: quita las
 * envolturas de los nodos y deja los marcadores `{{ clave }}` como texto plano.
 * Un editor vacío (`<p></p>`) se normaliza a cadena vacía.
 *
 * @param {string} html
 * @returns {string}
 */
export function limpiarContenidoEditor(html = '') {
  if (!html) return ''
  const limpio = html
    .replace(/<div[^>]*data-bloque="([^"]+)"[^>]*>[\s\S]*?<\/div>/g, (_, clave) => `{{ ${PREFIJO_BLOQUE}${clave} }}`)
    .replace(/<span[^>]*data-variable="([^"]+)"[^>]*>[\s\S]*?<\/span>/g, (_, clave) => `{{ ${clave} }}`)
  return /^(<p>\s*<\/p>)*$/.test(limpio.trim()) ? '' : limpio
}

/** Mueve un elemento de un arreglo sin mutarlo (reordenar columnas de un bloque). */
export function moverElemento(lista, desde, hacia) {
  if (hacia < 0 || hacia >= lista.length || desde === hacia) return [...lista]
  const copia = [...lista]
  const [item] = copia.splice(desde, 1)
  copia.splice(hacia, 0, item)
  return copia
}

/**
 * Payload de `PUT /plantillas/{id}/bloques` a partir de la configuración editada.
 * Solo se envían los bloques configurados (los demás imprimen todas sus columnas)
 * y los títulos que realmente cambian respecto al label por defecto.
 *
 * @param {Array<{ clave: string, columnas: Array<{ clave: string, label: string }>, configurado: boolean,
 *                 columnas_activas: string[], titulos: Object, mostrar_resumen: boolean }>} bloques
 */
export function construirPayloadBloques(bloques = []) {
  return bloques
    .filter((b) => b.configurado)
    .map((b) => {
      const labels = Object.fromEntries((b.columnas ?? []).map((c) => [c.clave, c.label]))
      const titulos = Object.fromEntries(
        Object.entries(b.titulos ?? {})
          .map(([clave, titulo]) => [clave, (titulo ?? '').trim()])
          .filter(([clave, titulo]) => titulo && titulo !== labels[clave] && b.columnas_activas.includes(clave)),
      )
      return {
        bloque:          b.clave,
        columnas:        [...b.columnas_activas],
        titulos,
        mostrar_resumen: !!b.mostrar_resumen,
      }
    })
}

/**
 * Nombre del PDF impreso, igual al que arma el backend: `CODIGO-{id del registro}.pdf`
 * (el número del documento es el de la matrícula, no hay consecutivo propio).
 *
 * @param {string} codigo - Código del tipo de documento
 * @param {number|null} [entidadId]
 */
export function nombreArchivoDocumento(codigo, entidadId = null) {
  const base = codigo || 'documento'
  return entidadId ? `${base}-${entidadId}.pdf` : `${base}.pdf`
}

/**
 * Fecha y hora en hora de Colombia. `created_at` llega en UTC desde Laravel,
 * por eso no se corta el ISO (daría el día siguiente después de las 7 p. m.).
 *
 * @param {string|null} iso
 */
export function fechaHoraLocal(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('es-CO', {
    timeZone: 'America/Bogota',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  })
}

/**
 * Lista de documentos que deben quedar firmados en una matrícula, con su escaneado
 * si ya se cargó: primero la hoja de matrícula, luego los demás documentos generados
 * (por tipo) y al final los escaneados sueltos con descripción libre ("otros").
 *
 * @param {Array<{ tipo_documento_id: number, tipo_documento: string }>} documentos - Generados para la matrícula
 * @param {Array<Object>} subidos - Escaneados vigentes de la matrícula (bitácora, origen = SUBIDO)
 * @returns {Array<{ clave: string, nombre: string, tipo_documento_id: number|null,
 *   descripcion: string|null, otro: boolean, escaneado: Object|null }>}
 */
export function checklistEscaneados(documentos = [], subidos = []) {
  // La hoja de matrícula también es un documento generado, pero su escaneado va en la fila propia «hoja».
  const generados = documentos.filter(d => d.codigo !== CODIGO_HOJA_MATRICULA)
  const porTipo = (tipoId) => subidos.find(s => s.tipo_documento_id === tipoId) ?? null
  const sinTipo = subidos.filter(s => !s.tipo_documento_id)

  const filas = [
    {
      clave: 'hoja',
      nombre: DESCRIPCION_HOJA_MATRICULA,
      tipo_documento_id: null,
      descripcion: DESCRIPCION_HOJA_MATRICULA,
      otro: false,
      escaneado: sinTipo.find(s => s.descripcion === DESCRIPCION_HOJA_MATRICULA) ?? null,
    },
    ...generados.map(d => ({
      clave: `tipo-${d.tipo_documento_id}`,
      nombre: d.tipo_documento,
      tipo_documento_id: d.tipo_documento_id,
      descripcion: null,
      otro: false,
      escaneado: porTipo(d.tipo_documento_id),
    })),
  ]

  // Escaneados de tipos que hoy no se generaron (p. ej. sin versión vigente) y
  // soportes con descripción libre: se muestran para no ocultar lo ya cargado.
  const tiposListados = new Set(documentos.map(d => d.tipo_documento_id))
  const otros = subidos
    .filter(s => s.tipo_documento_id ? !tiposListados.has(s.tipo_documento_id) : s.descripcion !== DESCRIPCION_HOJA_MATRICULA)
    .map(s => ({
      clave: `otro-${s.id}`,
      nombre: s.nombre_documento ?? s.descripcion ?? 'Documento',
      tipo_documento_id: s.tipo_documento_id ?? null,
      descripcion: s.tipo_documento_id ? null : s.descripcion,
      otro: true,
      escaneado: s,
    }))

  return [...filas, ...otros]
}

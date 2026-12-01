/**
 * Reglas puras de las solicitudes de compra (formato F-CO-06): modelo del formulario,
 * payloads hacia el backend, validación previa y acciones disponibles según estado y permisos.
 */

export const ORIGENES = Object.freeze({
  INVENTARIO: 'inventario',
  ALTERNO:    'alterno',
  NUEVO:      'nuevo'
})

export const MAX_FUENTES_COMPRA = 10

export const ESTADOS_SOLICITUD = Object.freeze({
  borrador:  { label: 'Borrador',  variant: 'disponible' },
  pendiente: { label: 'Pendiente', variant: 'mantenimiento' },
  resuelta:  { label: 'Resuelta',  variant: 'activo' },
  cancelada: { label: 'Cancelada', variant: 'baja' }
})

export const ESTADOS_ITEM = Object.freeze({
  pendiente: { label: 'Pendiente', variant: 'mantenimiento' },
  aprobado:  { label: 'Aprobado',  variant: 'activo' },
  rechazado: { label: 'Rechazado', variant: 'baja' }
})

export const GRUPOS = Object.freeze({
  repuesto:    'Repuesto',
  herramienta: 'Herramienta',
  insumo:      'Insumo',
  consumible:  'Consumible'
})

export const etiquetaGrupo   = (grupo)  => GRUPOS[grupo] ?? grupo ?? '—'
export const estadoSolicitud = (status) => ESTADOS_SOLICITUD[status] ?? { label: status ?? '—', variant: 'inactivo' }
export const estadoItem      = (status) => ESTADOS_ITEM[status] ?? { label: status ?? '—', variant: 'inactivo' }

const texto = (valor) => (typeof valor === 'string' ? valor.trim() : valor)
const opcional = (valor) => texto(valor) || undefined

let contadorClaves = 0
/** Clave local estable para el `v-for` de las filas (los elementos nuevos aún no tienen id). */
const nuevaClave = () => ++contadorClaves

// ─── Formulario de la solicitud ───────────────────────────────────────────────

/** Lugar de compra en blanco. */
export const fuenteVacia = () => ({ lugar: '', url: '' })

/** Elemento en blanco del formulario. */
export function itemVacio(origen = ORIGENES.NUEVO) {
  return {
    clave: nuevaClave(),
    origen,
    producto: null,
    productoAlterno: null,
    nuevo: { nombre: '', grupo: '', descripcion: '', precio_estimado: '', fuentes_compra: [] },
    cantidad: 1,
    detalle: '',
    aplicacion: '',
    justificacion: '',
    enlace_referencia: ''
  }
}

/**
 * Elemento del formulario a partir de uno devuelto por el servidor (al editar un borrador).
 * Un alterno ya guardado se reenvía con su `producto_alterno_id`: reenviar sus datos como
 * `producto_alterno` lo duplicaría en la base alterna.
 */
export function itemDesdeServidor(item) {
  const base = itemVacio(item.origen === ORIGENES.INVENTARIO ? ORIGENES.INVENTARIO : ORIGENES.ALTERNO)
  return {
    ...base,
    producto: item.producto ?? null,
    productoAlterno: item.producto_alterno ?? null,
    cantidad: item.cantidad ?? 1,
    detalle: item.detalle ?? '',
    aplicacion: item.aplicacion ?? '',
    justificacion: item.justificacion ?? '',
    enlace_referencia: item.enlace_referencia ?? ''
  }
}

/** Lugares de compra sin filas vacías; `url` solo si se indicó. */
export function limpiarFuentes(fuentes) {
  return (fuentes ?? [])
    .map(({ lugar, url }) => ({ lugar: texto(lugar) ?? '', url: texto(url) }))
    .filter(({ lugar }) => lugar)
    .map(({ lugar, url }) => (url ? { lugar, url } : { lugar }))
}

/** Producto alterno nuevo (origen 3) tal como lo espera el backend. */
export function construirProductoAlterno({ nombre, grupo, descripcion, precio_estimado: precio, fuentes_compra: fuentes }) {
  const fuentesLimpias = limpiarFuentes(fuentes)
  return {
    nombre: texto(nombre),
    grupo,
    ...(opcional(descripcion) ? { descripcion: opcional(descripcion) } : {}),
    ...(precio !== '' && precio !== null && precio !== undefined ? { precio_estimado: Number(precio) } : {}),
    ...(fuentesLimpias.length ? { fuentes_compra: fuentesLimpias } : {})
  }
}

/** Elemento del formulario → `items[]` del backend, con exactamente un origen. */
export function construirPayloadItem(item) {
  const origen = {
    [ORIGENES.INVENTARIO]: () => ({ producto_id: item.producto?.id }),
    [ORIGENES.ALTERNO]:    () => ({ producto_alterno_id: item.productoAlterno?.id }),
    [ORIGENES.NUEVO]:      () => ({ producto_alterno: construirProductoAlterno(item.nuevo) })
  }[item.origen]()

  return {
    ...origen,
    cantidad: Number(item.cantidad),
    ...(opcional(item.detalle) ? { detalle: opcional(item.detalle) } : {}),
    ...(opcional(item.aplicacion) ? { aplicacion: opcional(item.aplicacion) } : {}),
    ...(opcional(item.justificacion) ? { justificacion: opcional(item.justificacion) } : {}),
    ...(opcional(item.enlace_referencia) ? { enlace_referencia: opcional(item.enlace_referencia) } : {})
  }
}

/**
 * Payload de `POST/PUT solicitudes-compra`. Al editar se envía la lista final de elementos
 * (reemplaza a los actuales).
 */
export function construirPayloadSolicitud({ sede_id: sede, curso_id: curso, fecha_solicitud: fecha, observaciones, items }) {
  return {
    sede_id: Number(sede),
    ...(curso ? { curso_id: Number(curso) } : {}),
    ...(fecha ? { fecha_solicitud: fecha } : {}),
    ...(opcional(observaciones) ? { observaciones: opcional(observaciones) } : {}),
    items: items.map(construirPayloadItem)
  }
}

/**
 * Validación previa de los elementos (las mismas reglas del backend), para marcar la fila antes de enviar.
 *
 * @returns {Object<number, Object<string, string>>} Mensaje por campo de cada fila con error (índice base 0)
 */
export function validarItems(items) {
  const errores = {}
  items.forEach((item, indice) => {
    const fila = {}
    if (item.origen === ORIGENES.INVENTARIO && !item.producto?.id) fila.producto = 'Elige un producto del inventario.'
    if (item.origen === ORIGENES.ALTERNO && !item.productoAlterno?.id) fila.producto = 'Elige un producto alterno.'
    if (item.origen === ORIGENES.NUEVO) {
      if (!texto(item.nuevo.nombre)) fila.nombre = 'Escribe el nombre del elemento.'
      if (!item.nuevo.grupo) fila.grupo = 'Elige la clasificación.'
    }
    if (!Number.isInteger(Number(item.cantidad)) || Number(item.cantidad) < 1) fila.cantidad = 'La cantidad debe ser al menos 1.'
    if (item.origen !== ORIGENES.INVENTARIO && !texto(item.justificacion)) {
      fila.justificacion = 'Justifica para qué se necesita un producto que no es del inventario.'
    }
    if (Object.keys(fila).length) errores[indice] = fila
  })
  return errores
}

const CLAVE_ERROR_ITEM = {
  producto_id: 'producto',
  producto_alterno_id: 'producto',
  producto_alterno: 'producto',
  'producto_alterno.nombre': 'nombre',
  'producto_alterno.grupo': 'grupo'
}

/**
 * Errores 422 del backend (`items.N.campo`) agrupados por fila y con los nombres de campo del formulario.
 *
 * @returns {{ porItem: Object<number, Object<string, string>>, generales: Object<string, string> }}
 */
export function agruparErroresBackend(errors) {
  const porItem = {}
  const generales = {}
  Object.entries(errors ?? {}).forEach(([clave, mensajes]) => {
    const mensaje = [].concat(mensajes)[0]
    const coincidencia = /^items\.(\d+)\.(.+)$/.exec(clave)
    if (!coincidencia) {
      generales[clave] = mensaje
      return
    }
    const [, indice, campo] = coincidencia
    const campoFormulario = CLAVE_ERROR_ITEM[campo] ?? campo.replace(/^producto_alterno\./, 'nuevo.')
    porItem[indice] = { ...porItem[indice], [campoFormulario]: mensaje }
  })
  return { porItem, generales }
}

// ─── Acciones según estado y permisos ─────────────────────────────────────────

/**
 * Qué botones ofrece la UI para una solicitud. El backend sigue siendo quien autoriza.
 *
 * @param {Object} solicitud - `status`, `solicitante.id` e `items` (con `status` cada uno)
 * @param {{ usuarioId: number|null, can: (permiso: string) => boolean }} contexto
 */
export function accionesDisponibles(solicitud, { usuarioId, can }) {
  if (!solicitud) return { editar: false, enviar: false, cancelar: false, decidir: false }

  const esAutor = usuarioId != null && solicitud.solicitante?.id === usuarioId && can('inv_solicitudesCrear')
  const items = solicitud.items ?? []
  const hayDecididos = items.some(item => item.status !== 'pendiente')

  return {
    editar:   esAutor && solicitud.status === 'borrador',
    enviar:   esAutor && solicitud.status === 'borrador',
    cancelar: esAutor && (solicitud.status === 'borrador' || (solicitud.status === 'pendiente' && !hayDecididos)),
    decidir:  can('inv_solicitudesAprobar') && solicitud.status === 'pendiente' && items.some(item => item.status === 'pendiente')
  }
}

// ─── Decisión del aprobador ───────────────────────────────────────────────────

/** Estado inicial de la decisión de un elemento: sin decidir y con la cantidad solicitada. */
export function decisionVacia(item) {
  return { aprobado: null, cantidad_aprobada: item.cantidad, proveedor_id: '', precio_costo_unitario: '', observacion: '' }
}

const esDeInventario = (item) => item.origen === ORIGENES.INVENTARIO

/** Hay que pedir el almacén destino cuando se aprueba algún elemento de inventario. */
export function requiereAlmacen(items, decisiones) {
  return items.some(item => esDeInventario(item) && decisiones[item.id]?.aprobado === true)
}

/**
 * Validación previa de las decisiones tomadas (los elementos sin decidir se omiten).
 *
 * @returns {{ errores: Object<number, Object<string, string>>, almacen: string|null, sinDecisiones: boolean }}
 */
export function validarDecisiones(items, decisiones, almacenId) {
  const errores = {}
  let sinDecisiones = true

  items.forEach(item => {
    const decision = decisiones[item.id]
    if (decision?.aprobado === null || decision?.aprobado === undefined) return
    sinDecisiones = false

    const fila = {}
    if (decision.aprobado === false && !texto(decision.observacion)) fila.observacion = 'Indica el motivo del rechazo.'
    if (decision.aprobado === true) {
      const cantidad = Number(decision.cantidad_aprobada)
      if (!Number.isInteger(cantidad) || cantidad < 1) fila.cantidad_aprobada = 'La cantidad debe ser al menos 1.'
      else if (cantidad > item.cantidad) fila.cantidad_aprobada = `No puede superar la cantidad solicitada (${item.cantidad}).`
      if (esDeInventario(item) && !decision.proveedor_id) fila.proveedor_id = 'El proveedor es obligatorio para un producto del inventario.'
      if (decision.precio_costo_unitario !== '' && Number(decision.precio_costo_unitario) < 0) fila.precio_costo_unitario = 'El precio no puede ser negativo.'
    }
    if (Object.keys(fila).length) errores[item.id] = fila
  })

  return {
    errores,
    almacen: requiereAlmacen(items, decisiones) && !almacenId ? 'Elige el almacén destino de las órdenes de compra.' : null,
    sinDecisiones
  }
}

/** Decisiones tomadas → `decisiones[]` del backend. */
export function construirDecisiones(items, decisiones) {
  return items
    .filter(item => typeof decisiones[item.id]?.aprobado === 'boolean')
    .map(item => {
      const { aprobado, cantidad_aprobada: cantidad, proveedor_id: proveedor, precio_costo_unitario: precio, observacion } = decisiones[item.id]
      if (!aprobado) return { item_id: item.id, aprobado: false, observacion: texto(observacion) }
      return {
        item_id: item.id,
        aprobado: true,
        cantidad_aprobada: Number(cantidad),
        ...(esDeInventario(item) ? { proveedor_id: Number(proveedor) } : {}),
        ...(esDeInventario(item) && precio !== '' ? { precio_costo_unitario: Number(precio) } : {}),
        ...(opcional(observacion) ? { observacion: opcional(observacion) } : {})
      }
    })
}

/** Nombre a mostrar de un elemento (producto del inventario o alterno). */
export function nombreItem(item) {
  return item?.producto?.nombre ?? item?.producto_alterno?.nombre ?? '—'
}

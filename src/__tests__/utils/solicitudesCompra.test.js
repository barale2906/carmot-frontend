import { describe, it, expect } from 'vitest'
import {
  ORIGENES, itemVacio, itemDesdeServidor, limpiarFuentes, construirPayloadItem, construirPayloadSolicitud,
  validarItems, agruparErroresBackend, accionesDisponibles, decisionVacia, requiereAlmacen,
  validarDecisiones, construirDecisiones, nombreItem, estadoSolicitud, etiquetaGrupo
} from '@/utils/solicitudesCompra.js'

const itemInventario = (extra = {}) => ({ ...itemVacio(ORIGENES.INVENTARIO), producto: { id: 12, nombre: 'Cable' }, cantidad: 10, ...extra })

describe('construirPayloadItem', () => {
  it('producto de inventario: solo producto_id, sin justificación obligatoria', () => {
    expect(construirPayloadItem(itemInventario({ aplicacion: ' maqueta ' }))).toEqual({
      producto_id: 12, cantidad: 10, aplicacion: 'maqueta'
    })
  })

  it('alterno registrado: envía producto_alterno_id y nunca los datos del producto', () => {
    const item = { ...itemVacio(ORIGENES.ALTERNO), productoAlterno: { id: 3, nombre: 'Punta' }, justificacion: 'Medir señales' }
    expect(construirPayloadItem(item)).toEqual({ producto_alterno_id: 3, cantidad: 1, justificacion: 'Medir señales' })
  })

  it('alterno nuevo: arma producto_alterno con precio y lugares de compra limpios', () => {
    const item = {
      ...itemVacio(ORIGENES.NUEVO), justificacion: 'Para práctica', enlace_referencia: 'https://x.co/a',
      nuevo: {
        nombre: ' Punta lógica ', grupo: 'herramienta', descripcion: '', precio_estimado: '650000',
        fuentes_compra: [{ lugar: 'Amazon', url: 'https://amazon.com/dp/1' }, { lugar: '  ', url: '' }, { lugar: 'Ferretería', url: '' }]
      }
    }
    expect(construirPayloadItem(item)).toEqual({
      producto_alterno: {
        nombre: 'Punta lógica', grupo: 'herramienta', precio_estimado: 650000,
        fuentes_compra: [{ lugar: 'Amazon', url: 'https://amazon.com/dp/1' }, { lugar: 'Ferretería' }]
      },
      cantidad: 1, justificacion: 'Para práctica', enlace_referencia: 'https://x.co/a'
    })
  })

  it('precio estimado 0 se conserva', () => {
    const item = { ...itemVacio(), nuevo: { nombre: 'A', grupo: 'insumo', descripcion: '', precio_estimado: 0, fuentes_compra: [] } }
    expect(construirPayloadItem(item).producto_alterno.precio_estimado).toBe(0)
  })
})

describe('construirPayloadSolicitud', () => {
  it('omite curso, fecha y observaciones vacíos', () => {
    const payload = construirPayloadSolicitud({ sede_id: '1', curso_id: '', fecha_solicitud: '', observaciones: ' ', items: [itemInventario()] })
    expect(payload).toEqual({ sede_id: 1, items: [{ producto_id: 12, cantidad: 10 }] })
  })

  it('incluye cabecera completa', () => {
    const payload = construirPayloadSolicitud({ sede_id: '1', curso_id: '4', fecha_solicitud: '2026-11-30', observaciones: 'Urgente', items: [] })
    expect(payload).toMatchObject({ sede_id: 1, curso_id: 4, fecha_solicitud: '2026-11-30', observaciones: 'Urgente' })
  })
})

describe('itemDesdeServidor', () => {
  it('un alterno guardado conserva su id para no duplicarlo al re-guardar', () => {
    const item = itemDesdeServidor({
      origen: 'alterno', producto: null, producto_alterno: { id: 7, nombre: 'Punta', grupo: 'herramienta' },
      cantidad: 2, detalle: null, aplicacion: 'motor', justificacion: 'Medir', enlace_referencia: null
    })
    expect(item.origen).toBe(ORIGENES.ALTERNO)
    expect(construirPayloadItem(item)).toEqual({ producto_alterno_id: 7, cantidad: 2, aplicacion: 'motor', justificacion: 'Medir' })
  })

  it('un ítem de inventario vuelve como origen inventario', () => {
    const item = itemDesdeServidor({ origen: 'inventario', producto: { id: 12, nombre: 'Cable' }, producto_alterno: null, cantidad: 4 })
    expect(construirPayloadItem(item)).toEqual({ producto_id: 12, cantidad: 4 })
  })
})

describe('limpiarFuentes', () => {
  it('descarta filas sin lugar', () => {
    expect(limpiarFuentes([{ lugar: '', url: 'https://a.co' }])).toEqual([])
    expect(limpiarFuentes(undefined)).toEqual([])
  })
})

describe('validarItems', () => {
  it('un elemento de inventario sin producto o cantidad inválida', () => {
    const errores = validarItems([{ ...itemVacio(ORIGENES.INVENTARIO), cantidad: 0 }])
    expect(errores[0]).toHaveProperty('producto')
    expect(errores[0]).toHaveProperty('cantidad')
    expect(errores[0]).not.toHaveProperty('justificacion')
  })

  it('un alterno exige justificación; un nuevo exige nombre y clasificación', () => {
    const errores = validarItems([itemVacio(ORIGENES.NUEVO)])
    expect(Object.keys(errores[0]).sort()).toEqual(['grupo', 'justificacion', 'nombre'])
  })

  it('una fila completa no genera errores', () => {
    expect(validarItems([itemInventario()])).toEqual({})
  })
})

describe('agruparErroresBackend', () => {
  it('separa los errores por fila y traduce los campos al formulario', () => {
    const { porItem, generales } = agruparErroresBackend({
      sede_id: ['La sede es obligatoria.'],
      'items.1.justificacion': ['Debe justificar'],
      'items.0.producto_id': ['No elegible'],
      'items.2.producto_alterno.grupo': ['Clasificación inválida']
    })
    expect(generales).toEqual({ sede_id: 'La sede es obligatoria.' })
    expect(porItem[1]).toEqual({ justificacion: 'Debe justificar' })
    expect(porItem[0]).toEqual({ producto: 'No elegible' })
    expect(porItem[2]).toEqual({ grupo: 'Clasificación inválida' })
  })
})

describe('accionesDisponibles', () => {
  const can = (...permisos) => (p) => permisos.includes(p)
  const solicitud = (status, items = [{ status: 'pendiente' }]) => ({ status, solicitante: { id: 5 }, items })

  it('el autor edita, envía y cancela su borrador', () => {
    expect(accionesDisponibles(solicitud('borrador'), { usuarioId: 5, can: can('inv_solicitudesCrear') }))
      .toEqual({ editar: true, enviar: true, cancelar: true, decidir: false })
  })

  it('otro usuario no puede modificar el borrador', () => {
    expect(accionesDisponibles(solicitud('borrador'), { usuarioId: 9, can: can('inv_solicitudesCrear') }))
      .toMatchObject({ editar: false, enviar: false, cancelar: false })
  })

  it('el autor cancela una pendiente solo si nada fue decidido', () => {
    const ctx = { usuarioId: 5, can: can('inv_solicitudesCrear') }
    expect(accionesDisponibles(solicitud('pendiente'), ctx).cancelar).toBe(true)
    expect(accionesDisponibles(solicitud('pendiente', [{ status: 'aprobado' }, { status: 'pendiente' }]), ctx).cancelar).toBe(false)
  })

  it('el aprobador decide una pendiente con elementos por decidir', () => {
    const ctx = { usuarioId: 1, can: can('inv_solicitudesAprobar') }
    expect(accionesDisponibles(solicitud('pendiente'), ctx).decidir).toBe(true)
    expect(accionesDisponibles(solicitud('resuelta', [{ status: 'aprobado' }]), ctx).decidir).toBe(false)
    expect(accionesDisponibles(solicitud('borrador'), ctx).decidir).toBe(false)
  })

  it('sin permisos no hay acciones', () => {
    expect(accionesDisponibles(solicitud('pendiente'), { usuarioId: 5, can: can() }))
      .toEqual({ editar: false, enviar: false, cancelar: false, decidir: false })
    expect(accionesDisponibles(null, { usuarioId: 5, can: can() }).decidir).toBe(false)
  })
})

describe('decisiones', () => {
  const inv   = { id: 10, origen: 'inventario', cantidad: 10 }
  const alt   = { id: 11, origen: 'alterno', cantidad: 2 }
  const items = [inv, alt]

  it('decisionVacia parte sin decidir y con la cantidad solicitada', () => {
    expect(decisionVacia(inv)).toMatchObject({ aprobado: null, cantidad_aprobada: 10 })
  })

  it('requiere almacén solo si se aprueba un elemento de inventario', () => {
    expect(requiereAlmacen(items, { 10: { aprobado: true }, 11: { aprobado: true } })).toBe(true)
    expect(requiereAlmacen(items, { 10: { aprobado: false }, 11: { aprobado: true } })).toBe(false)
  })

  it('validarDecisiones: motivo de rechazo, proveedor, cantidad y almacén', () => {
    const decisiones = {
      10: { ...decisionVacia(inv), aprobado: true, cantidad_aprobada: 11 },
      11: { ...decisionVacia(alt), aprobado: false }
    }
    const { errores, almacen } = validarDecisiones(items, decisiones, '')
    expect(errores[10]).toHaveProperty('proveedor_id')
    expect(errores[10].cantidad_aprobada).toMatch(/10/)
    expect(errores[11]).toHaveProperty('observacion')
    expect(almacen).toMatch(/almacén/i)
  })

  it('sin ninguna decisión tomada lo indica', () => {
    expect(validarDecisiones(items, { 10: decisionVacia(inv), 11: decisionVacia(alt) }, '').sinDecisiones).toBe(true)
  })

  it('construirDecisiones: aprueba inventario con proveedor y precio; el alterno solo se autoriza; omite sin decidir', () => {
    const pendiente = { id: 12, origen: 'alterno', cantidad: 1 }
    const decisiones = {
      10: { aprobado: true, cantidad_aprobada: '8', proveedor_id: '2', precio_costo_unitario: '2500', observacion: '' },
      11: { aprobado: false, cantidad_aprobada: 2, proveedor_id: '', precio_costo_unitario: '', observacion: ' Hay stock ' },
      12: decisionVacia(pendiente)
    }
    expect(construirDecisiones([...items, pendiente], decisiones)).toEqual([
      { item_id: 10, aprobado: true, cantidad_aprobada: 8, proveedor_id: 2, precio_costo_unitario: 2500 },
      { item_id: 11, aprobado: false, observacion: 'Hay stock' }
    ])
  })

  it('el precio vacío no se envía', () => {
    const [d] = construirDecisiones([inv], { 10: { aprobado: true, cantidad_aprobada: 10, proveedor_id: 2, precio_costo_unitario: '', observacion: '' } })
    expect(d).not.toHaveProperty('precio_costo_unitario')
  })
})

describe('etiquetas', () => {
  it('nombreItem usa el producto o el alterno', () => {
    expect(nombreItem({ producto: { nombre: 'Cable' }, producto_alterno: null })).toBe('Cable')
    expect(nombreItem({ producto: null, producto_alterno: { nombre: 'Punta' } })).toBe('Punta')
  })

  it('estado y grupo desconocidos no rompen', () => {
    expect(estadoSolicitud('otro').label).toBe('otro')
    expect(etiquetaGrupo('repuesto')).toBe('Repuesto')
  })
})

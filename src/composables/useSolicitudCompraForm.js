import { ref, reactive, computed } from 'vue'

import invSolicitudCompraService from '@/services/invSolicitudCompraService.js'
import invProductoAlternoService from '@/services/invProductoAlternoService.js'
import sedeService               from '@/services/sedeService.js'
import cursoService              from '@/services/cursoService.js'
import { usePermisos }           from '@/composables/usePermisos.js'
import {
  ORIGENES, GRUPOS, itemVacio, itemDesdeServidor, construirPayloadSolicitud, validarItems, agruparErroresBackend
} from '@/utils/solicitudesCompra.js'

/**
 * Estado y operaciones del formulario de solicitud de compra (crear o editar un borrador).
 *
 * @param {{ id?: number|null }} [opciones] - `id` de la solicitud a editar; sin `id` se crea una nueva.
 * @returns El formulario, sus catálogos (sedes, cursos, clasificaciones y productos alternos),
 *          los errores por campo/fila y las acciones `cargar`, `guardar` y `agregarItem`/`quitarItem`.
 */
export function useSolicitudCompraForm({ id = null } = {}) {
  const { can, loadPermisos } = usePermisos()

  const cargando = ref(false)
  const guardando = ref(false)
  const errorCarga = ref('')
  const errorGeneral = ref('')

  const cabecera = reactive({ sede_id: '', curso_id: '', fecha_solicitud: '', observaciones: '' })
  const items = ref([itemVacio()])
  const solicitud = ref(null)

  const sedes = ref([])
  const cursos = ref([])
  const grupos = ref(Object.keys(GRUPOS))
  const alternos = ref([])

  const erroresCabecera = ref({})
  const erroresItems = ref({})

  const puedeCatalogo = computed(() => can('inv_productos'))
  const puedeAlternos = computed(() => can('inv_productosAlternos'))
  const esEdicion = computed(() => id !== null)

  const sedesOpciones  = computed(() => sedes.value.map(s => ({ value: String(s.id), label: s.nombre })))
  const cursosOpciones = computed(() => [
    { value: '', label: 'Sin programa' },
    ...cursos.value.map(c => ({ value: String(c.id), label: c.nombre }))
  ])

  /** Sin permiso sobre el catálogo o los alternos, la fila arranca en un origen que el rol sí puede usar. */
  const origenInicial = () => {
    if (puedeCatalogo.value) return ORIGENES.INVENTARIO
    return ORIGENES.NUEVO
  }

  async function cargarCatalogos() {
    const [sedesRes, cursosRes, filtrosRes, alternosRes] = await Promise.allSettled([
      sedeService.getActivas(),
      cursoService.getAll({ per_page: 200, sort_by: 'nombre', sort_direction: 'asc', status: 1 }),
      invSolicitudCompraService.getFilters(),
      puedeAlternos.value ? invProductoAlternoService.getActivos() : Promise.resolve({ data: [] })
    ])
    sedes.value    = sedesRes.status === 'fulfilled' ? (sedesRes.value?.data ?? []) : []
    cursos.value   = cursosRes.status === 'fulfilled' ? (cursosRes.value?.data ?? []) : []
    alternos.value = alternosRes.status === 'fulfilled' ? (alternosRes.value?.data ?? []) : []
    if (filtrosRes.status === 'fulfilled' && filtrosRes.value?.data?.grupos?.length) grupos.value = filtrosRes.value.data.grupos
  }

  /** Carga permisos, catálogos y, al editar, la solicitud (solo un borrador propio se puede editar). */
  async function cargar() {
    cargando.value = true
    errorCarga.value = ''
    try {
      await loadPermisos()
      await cargarCatalogos()
      if (esEdicion.value) {
        const res = await invSolicitudCompraService.getById(id)
        solicitud.value = res.data ?? res
        Object.assign(cabecera, {
          sede_id: String(solicitud.value.sede?.id ?? ''),
          curso_id: solicitud.value.curso?.id ? String(solicitud.value.curso.id) : '',
          fecha_solicitud: solicitud.value.fecha_solicitud ?? '',
          observaciones: solicitud.value.observaciones ?? ''
        })
        items.value = (solicitud.value.items ?? []).map(itemDesdeServidor)
      } else {
        cabecera.fecha_solicitud = new Date().toISOString().slice(0, 10)
        items.value = [itemVacio(origenInicial())]
      }
    } catch (e) {
      errorCarga.value = e?.response?.data?.message ?? 'No se pudo cargar la solicitud.'
    } finally {
      cargando.value = false
    }
  }

  const agregarItem = () => items.value.push(itemVacio(origenInicial()))
  const quitarItem  = (indice) => { items.value.splice(indice, 1); erroresItems.value = {} }

  function validar() {
    erroresCabecera.value = cabecera.sede_id ? {} : { sede_id: 'La sede es obligatoria.' }
    erroresItems.value = validarItems(items.value)
    errorGeneral.value = items.value.length ? '' : 'Debe incluir al menos un elemento.'
    return !Object.keys(erroresCabecera.value).length && !Object.keys(erroresItems.value).length && !errorGeneral.value
  }

  /**
   * Guarda el borrador (crea o actualiza).
   * @returns {Promise<Object|null>} La solicitud guardada, o `null` si hubo errores (quedan en el formulario)
   */
  async function guardar() {
    if (!validar()) return null
    guardando.value = true
    errorGeneral.value = ''
    try {
      const payload = construirPayloadSolicitud({ ...cabecera, items: items.value })
      const res = esEdicion.value
        ? await invSolicitudCompraService.update(id, payload)
        : await invSolicitudCompraService.create(payload)
      return res.data ?? res
    } catch (e) {
      if (e?.response?.status === 422) {
        const { porItem, generales } = agruparErroresBackend(e.response.data?.errors)
        erroresItems.value = porItem
        erroresCabecera.value = generales
        errorGeneral.value = e.response.data?.message ?? 'Revisa los datos indicados.'
      } else {
        errorGeneral.value = e?.response?.data?.message ?? 'No se pudo guardar la solicitud.'
      }
      return null
    } finally {
      guardando.value = false
    }
  }

  return {
    cargando, guardando, errorCarga, errorGeneral,
    cabecera, items, solicitud, esEdicion,
    sedesOpciones, cursosOpciones, grupos, alternos, puedeCatalogo, puedeAlternos,
    erroresCabecera, erroresItems,
    cargar, guardar, agregarItem, quitarItem
  }
}

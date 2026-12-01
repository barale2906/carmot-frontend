<template>
  <section class="rounded-[14px] border border-blue-200 bg-blue-50/40 p-6" aria-labelledby="decision-heading">
    <h2 id="decision-heading" class="text-base font-medium text-slate-900">Decidir elementos</h2>
    <p class="mt-1 text-sm text-slate-600">
      Aprueba o rechaza cada elemento pendiente. Puedes decidir solo algunos ahora: la solicitud queda
      pendiente hasta decidirlos todos. Los elementos de inventario aprobados generan una orden de compra
      en borrador por proveedor.
    </p>

    <div v-if="cargando" class="py-6 text-center text-sm text-slate-500">Cargando proveedores y almacenes...</div>

    <div v-else class="mt-4 flex flex-col gap-4">
      <article
        v-for="item in pendientes"
        :key="item.id"
        class="rounded-lg border border-black/10 bg-white p-4"
      >
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p class="text-sm font-medium text-slate-900">{{ nombreItem(item) }}</p>
            <p class="text-xs text-slate-500">
              {{ item.origen === 'inventario' ? 'Catálogo de inventario' : 'Producto alterno · la compra es externa' }}
              · Solicitado: {{ item.cantidad }}
            </p>
          </div>
          <div class="inline-flex rounded-lg bg-slate-100 p-1" role="group" :aria-label="`Decisión para ${nombreItem(item)}`">
            <button
              type="button"
              class="rounded-md px-3 py-1.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
              :class="decisiones[item.id].aprobado === true ? 'bg-green-600 text-white' : 'text-slate-600 hover:text-slate-900'"
              :aria-pressed="decisiones[item.id].aprobado === true"
              @click="decidir(item.id, true)"
            >Aprobar</button>
            <button
              type="button"
              class="rounded-md px-3 py-1.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
              :class="decisiones[item.id].aprobado === false ? 'bg-red-600 text-white' : 'text-slate-600 hover:text-slate-900'"
              :aria-pressed="decisiones[item.id].aprobado === false"
              @click="decidir(item.id, false)"
            >Rechazar</button>
            <button
              v-if="decisiones[item.id].aprobado !== null"
              type="button"
              class="rounded-md px-3 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              @click="decidir(item.id, null)"
            >Dejar pendiente</button>
          </div>
        </div>

        <!-- Aprobación -->
        <div v-if="decisiones[item.id].aprobado === true" class="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormInput
            v-model="decisiones[item.id].cantidad_aprobada"
            label="Cantidad aprobada"
            type="number"
            min="1"
            :max="item.cantidad"
            :error="errores[item.id]?.cantidad_aprobada"
          />
          <template v-if="item.origen === 'inventario'">
            <FormSelect
              v-model="decisiones[item.id].proveedor_id"
              label="Proveedor"
              placeholder="Seleccionar..."
              :options="proveedoresOpciones"
              required
              :error="errores[item.id]?.proveedor_id"
            />
            <FormInput
              v-model="decisiones[item.id].precio_costo_unitario"
              label="Precio de costo unitario"
              type="number"
              min="0"
              step="0.01"
              :error="errores[item.id]?.precio_costo_unitario"
            />
          </template>
          <FormInput
            v-model="decisiones[item.id].observacion"
            label="Observación (opcional)"
            class="sm:col-span-3"
          />
        </div>

        <!-- Rechazo -->
        <div v-else-if="decisiones[item.id].aprobado === false" class="mt-3">
          <FormInput
            v-model="decisiones[item.id].observacion"
            label="Motivo del rechazo"
            placeholder="Ej: Hay stock en bodega"
            required
            :error="errores[item.id]?.observacion"
          />
        </div>
      </article>

      <!-- El almacén solo se pide si se aprueba algún elemento de inventario -->
      <div v-if="pideAlmacen" class="max-w-sm">
        <FormSelect
          v-model="almacenId"
          label="Almacén destino de las órdenes de compra"
          placeholder="Seleccionar..."
          :options="almacenesOpciones"
          required
          :error="errorAlmacen"
        />
      </div>

      <div v-if="errorGeneral" class="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">
        {{ errorGeneral }}
      </div>

      <div class="flex justify-end">
        <button
          type="button"
          :disabled="guardando"
          class="rounded-lg bg-[#213360] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1a294d] disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-blue-500"
          @click="confirmar"
        >
          {{ guardando ? 'Registrando...' : 'Registrar decisión' }}
        </button>
      </div>
    </div>
  </section>
</template>

<script setup>
/**
 * Panel de decisión del aprobador (`inv_solicitudesAprobar`): aprueba o rechaza cada elemento
 * pendiente de una solicitud. Pide proveedor y precio para los de inventario y el almacén destino
 * de las órdenes de compra que se generan.
 *
 * @emits decidida  Respuesta del backend (`{ data, ordenes_compra }`)
 * @emits recargar  Otra persona decidió antes: hay que volver a traer la solicitud
 */
import { ref, reactive, computed, onMounted } from 'vue'

import FormInput  from '@/components/forms/FormInput.vue'
import FormSelect from '@/components/forms/FormSelect.vue'
import invSolicitudCompraService from '@/services/invSolicitudCompraService.js'
import invProveedorService       from '@/services/invProveedorService.js'
import invAlmacenService         from '@/services/invAlmacenService.js'
import {
  decisionVacia, requiereAlmacen, validarDecisiones, construirDecisiones, nombreItem
} from '@/utils/solicitudesCompra.js'

const props = defineProps({
  /** Solicitud pendiente, con sus `items`. */
  solicitud: { type: Object, required: true }
})
const emit = defineEmits(['decidida', 'recargar'])

const pendientes = computed(() => (props.solicitud.items ?? []).filter(item => item.status === 'pendiente'))

const decisiones = reactive(Object.fromEntries(pendientes.value.map(item => [item.id, decisionVacia(item)])))
const almacenId  = ref('')

const proveedores = ref([])
const almacenes   = ref([])
const cargando    = ref(false)
const guardando   = ref(false)

const errores       = ref({})
const errorAlmacen  = ref('')
const errorGeneral  = ref('')

const proveedoresOpciones = computed(() => proveedores.value.map(p => ({ value: String(p.id), label: p.razon_social })))
const almacenesOpciones   = computed(() => almacenes.value.map(a => ({ value: String(a.id), label: a.nombre })))
const pideAlmacen         = computed(() => requiereAlmacen(pendientes.value, decisiones))

function decidir(itemId, aprobado) {
  decisiones[itemId].aprobado = aprobado
  errores.value = { ...errores.value, [itemId]: undefined }
}

async function cargarCatalogos() {
  cargando.value = true
  try {
    const [proveedoresRes, almacenesRes] = await Promise.allSettled([
      invProveedorService.getActivos(),
      invAlmacenService.getActivos()
    ])
    proveedores.value = proveedoresRes.status === 'fulfilled' ? (proveedoresRes.value?.data ?? []) : []
    almacenes.value   = almacenesRes.status === 'fulfilled' ? (almacenesRes.value?.data ?? []) : []
    // Con un solo almacén no hay nada que elegir
    if (almacenes.value.length === 1) almacenId.value = String(almacenes.value[0].id)
  } finally {
    cargando.value = false
  }
}

async function confirmar() {
  errorGeneral.value = ''
  const validacion = validarDecisiones(pendientes.value, decisiones, almacenId.value)
  errores.value = validacion.errores
  errorAlmacen.value = validacion.almacen ?? ''

  if (validacion.sinDecisiones) {
    errorGeneral.value = 'Aprueba o rechaza al menos un elemento.'
    return
  }
  if (Object.keys(validacion.errores).length || validacion.almacen) return

  const lista = construirDecisiones(pendientes.value, decisiones)
  guardando.value = true
  try {
    const res = await invSolicitudCompraService.decidir(props.solicitud.id, {
      ...(pideAlmacen.value ? { almacen_id: Number(almacenId.value) } : {}),
      decisiones: lista
    })
    emit('decidida', res)
  } catch (e) {
    mostrarErrorDelBackend(e, lista)
  } finally {
    guardando.value = false
  }
}

/** Errores 422 `decisiones.N.campo` → fila del elemento; los de regla de negocio (ya decidido) piden recargar. */
function mostrarErrorDelBackend(e, lista) {
  if (e?.response?.status !== 422) {
    errorGeneral.value = e?.response?.data?.message ?? 'No se pudo registrar la decisión.'
    return
  }
  const { errors = {}, message } = e.response.data ?? {}
  const porItem = {}
  Object.entries(errors).forEach(([clave, mensajes]) => {
    const coincidencia = /^decisiones\.(\d+)\.(.+)$/.exec(clave)
    if (coincidencia) {
      const itemId = lista[Number(coincidencia[1])]?.item_id
      if (itemId) porItem[itemId] = { ...porItem[itemId], [coincidencia[2]]: [].concat(mensajes)[0] }
    } else if (clave === 'almacen_id') {
      errorAlmacen.value = [].concat(mensajes)[0]
    }
  })
  errores.value = porItem
  errorGeneral.value = Object.keys(porItem).length || errorAlmacen.value ? '' : (message ?? 'No se pudo registrar la decisión.')
  if (/ya fue decidido/i.test(message ?? '')) emit('recargar')
}

onMounted(cargarCatalogos)
</script>

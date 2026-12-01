<template>
  <div class="flex flex-col gap-6">
    <BotonVolver class="self-start" label="Volver a solicitudes" @click="volver" />

    <div v-if="cargando" class="flex items-center justify-center rounded-[14px] border border-black/10 bg-white py-16">
      <span class="text-sm text-slate-500">Cargando solicitud...</span>
    </div>

    <div v-else-if="error" class="rounded-[14px] border border-red-200 bg-red-50 p-6">
      <p class="text-sm text-red-700">{{ error }}</p>
      <button v-if="!sinAcceso" type="button" class="mt-3 text-sm font-medium text-red-700 underline" @click="cargar">Reintentar</button>
    </div>

    <template v-else-if="solicitud">
      <!-- Cabecera -->
      <section class="rounded-[14px] border border-black/10 bg-white p-6" aria-labelledby="detalle-solicitud-heading">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 id="detalle-solicitud-heading" class="flex items-center gap-3 text-lg font-medium text-slate-900">
              Solicitud de compra #{{ solicitud.id }}
              <StatusBadge :label="estadoSolicitud(solicitud.status).label" :variant="estadoSolicitud(solicitud.status).variant" />
            </h1>
            <p class="mt-1 text-sm text-slate-500">Formato F-CO-06 · Solicitud de insumos</p>
          </div>

          <div class="flex flex-wrap gap-2">
            <router-link
              v-if="acciones.editar"
              :to="`/inventario/solicitudes-compra/${solicitud.id}/editar`"
              class="flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <NavIcon name="edit" class="size-4" /> Editar
            </router-link>
            <button
              v-if="acciones.cancelar"
              type="button"
              :disabled="procesando"
              class="flex h-9 items-center gap-2 rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-red-500"
              @click="cancelar"
            >
              Cancelar solicitud
            </button>
            <button
              v-if="acciones.enviar"
              type="button"
              :disabled="procesando"
              class="flex h-9 items-center gap-2 rounded-lg bg-[#213360] px-3 py-2 text-sm font-medium text-white hover:bg-[#1a294d] disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-blue-500"
              @click="enviar"
            >
              {{ procesando ? 'Enviando...' : 'Enviar para revisión' }}
            </button>
            <button
              v-if="acciones.decidir && !decidiendo"
              type="button"
              class="flex h-9 items-center gap-2 rounded-lg bg-[#213360] px-3 py-2 text-sm font-medium text-white hover:bg-[#1a294d] focus:outline-none focus:ring-2 focus:ring-blue-500"
              @click="decidiendo = true"
            >
              Decidir elementos
            </button>
          </div>
        </div>

        <dl class="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
          <div><dt class="text-xs text-slate-400">Sede</dt><dd class="font-medium text-slate-900">{{ solicitud.sede?.nombre ?? '—' }}</dd></div>
          <div><dt class="text-xs text-slate-400">Programa</dt><dd class="font-medium text-slate-900">{{ solicitud.curso?.nombre ?? 'Sin programa' }}</dd></div>
          <div><dt class="text-xs text-slate-400">Instructor</dt><dd class="font-medium text-slate-900">{{ solicitud.solicitante?.nombre ?? '—' }}</dd></div>
          <div><dt class="text-xs text-slate-400">Fecha de solicitud</dt><dd class="font-medium text-slate-900">{{ formatFecha(solicitud.fecha_solicitud) }}</dd></div>
        </dl>
        <p v-if="solicitud.observaciones" class="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{{ solicitud.observaciones }}</p>
      </section>

      <!-- Órdenes de compra generadas por la última decisión -->
      <section
        v-if="ordenesGeneradas.length"
        class="rounded-[14px] border border-green-200 bg-green-50 p-6"
        aria-labelledby="oc-generadas-heading"
      >
        <h2 id="oc-generadas-heading" class="text-sm font-medium text-green-900">
          Se generaron {{ ordenesGeneradas.length }} orden(es) de compra en borrador
        </h2>
        <ul class="mt-2 space-y-1 text-sm text-green-900">
          <li v-for="orden in ordenesGeneradas" :key="orden.id">
            OC #{{ orden.id }} · {{ orden.proveedor?.razon_social }} → {{ orden.almacen?.nombre }} · Total {{ formatCOP(orden.total) }}
          </li>
        </ul>
        <router-link v-if="can('inv_oc')" to="/inventario/ordenes-compra" class="mt-3 inline-block text-sm font-medium text-green-900 underline">
          Ir a órdenes de compra para enviarlas
        </router-link>
      </section>

      <SolicitudCompraDecisionPanel
        v-if="acciones.decidir && decidiendo"
        :solicitud="solicitud"
        @decidida="onDecidida"
        @recargar="cargar"
      />

      <!-- Elementos -->
      <section aria-labelledby="elementos-detalle-heading" class="flex flex-col gap-3">
        <SectionHeader id="elementos-detalle-heading" title="Elementos solicitados" :description="`${solicitud.items?.length ?? 0} elemento(s)`" />

        <article
          v-for="(item, indice) in solicitud.items"
          :key="item.id"
          class="rounded-[14px] border border-black/10 bg-white p-4"
        >
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p class="text-xs text-slate-400">Elemento {{ indice + 1 }} · {{ item.origen === 'inventario' ? 'Catálogo de inventario' : 'Producto alterno' }}</p>
              <h3 class="text-sm font-medium text-slate-900">
                {{ nombreItem(item) }}
                <code v-if="item.producto?.codigo" class="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-mono text-slate-600">{{ item.producto.codigo }}</code>
              </h3>
              <p v-if="item.producto_alterno" class="text-xs text-slate-500">
                {{ etiquetaGrupo(item.producto_alterno.grupo) }}
                <template v-if="item.producto_alterno.precio_estimado"> · Precio estimado {{ formatCOP(item.producto_alterno.precio_estimado) }}</template>
              </p>
            </div>
            <StatusBadge :label="estadoItem(item.status).label" :variant="estadoItem(item.status).variant" />
          </div>

          <dl class="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-4">
            <div><dt class="text-xs text-slate-400">Cantidad</dt><dd class="font-medium">{{ item.cantidad }}</dd></div>
            <div v-if="item.status === 'aprobado'"><dt class="text-xs text-slate-400">Cantidad aprobada</dt><dd class="font-medium">{{ item.cantidad_aprobada }}</dd></div>
            <div><dt class="text-xs text-slate-400">Vehículo / motor</dt><dd class="font-medium">{{ item.aplicacion ?? '—' }}</dd></div>
          </dl>

          <p v-if="item.detalle" class="mt-2 text-sm text-slate-700"><span class="text-xs text-slate-400">Detalle: </span>{{ item.detalle }}</p>
          <p v-if="item.justificacion" class="mt-1 text-sm text-slate-700"><span class="text-xs text-slate-400">Justificación: </span>{{ item.justificacion }}</p>

          <ul v-if="enlacesDe(item).length" class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <li v-for="enlace in enlacesDe(item)" :key="enlace.url">
              <a :href="enlace.url" target="_blank" rel="noopener noreferrer" class="text-blue-600 hover:underline">{{ enlace.lugar }}</a>
            </li>
          </ul>

          <!-- Resultado de la decisión -->
          <div v-if="item.status !== 'pendiente'" class="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
            <p>
              {{ item.status === 'aprobado' ? 'Aprobado' : 'Rechazado' }} por {{ item.decidido_por?.nombre ?? '—' }}
              <template v-if="item.decidido_en"> · {{ item.decidido_en }}</template>
            </p>
            <p v-if="item.observacion_decision" class="mt-1 text-slate-700">«{{ item.observacion_decision }}»</p>
            <p v-if="item.orden_compra_id" class="mt-1 font-medium text-slate-700">
              Orden de compra #{{ item.orden_compra_id }}
              <router-link v-if="can('inv_oc')" to="/inventario/ordenes-compra" class="ml-1 text-blue-600 hover:underline">ver órdenes</router-link>
            </p>
            <p v-else-if="item.status === 'aprobado'" class="mt-1">Autorizado: la compra es externa al módulo.</p>
          </div>
        </article>
      </section>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import SectionHeader from '@/components/activos/SectionHeader.vue'
import StatusBadge   from '@/components/activos/StatusBadge.vue'
import NavIcon       from '@/components/icons/NavIcon.vue'
import BotonVolver   from '@/components/forms/BotonVolver.vue'
import SolicitudCompraDecisionPanel from '@/components/inventario/SolicitudCompraDecisionPanel.vue'

import invSolicitudCompraService from '@/services/invSolicitudCompraService.js'
import { authService }     from '@/services/authService.js'
import { usePermisos }     from '@/composables/usePermisos.js'
import { useVolver }       from '@/composables/useVolver.js'
import { useConfirm }      from '@/composables/useConfirm.js'
import { useNotification } from '@/composables/useNotification.js'
import { accionesDisponibles, estadoSolicitud, estadoItem, etiquetaGrupo, nombreItem } from '@/utils/solicitudesCompra.js'
import { formatMoney } from '@/utils/formatters.js'

const route  = useRoute()
const router = useRouter()
const { confirm } = useConfirm()
const { success: notifySuccess, error: notifyError } = useNotification()
const { can, loadPermisos } = usePermisos()
const { volver } = useVolver({ respaldo: '/inventario/solicitudes-compra' })

const id = Number(route.params.id)

const solicitud = ref(null)
const usuarioId = ref(null)
const cargando  = ref(false)
const error     = ref('')
const sinAcceso = ref(false)
const procesando = ref(false)
const decidiendo = ref(false)
const ordenesGeneradas = ref([])

const acciones = computed(() => accionesDisponibles(solicitud.value, { usuarioId: usuarioId.value, can }))

const formatCOP = (valor) => `$ ${formatMoney(valor)}`
const formatFecha = (fecha) => {
  if (!fecha) return '—'
  const [y, m, d] = String(fecha).slice(0, 10).split('-')
  return `${d}/${m}/${y}`
}

/** Lugares de compra del producto alterno más el link de referencia del elemento (sin repetir). */
function enlacesDe(item) {
  const enlaces = (item.producto_alterno?.fuentes_compra ?? []).filter(f => f.url)
  if (item.enlace_referencia && !enlaces.some(f => f.url === item.enlace_referencia)) {
    enlaces.push({ lugar: 'Link de referencia', url: item.enlace_referencia })
  }
  return enlaces
}

async function cargar() {
  cargando.value = true
  error.value = ''
  sinAcceso.value = false
  try {
    const [res, usuario] = await Promise.all([
      invSolicitudCompraService.getById(id),
      authService.getUser().catch(() => null),
      loadPermisos()
    ])
    solicitud.value = res.data ?? res
    usuarioId.value = usuario?.id ?? null
    if (!acciones.value.decidir) decidiendo.value = false
  } catch (e) {
    sinAcceso.value = e?.response?.status === 403 || e?.response?.status === 404
    error.value = e?.response?.data?.message ?? 'No se pudo cargar la solicitud.'
  } finally {
    cargando.value = false
  }
}

async function ejecutar(accion, mensajeExito, mensajeError) {
  procesando.value = true
  try {
    const res = await accion()
    solicitud.value = res.data ?? solicitud.value
    notifySuccess(mensajeExito)
  } catch (e) {
    notifyError(e?.response?.data?.message ?? mensajeError)
    await cargar()
  } finally {
    procesando.value = false
  }
}

async function enviar() {
  if (!await confirm('Una vez enviada ya no podrás editar la solicitud. ¿Enviarla para revisión?', {
    title: 'Enviar solicitud', confirmLabel: 'Enviar', danger: false
  })) return
  await ejecutar(() => invSolicitudCompraService.enviar(id), 'La solicitud se envió para revisión.', 'No se pudo enviar la solicitud.')
}

async function cancelar() {
  if (!await confirm('¿Cancelar esta solicitud de compra? No se podrá reactivar.', {
    title: 'Cancelar solicitud', confirmLabel: 'Cancelar solicitud'
  })) return
  await ejecutar(() => invSolicitudCompraService.cancelar(id), 'La solicitud fue cancelada.', 'No se pudo cancelar la solicitud.')
}

function onDecidida(respuesta) {
  solicitud.value = respuesta.data ?? solicitud.value
  ordenesGeneradas.value = respuesta.ordenes_compra ?? []
  decidiendo.value = false
  notifySuccess(respuesta.message ?? 'Decisión registrada exitosamente.')
}

onMounted(cargar)
</script>

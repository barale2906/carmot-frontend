<template>
  <div class="flex flex-col gap-6">
    <BotonVolver class="self-start" label="Volver a solicitudes" @click="volver" />

    <div v-if="cargando" class="flex items-center justify-center rounded-[14px] border border-black/10 bg-white py-16">
      <span class="text-sm text-slate-500">Cargando solicitud...</span>
    </div>

    <div v-else-if="errorCarga" class="rounded-[14px] border border-red-200 bg-red-50 p-6">
      <p class="text-sm text-red-700">{{ errorCarga }}</p>
      <button type="button" class="mt-3 text-sm font-medium text-red-700 underline" @click="cargar">Reintentar</button>
    </div>

    <div v-else-if="esEdicion && solicitud?.status !== 'borrador'" class="rounded-[14px] border border-amber-200 bg-amber-50 p-6">
      <p class="text-sm text-amber-800">Solo se pueden editar las solicitudes en borrador.</p>
      <router-link :to="`/inventario/solicitudes-compra/${id}`" class="mt-3 inline-block text-sm font-medium text-amber-800 underline">
        Ver la solicitud
      </router-link>
    </div>

    <form v-else class="flex flex-col gap-6" @submit.prevent="guardarBorrador">
      <!-- Cabecera del formato: sede, programa y fecha -->
      <section class="rounded-[14px] border border-black/10 bg-white p-6" aria-labelledby="cabecera-solicitud-heading">
        <SectionHeader
          id="cabecera-solicitud-heading"
          :title="esEdicion ? `Editar solicitud #${id}` : 'Nueva solicitud de compra'"
          description="Formato F-CO-06 · Solicitud de insumos. El instructor es quien está autenticado."
          class="mb-4"
        />
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormSelect
            v-model="cabecera.sede_id"
            label="Sede"
            placeholder="Seleccionar..."
            :options="sedesOpciones"
            required
            :error="erroresCabecera.sede_id"
          />
          <FormSelect
            v-model="cabecera.curso_id"
            label="Programa"
            placeholder="Sin programa"
            help="Opcional. Programa (curso) para el que se piden los elementos."
            :options="cursosOpciones"
            :error="erroresCabecera.curso_id"
          />
          <FormInput
            v-model="cabecera.fecha_solicitud"
            label="Fecha de solicitud"
            type="date"
            :error="erroresCabecera.fecha_solicitud"
          />
        </div>
        <FormTextarea
          v-model="cabecera.observaciones"
          class="mt-4"
          label="Observaciones"
          placeholder="Notas generales de la solicitud..."
          :rows="2"
        />
      </section>

      <!-- Elementos: una tarjeta por fila del formato -->
      <section aria-labelledby="elementos-solicitud-heading" class="flex flex-col gap-4">
        <SectionHeader
          id="elementos-solicitud-heading"
          title="Elementos solicitados"
          description="Cada elemento viene del catálogo de inventario, de un producto alterno ya registrado o es nuevo."
        />

        <p v-if="!puedeCatalogo" class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          Tu rol no puede buscar en el catálogo de inventario: registra cada elemento como «Elemento nuevo»
          {{ puedeAlternos ? 'o elige un alterno registrado' : '' }}.
        </p>

        <SolicitudCompraItemForm
          v-for="(item, indice) in items"
          :key="item.clave"
          :item="item"
          :numero="indice + 1"
          :alternos="alternos"
          :grupos="grupos"
          :puede-catalogo="puedeCatalogo"
          :puede-alternos="puedeAlternos"
          :puede-quitar="items.length > 1"
          :errors="erroresItems[indice] ?? {}"
          @quitar="quitarItem(indice)"
        />

        <button
          type="button"
          class="flex items-center gap-2 self-start rounded-lg border border-dashed border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
          @click="agregarItem"
        >
          <NavIcon name="plus" class="size-4" /> Agregar elemento
        </button>
      </section>

      <div v-if="errorGeneral" class="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">
        {{ errorGeneral }}
      </div>

      <div class="flex flex-wrap justify-end gap-3 border-t border-black/10 pt-4">
        <button
          type="button"
          class="rounded-lg px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          @click="volver"
        >
          Cancelar
        </button>
        <button
          type="submit"
          :disabled="guardando"
          class="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {{ guardando && !enviando ? 'Guardando...' : 'Guardar borrador' }}
        </button>
        <button
          type="button"
          :disabled="guardando"
          class="rounded-lg bg-[#213360] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1a294d] disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-blue-500"
          @click="guardarYEnviar"
        >
          {{ enviando ? 'Enviando...' : 'Guardar y enviar' }}
        </button>
      </div>
    </form>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import SectionHeader from '@/components/activos/SectionHeader.vue'
import NavIcon       from '@/components/icons/NavIcon.vue'
import BotonVolver   from '@/components/forms/BotonVolver.vue'
import FormInput     from '@/components/forms/FormInput.vue'
import FormSelect    from '@/components/forms/FormSelect.vue'
import FormTextarea  from '@/components/forms/FormTextarea.vue'
import SolicitudCompraItemForm from '@/components/inventario/SolicitudCompraItemForm.vue'

import invSolicitudCompraService from '@/services/invSolicitudCompraService.js'
import { useSolicitudCompraForm } from '@/composables/useSolicitudCompraForm.js'
import { useVolver }       from '@/composables/useVolver.js'
import { useNotification } from '@/composables/useNotification.js'

const route  = useRoute()
const router = useRouter()
const { success: notifySuccess, error: notifyError } = useNotification()

const id = route.params.id ? Number(route.params.id) : null

const {
  cargando, guardando, errorCarga, errorGeneral,
  cabecera, items, solicitud, esEdicion,
  sedesOpciones, cursosOpciones, grupos, alternos, puedeCatalogo, puedeAlternos,
  erroresCabecera, erroresItems,
  cargar, guardar, agregarItem, quitarItem
} = useSolicitudCompraForm({ id })

const enviando = ref(false)

// Avisa antes de perder lo digitado: se activa con el primer cambio posterior a la carga
const modificado = ref(false)
const { volver, permitirSalida } = useVolver({
  respaldo: '/inventario/solicitudes-compra',
  hayCambios: modificado
})

const irAlDetalle = (idSolicitud) => {
  permitirSalida()
  router.push(`/inventario/solicitudes-compra/${idSolicitud}`)
}

async function guardarBorrador() {
  const guardada = await guardar()
  if (!guardada) return
  notifySuccess('Borrador guardado. Recuerda enviarlo para que coordinación lo revise.')
  irAlDetalle(guardada.id)
}

async function guardarYEnviar() {
  const guardada = await guardar()
  if (!guardada) return
  enviando.value = true
  try {
    await invSolicitudCompraService.enviar(guardada.id)
    notifySuccess('La solicitud se envió para revisión.')
  } catch (e) {
    notifyError(e?.response?.data?.message ?? 'La solicitud se guardó como borrador, pero no se pudo enviar.')
  } finally {
    enviando.value = false
  }
  irAlDetalle(guardada.id)
}

onMounted(async () => {
  await cargar()
  await nextTick()
  watch([cabecera, items], () => { modificado.value = true }, { deep: true, once: true })
})
</script>

<template>
  <ModalBase
    :model-value="modelValue"
    size="xl"
    title="Detalle del traslado"
    :description="descripcion"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div v-if="traslado" class="flex flex-col gap-5 pb-2">
      <p class="flex flex-wrap items-center gap-2 text-sm text-slate-700">
        <span class="inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium" :class="claseTipo(traslado.tipo)">{{ traslado.tipo_texto }}</span>
        <span>{{ fechaCorta(traslado.fecha) }} · registrado por {{ traslado.usuario?.name ?? '—' }}</span>
      </p>
      <p class="whitespace-pre-line rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{{ traslado.motivo }}</p>

      <!-- Origen y destino -->
      <section class="grid grid-cols-1 gap-4 md:grid-cols-2" aria-label="Origen y destino">
        <div v-for="lado in lados" :key="lado.titulo" class="rounded-lg border border-slate-200 p-3 text-sm">
          <h3 class="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">{{ lado.titulo }}</h3>
          <dl class="space-y-1">
            <div v-for="fila in lado.filas" :key="fila.etiqueta" class="flex justify-between gap-3">
              <dt class="text-slate-500">{{ fila.etiqueta }}</dt>
              <dd class="text-right font-medium text-slate-900">{{ fila.valor }}</dd>
            </div>
          </dl>
        </div>
      </section>

      <!-- Lo financiero -->
      <section class="rounded-lg border border-slate-200 p-4 text-sm" aria-label="Cartera">
        <h3 class="mb-3 font-semibold text-slate-900">Cartera</h3>
        <dl class="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
          <div v-for="dato in datosFinancieros" :key="dato.etiqueta">
            <dt class="text-xs text-slate-500">{{ dato.etiqueta }}</dt>
            <dd class="font-medium text-slate-900">{{ dato.valor }}</dd>
          </div>
        </dl>
        <p v-if="traslado.reposiciones_canceladas" class="mt-3 text-xs text-slate-500">
          Se cancelaron {{ traslado.reposiciones_canceladas }} reposición(es) pendiente(s) del ciclo de origen.
        </p>
      </section>

      <!-- Nivelación -->
      <section class="flex flex-col gap-3" aria-label="Nivelación">
        <h3 class="flex items-center gap-2 text-sm font-semibold text-slate-900">
          Nivelación
          <span class="inline-flex rounded-full px-2 py-0.5 text-xs font-medium" :class="estadoNivelacion(traslado).clase">{{ estadoNivelacion(traslado).texto }}</span>
        </h3>
        <TrasladoNivelacionPanel :nivelacion="traslado.nivelacion" />

        <p v-if="traslado.nivelacion_resuelta_at" class="rounded-lg bg-green-50 p-3 text-sm text-green-800">
          Resuelta el {{ fechaCorta(traslado.nivelacion_resuelta_at) }} por {{ traslado.nivelacion_resuelta_por?.name ?? '—' }}:
          {{ traslado.nivelacion_observaciones }}
        </p>

        <!-- Cierre de la nivelación pendiente -->
        <form v-if="puedeResolver && traslado.nivelacion_pendiente" class="flex flex-col gap-2" @submit.prevent="resolver">
          <FormTextarea
            v-model="observaciones"
            label="Cómo se resolvió la nivelación"
            required
            :rows="3"
            maxlength="1000"
            placeholder="Ej: Clases de refuerzo los sábados sobre los temas faltantes."
          />
          <p v-if="errores.observaciones" role="alert" class="text-xs text-red-600">{{ errores.observaciones[0] }}</p>
          <p v-if="error" role="alert" class="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{{ error }}</p>
        </form>
      </section>
    </div>

    <template #footer>
      <button
        type="button"
        class="rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
        @click="emit('update:modelValue', false)"
      >
        Cerrar
      </button>
      <button
        v-if="puedeResolver && traslado?.nivelacion_pendiente"
        type="button"
        :disabled="guardando || observaciones.trim().length < 5"
        class="rounded-lg bg-[#213360] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1a294d] disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
        @click="resolver"
      >
        {{ guardando ? 'Guardando...' : 'Marcar nivelación como resuelta' }}
      </button>
    </template>
  </ModalBase>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import ModalBase    from '@/components/ModalBase.vue'
import FormTextarea from '@/components/forms/FormTextarea.vue'
import TrasladoNivelacionPanel from '@/components/traslados/TrasladoNivelacionPanel.vue'
import trasladoService from '@/services/trasladoService.js'
import { useNotification } from '@/composables/useNotification.js'
import { fechaCorta } from '@/utils/crm.js'
import { formatMoney } from '@/utils/formatters.js'
import { claseTipo, estadoNivelacion } from '@/utils/traslados.js'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  /** Traslado del listado (MatriculaTrasladoResource). */
  traslado:   { type: Object,  default: null },
  /** Puede cerrar la nivelación pendiente (permiso tra_trasladoNivelacion). */
  puedeResolver: { type: Boolean, default: false }
})
const emit = defineEmits(['update:modelValue', 'changed'])

const { success: notifySuccess } = useNotification()

const observaciones = ref('')
const errores       = ref({})
const error         = ref('')
const guardando     = ref(false)

const descripcion = computed(() => props.traslado?.estudiante?.name ?? '')

const nombre = (ubicacion) => ubicacion?.nombre ?? '—'
const lados = computed(() => {
  const t = props.traslado
  if (!t) return []
  const filas = (lado) => [
    { etiqueta: 'Sede', valor: nombre(lado.sede) },
    { etiqueta: 'Curso', valor: nombre(lado.curso) },
    { etiqueta: 'Ciclo', valor: nombre(lado.ciclo) },
    { etiqueta: 'Programación', valor: nombre(lado.programacion) }
  ]
  return [{ titulo: 'Origen', filas: filas(t.origen) }, { titulo: 'Destino', filas: filas(t.destino) }]
})

const dinero = (valor) => `$${formatMoney(valor)}`
const datosFinancieros = computed(() => {
  const f = props.traslado?.financiero
  if (!f) return []
  return [
    { etiqueta: 'Ya pagado (no se trasladó)', valor: dinero(f.valor_pagado) },
    { etiqueta: 'Saldo cancelado en origen', valor: dinero(f.saldo_anulado) },
    { etiqueta: 'Saldo nuevo en destino', valor: dinero(f.saldo_nuevo) },
    { etiqueta: 'Cobro del traslado', valor: f.costo_traslado > 0 ? dinero(f.costo_traslado) : 'Sin cobro' }
  ]
})

watch(() => [props.modelValue, props.traslado?.id], ([abierto]) => {
  if (!abierto) return
  observaciones.value = ''
  errores.value = {}
  error.value   = ''
})

async function resolver() {
  guardando.value = true
  errores.value   = {}
  error.value     = ''
  try {
    const res = await trasladoService.resolverNivelacion(props.traslado.id, { observaciones: observaciones.value.trim() })
    notifySuccess(res.message ?? 'Nivelación marcada como resuelta.')
    emit('changed', res.data)
    emit('update:modelValue', false)
  } catch (e) {
    if (e?.response?.status === 422) errores.value = e.response.data?.errors ?? {}
    error.value = e?.response?.data?.message ?? 'No se pudo marcar la nivelación como resuelta.'
  } finally {
    guardando.value = false
  }
}
</script>

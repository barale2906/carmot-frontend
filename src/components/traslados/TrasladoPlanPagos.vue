<template>
  <div class="rounded-lg border border-blue-200 bg-blue-50/40 p-4 text-sm">
    <h4 class="font-semibold text-slate-900">Plan de pagos acordado</h4>
    <p class="mb-3 text-xs text-slate-600">
      Ajusta el valor y la fecha de cada cuota según lo acordado con el estudiante. El plan reemplaza al propuesto.
    </p>

    <ul class="space-y-2">
      <li v-for="(cuota, indice) in cuotas" :key="indice" class="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
        <FormInput v-model="cuota.valor" type="number" min="0" step="0.01" :label="indice === 0 ? 'Valor' : ''" />
        <FormInput v-model="cuota.fecha_vencimiento" type="date" :label="indice === 0 ? 'Vence' : ''" />
        <button
          type="button"
          class="mb-0.5 rounded p-2 text-slate-500 transition-colors hover:bg-red-100 hover:text-red-700 focus:outline-none focus:ring-2 focus:ring-red-500"
          :title="`Quitar la cuota ${indice + 1}`"
          @click="emit('quitar', indice)"
        >
          <NavIcon name="trash" class="size-4" />
        </button>
      </li>
    </ul>

    <div class="mt-3 flex flex-wrap items-center justify-between gap-2">
      <button
        type="button"
        class="rounded-lg bg-white px-3 py-1.5 text-sm font-medium text-blue-700 ring-1 ring-blue-200 transition-colors hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
        @click="emit('agregar')"
      >
        Agregar cuota
      </button>
      <p class="text-slate-700">
        Total acordado: <strong>${{ formatMoney(total) }}</strong>
        <span v-if="propuesto !== null" class="text-xs text-slate-500"> (propuesto ${{ formatMoney(propuesto) }})</span>
      </p>
    </div>
    <p v-if="error" role="alert" class="mt-2 text-xs text-red-600">{{ error }}</p>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import FormInput from '@/components/forms/FormInput.vue'
import NavIcon   from '@/components/icons/NavIcon.vue'
import { formatMoney } from '@/utils/formatters.js'
import { totalCuotas } from '@/utils/traslados.js'

/**
 * Editor de las cuotas del plan acordado de un traslado. Edita en el sitio el arreglo recibido
 * (el padre lo posee) y avisa cuando se agrega o se quita una cuota.
 */
const props = defineProps({
  cuotas:    { type: Array, required: true },
  /** Saldo nuevo que calculó la simulación, para comparar con lo acordado. */
  propuesto: { type: Number, default: null },
  error:     { type: String, default: '' }
})
const emit = defineEmits(['agregar', 'quitar'])

const total = computed(() => totalCuotas(props.cuotas))
</script>

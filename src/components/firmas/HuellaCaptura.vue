<template>
  <div class="flex flex-col gap-3">
    <FormSelect
      v-model="dedo"
      label="Dedo"
      :options="DEDOS"
      :disabled="!disponible || capturando"
      @change="onDedoChange"
    />

    <p v-if="!disponible" class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
      No hay un lector de huellas conectado en este equipo, así que no se puede capturar la huella aquí.
      Puedes guardar la firma sin huella y poner la huella física en tinta en el recuadro del documento impreso.
    </p>

    <template v-else>
      <div v-if="modelValue" class="flex items-center justify-between gap-3 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">
        <span>
          Huella capturada · {{ dedoLabel(modelValue.dedo) }} · {{ formatoHuellaLabel(modelValue.formato) }}
        </span>
        <button
          type="button"
          class="rounded-md px-2 py-1 text-xs font-medium text-green-900 transition-colors hover:bg-green-100 focus:outline-none focus:ring-2 focus:ring-green-600"
          @click="emit('update:modelValue', null)"
        >
          Quitar
        </button>
      </div>

      <button
        type="button"
        :disabled="capturando"
        class="flex items-center justify-center gap-2 rounded-lg border border-[#213360] px-4 py-2 text-sm font-medium text-[#213360] transition-colors hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
        @click="capturar"
      >
        <span v-if="capturando" class="size-4 animate-spin rounded-full border-2 border-[#213360]/30 border-t-[#213360]" />
        {{ capturando ? 'Coloca el dedo en el lector...' : (modelValue ? 'Capturar de nuevo' : 'Capturar huella') }}
      </button>
      <p class="text-xs text-slate-500">Lector: {{ nombreLectorHuellas() }}</p>
    </template>

    <p v-if="error" class="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">{{ error }}</p>
  </div>
</template>

<script setup>
/**
 * Captura de la huella de un dedo con el lector del equipo (ver `services/lectorHuellas.js`).
 * v-model: `{ codigo, formato, dedo, dispositivo }` o `null`. El código es la plantilla de minucias
 * y solo viaja al backend; aquí nunca se muestra.
 */
import { ref, computed } from 'vue'
import { capturarHuella, lectorHuellasDisponible, nombreLectorHuellas } from '@/services/lectorHuellas.js'
import { DEDOS, DEDO_POR_DEFECTO, dedoLabel, formatoHuellaLabel } from '@/utils/firmas.js'
import FormSelect from '@/components/forms/FormSelect.vue'

defineProps({
  modelValue: { type: Object, default: null },
})
const emit = defineEmits(['update:modelValue'])

const dedo       = ref(DEDO_POR_DEFECTO)
const capturando = ref(false)
const error      = ref('')

const disponible = computed(() => lectorHuellasDisponible())

// Cambiar de dedo descarta la huella ya capturada: pertenece al dedo anterior.
function onDedoChange() {
  emit('update:modelValue', null)
}

async function capturar() {
  error.value      = ''
  capturando.value = true
  try {
    emit('update:modelValue', await capturarHuella({ dedo: dedo.value }))
  } catch (e) {
    error.value = e?.message ?? 'No se pudo capturar la huella.'
  } finally {
    capturando.value = false
  }
}
</script>

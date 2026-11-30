<template>
  <section class="flex flex-col gap-2 rounded-lg border border-slate-200 p-3" aria-label="Texto condicional">
    <div>
      <h3 class="text-xs font-semibold uppercase tracking-wide text-slate-500">Texto condicional</h3>
      <p class="mt-1 text-xs text-slate-500">
        Muestra un párrafo solo si un dato tiene valor (o solo si no lo tiene), por ejemplo la aclaración
        del acudiente cuando el estudiante es menor de edad.
      </p>
    </div>

    <SearchableSelect
      v-model="clave"
      :options="opciones"
      :disabled="!editable"
      placeholder="Elige el dato..."
      search-placeholder="Buscar dato..."
      size="sm"
      variant="outline"
    />

    <div class="flex gap-2">
      <button
        type="button"
        :disabled="!editable || !clave"
        class="flex-1 rounded-md bg-[#213360] px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#1a294d] focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
        title="Conserva el texto si el dato tiene valor"
        @click="emit('insertar', { clave, negado: false })"
      >
        Si tiene valor
      </button>
      <button
        type="button"
        :disabled="!editable || !clave"
        class="flex-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
        title="Conserva el texto si el dato está vacío (o es 0 o No)"
        @click="emit('insertar', { clave, negado: true })"
      >
        Si no tiene valor
      </button>
    </div>
    <p class="text-xs text-slate-400">
      Cuenta como sin valor: vacío, 0 y «No». Escribe el texto entre los marcadores
      <code v-pre class="rounded bg-slate-100 px-1">{{ si … }}</code> y
      <code v-pre class="rounded bg-slate-100 px-1">{{ /si }}</code>.
    </p>
  </section>
</template>

<script setup>
import { ref, computed } from 'vue'
import SearchableSelect from '@/components/forms/SearchableSelect.vue'

const props = defineProps({
  /** Catálogo de variables del tipo: solo las habilitadas se pueden evaluar. */
  variables: { type: Array, default: () => [] },
  editable:  { type: Boolean, default: true },
})
const emit = defineEmits(['insertar'])

const clave = ref('')

const opciones = computed(() =>
  props.variables
    .filter((v) => v.habilitada)
    .map((v) => ({ value: v.clave, label: v.label }))
    .sort((a, b) => a.label.localeCompare(b.label, 'es', { sensitivity: 'base' })),
)
</script>

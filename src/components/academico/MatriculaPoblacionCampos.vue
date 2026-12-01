<template>
  <!-- Datos que alimentan el informe de matriculados para entes de control -->
  <div class="space-y-3">
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <FormSelect
        v-model="situacionOcupacional"
        label="Situación ocupacional"
        placeholder="Seleccionar..."
        help="Ocupación según el informe a entes de control. La «Ocupación» en texto libre es el oficio."
        :options="situacionesOcupacionales"
        :error="errors.situacion_ocupacional?.[0]"
      />
      <FormSelect
        v-model="nivelSisben"
        label="Nivel del Sisbén"
        placeholder="Seleccionar..."
        help="Versión 2: niveles 1 a 3. Versión 3: rangos de puntaje."
        :options="nivelesSisben"
        :error="errors.nivel_sisben?.[0]"
      />
    </div>

    <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
      <label
        v-for="marca in MARCAS"
        :key="marca.campo"
        class="flex cursor-pointer items-center gap-2 rounded-lg border border-black/10 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
      >
        <input
          type="checkbox"
          class="size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          :checked="Boolean(modelValue[marca.campo])"
          @change="actualizar(marca.campo, $event.target.checked)"
        />
        {{ marca.label }}
      </label>
    </div>
  </div>
</template>

<script setup>
/**
 * Campos de la matrícula que pide el informe de matriculados: situación ocupacional,
 * nivel del Sisbén y las marcas de población. Sirve al wizard y a la edición de la matrícula.
 *
 * @emits update:modelValue  Copia del objeto con el campo modificado
 */
import { computed } from 'vue'
import FormSelect from '@/components/forms/FormSelect.vue'

const props = defineProps({
  /** Objeto con `situacion_ocupacional`, `nivel_sisben`, `desplazado`, `poblacion_frontera`, `cabeza_familia` y `reinsertado`. */
  modelValue: { type: Object, required: true },
  /** Opciones `[{ value, label }]` de `situaciones_ocupacionales` en `matriculas/filters`. */
  situacionesOcupacionales: { type: Array, default: () => [] },
  /** Opciones `[{ value, label }]` de `niveles_sisben` en `matriculas/filters`. */
  nivelesSisben: { type: Array, default: () => [] },
  errors: { type: Object, default: () => ({}) }
})
const emit = defineEmits(['update:modelValue'])

const MARCAS = [
  { campo: 'desplazado',         label: 'Desplazado' },
  { campo: 'poblacion_frontera', label: 'Población de frontera' },
  { campo: 'cabeza_familia',     label: 'Cabeza de familia' },
  { campo: 'reinsertado',        label: 'Reinsertado' }
]

function actualizar(campo, valor) {
  emit('update:modelValue', { ...props.modelValue, [campo]: valor })
}

const proxy = (campo) => computed({
  get: () => props.modelValue[campo],
  set: (valor) => actualizar(campo, valor)
})

const situacionOcupacional = proxy('situacion_ocupacional')
const nivelSisben          = proxy('nivel_sisben')
</script>

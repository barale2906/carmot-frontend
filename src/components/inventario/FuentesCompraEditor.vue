<template>
  <div class="flex flex-col gap-2">
    <div class="flex items-center justify-between">
      <span class="text-sm font-medium text-slate-900">{{ label }}</span>
      <button
        v-if="!disabled && modelValue.length < MAX_FUENTES_COMPRA"
        type="button"
        class="text-xs font-medium text-blue-600 hover:underline focus:outline-none"
        @click="agregar"
      >
        + Agregar lugar
      </button>
    </div>

    <p v-if="!modelValue.length" class="text-xs text-slate-400">Sin lugares de compra registrados.</p>

    <div v-for="(fuente, indice) in modelValue" :key="indice" class="flex items-start gap-2">
      <FormInput
        :model-value="fuente.lugar"
        placeholder="Lugar (Amazon, ferretería...)"
        class="w-2/5"
        :disabled="disabled"
        :error="errors[`${indice}.lugar`]"
        @update:model-value="actualizar(indice, 'lugar', $event)"
      />
      <FormInput
        :model-value="fuente.url"
        placeholder="https://... (opcional)"
        class="flex-1"
        :disabled="disabled"
        :error="errors[`${indice}.url`]"
        @update:model-value="actualizar(indice, 'url', $event)"
      />
      <button
        v-if="!disabled"
        type="button"
        class="mt-[2px] flex size-9 shrink-0 items-center justify-center rounded text-slate-400 hover:bg-red-100 hover:text-red-600 focus:outline-none focus:ring-2 focus:ring-red-500"
        :aria-label="`Quitar lugar de compra ${indice + 1}`"
        @click="quitar(indice)"
      >
        <NavIcon name="trash" class="size-4" />
      </button>
    </div>
  </div>
</template>

<script setup>
/**
 * Editor de los lugares de compra de un producto alterno (`fuentes_compra`: `[{ lugar, url? }]`, máx. 10).
 *
 * @emits update:modelValue  Nueva lista de lugares
 */
import FormInput from '@/components/forms/FormInput.vue'
import NavIcon   from '@/components/icons/NavIcon.vue'
import { MAX_FUENTES_COMPRA, fuenteVacia } from '@/utils/solicitudesCompra.js'

const props = defineProps({
  modelValue: { type: Array, default: () => [] },
  label:      { type: String, default: 'Lugares de compra' },
  disabled:   { type: Boolean, default: false },
  /** Errores por posición: `{ '0.url': 'mensaje' }`. */
  errors:     { type: Object, default: () => ({}) }
})
const emit = defineEmits(['update:modelValue'])

const agregar = () => emit('update:modelValue', [...props.modelValue, fuenteVacia()])
const quitar  = (indice) => emit('update:modelValue', props.modelValue.filter((_, i) => i !== indice))
const actualizar = (indice, campo, valor) =>
  emit('update:modelValue', props.modelValue.map((fuente, i) => (i === indice ? { ...fuente, [campo]: valor } : fuente)))
</script>

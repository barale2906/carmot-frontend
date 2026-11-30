<template>
  <ModalBase
    :model-value="modelValue"
    title="Quién firma el documento"
    description="Espacios de firma de esta versión. El estudiante, su acudiente o un firmante aprobado del instituto."
    size="xl"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="flex flex-col gap-4 pb-2">
      <p v-if="!editable" class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
        Solo las versiones En Proceso admiten cambios en quién firma. Clona la versión para modificarlos.
      </p>

      <p v-if="!lista.length" class="rounded-lg bg-slate-50 p-4 text-center text-sm text-slate-500">
        Sin espacios de firma. El documento se imprime sin firmas.
      </p>

      <fieldset
        v-for="(espacio, i) in lista"
        :key="espacio.id"
        :disabled="!editable"
        class="rounded-lg border border-slate-200 p-4"
      >
        <legend class="flex items-center gap-2 px-1 text-xs font-medium text-slate-500">
          <span class="rounded bg-slate-100 px-1.5 py-0.5 font-mono">{{ espacio.clave }}</span>
        </legend>
        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          <FormInput v-model="espacio.etiqueta" label="Quién firma" placeholder="Ej: Contratante, Representante legal" required />
          <FormSelect
            v-model="espacio.rol"
            label="Rol"
            :options="ROLES_FIRMA"
            :help="rolAyuda(espacio.rol)"
            required
            @change="onRolChange(espacio)"
          />
          <FormSelect
            v-if="espacio.rol === ROL_FIRMA.FUNCIONARIO"
            v-model="espacio.firmante_id"
            label="Firmante aprobado"
            placeholder="Elige al firmante..."
            :options="firmantesOpciones"
            :help="firmantesOpciones.length ? '' : 'No hay firmantes aprobados. Regístralos en Documentación → Firmantes.'"
            required
          />
          <label class="flex items-start gap-2 self-end pb-2 text-sm text-slate-700">
            <input v-model="espacio.con_huella" type="checkbox" class="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500" />
            <span>
              <span class="font-medium">Lleva huella</span>
              <span class="block text-xs text-slate-500">Se captura con el lector de huellas al matricular.</span>
            </span>
          </label>
        </div>
        <div v-if="editable" class="mt-3 flex justify-end">
          <button
            type="button"
            class="rounded-md px-2.5 py-1 text-xs font-medium text-red-700 transition-colors hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-500"
            @click="quitar(i)"
          >
            Quitar espacio
          </button>
        </div>
      </fieldset>

      <button
        v-if="editable"
        type="button"
        class="flex items-center gap-2 self-start rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
        @click="agregar"
      >
        <NavIcon name="plus" class="size-4" /> Agregar espacio de firma
      </button>

      <p v-if="error" class="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{{ error }}</p>
    </div>

    <template #footer>
      <button
        type="button"
        class="rounded-lg px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
        @click="emit('update:modelValue', false)"
      >
        {{ editable ? 'Cancelar' : 'Cerrar' }}
      </button>
      <button
        v-if="editable"
        type="button"
        :disabled="guardando"
        class="rounded-lg bg-[#213360] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1a294d] focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
        @click="emit('guardar', lista.map(({ id, ...espacio }) => espacio))"
      >
        {{ guardando ? 'Guardando...' : 'Guardar espacios' }}
      </button>
    </template>
  </ModalBase>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { ROL_FIRMA, ROLES_FIRMA, siguienteClaveFirma } from '@/utils/firmas.js'
import ModalBase  from '@/components/ModalBase.vue'
import FormInput  from '@/components/forms/FormInput.vue'
import FormSelect from '@/components/forms/FormSelect.vue'
import NavIcon    from '@/components/icons/NavIcon.vue'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  /** Espacios actuales de la versión (`GET /plantillas/{id}/firmas`). */
  firmas:     { type: Array, default: () => [] },
  /** Firmantes aprobados que se pueden elegir en un espacio de funcionario. */
  firmantes:  { type: Array, default: () => [] },
  editable:   { type: Boolean, default: true },
  guardando:  { type: Boolean, default: false },
  error:      { type: String, default: '' },
})
const emit = defineEmits(['update:modelValue', 'guardar'])

// Copia de trabajo con un id local para que Vue no confunda filas al quitar una del medio.
const lista = ref([])
let secuencia = 0

const nuevoId = () => `espacio-${++secuencia}`

watch(() => props.modelValue, (abierto) => {
  if (!abierto) return
  lista.value = props.firmas.map((f) => ({
    id:          nuevoId(),
    clave:       f.clave,
    etiqueta:    f.etiqueta,
    rol:         f.rol,
    con_huella:  !!f.con_huella,
    // FormSelect trabaja con texto; se convierte a número al enviar.
    firmante_id: f.firmante_id ? String(f.firmante_id) : '',
  }))
})

const firmantesOpciones = computed(() => {
  const opciones = props.firmantes.map((f) => ({ value: String(f.id), label: `${f.nombre} · ${f.cargo}` }))
  // Un firmante que ya no está aprobado sigue elegido hasta que se cambie: se muestra para no ocultarlo.
  for (const f of props.firmas) {
    if (f.firmante && !opciones.some((o) => o.value === String(f.firmante.id))) {
      opciones.push({ value: String(f.firmante.id), label: `${f.firmante.nombre} · ${f.firmante.cargo} (${f.firmante.status_text ?? 'no aprobado'})` })
    }
  }
  return opciones
})

const rolAyuda = (rol) => ROLES_FIRMA.find((r) => r.value === rol)?.ayuda ?? ''

function agregar() {
  lista.value.push({
    id: nuevoId(),
    clave: siguienteClaveFirma(lista.value),
    etiqueta: '',
    rol: ROL_FIRMA.CONTRATANTE,
    con_huella: false,
    firmante_id: '',
  })
}

function quitar(indice) {
  lista.value.splice(indice, 1)
}

function onRolChange(espacio) {
  if (espacio.rol !== ROL_FIRMA.FUNCIONARIO) espacio.firmante_id = ''
}
</script>

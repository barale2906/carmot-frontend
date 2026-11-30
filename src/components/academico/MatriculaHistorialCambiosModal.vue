<template>
  <ModalBase
    :model-value="modelValue"
    size="xl"
    title="Historial de cambios"
    :description="matricula ? `${matricula.estudiante?.name ?? 'Estudiante'} · ${matricula.curso?.nombre ?? ''}` : ''"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="flex flex-col gap-4 pb-2">
      <p class="rounded-lg bg-blue-50 p-3 text-xs text-blue-800">
        Los documentos de la matrícula muestran los datos como estaban el día de la matrícula: las
        correcciones posteriores quedan aquí, pero no cambian un documento ya firmado. Los cambios de
        estado académico y de estado de la matrícula tienen su propio historial.
      </p>

      <div class="w-full sm:w-64">
        <FormSelect
          v-model="campo"
          label="Campo:"
          placeholder="Todos"
          :options="campoOpciones"
          @change="cargar(1)"
        />
      </div>

      <div v-if="cargando" class="py-10 text-center text-sm text-slate-500">Cargando historial...</div>
      <p v-else-if="error" class="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{{ error }}</p>
      <p v-else-if="!cambios.length" class="rounded-lg bg-slate-50 p-4 text-center text-sm text-slate-500">
        {{ campo ? 'Sin cambios en ese campo.' : 'Esta matrícula no tiene cambios registrados. El historial empieza desde la puesta en marcha del módulo.' }}
      </p>

      <div v-else class="overflow-x-auto rounded-lg border border-slate-200">
        <table class="min-w-full divide-y divide-slate-200 text-sm">
          <thead class="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th class="px-3 py-2">Fecha</th>
              <th class="px-3 py-2">Campo</th>
              <th class="px-3 py-2">Antes</th>
              <th class="px-3 py-2">Después</th>
              <th class="px-3 py-2">Motivo</th>
              <th class="px-3 py-2">Usuario</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr v-for="cambio in cambios" :key="cambio.id" class="align-top">
              <td class="whitespace-nowrap px-3 py-2 text-slate-600">{{ fechaHoraLocal(cambio.created_at) }}</td>
              <td class="px-3 py-2 font-medium text-slate-900">{{ etiquetaCampoCambio(cambio.campo) }}</td>
              <td class="max-w-[14rem] break-words px-3 py-2 text-slate-600">{{ valorCambio(cambio.valor_anterior) }}</td>
              <td class="max-w-[14rem] break-words px-3 py-2 text-slate-900">{{ valorCambio(cambio.valor_nuevo) }}</td>
              <td class="px-3 py-2 text-slate-600">{{ cambio.motivo || '—' }}</td>
              <td class="whitespace-nowrap px-3 py-2 text-slate-600">{{ cambio.usuario?.name ?? '—' }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="meta && meta.last_page > 1" class="flex items-center justify-between text-sm text-slate-500">
        <span>Página {{ meta.current_page }} de {{ meta.last_page }} · {{ meta.total }} cambios</span>
        <div class="flex gap-2">
          <button
            type="button"
            :disabled="cargando || meta.current_page <= 1"
            class="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
            @click="cargar(meta.current_page - 1)"
          >Anterior</button>
          <button
            type="button"
            :disabled="cargando || meta.current_page >= meta.last_page"
            class="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
            @click="cargar(meta.current_page + 1)"
          >Siguiente</button>
        </div>
      </div>
    </div>

    <template #footer>
      <button
        type="button"
        class="rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
        @click="emit('update:modelValue', false)"
      >
        Cerrar
      </button>
    </template>
  </ModalBase>
</template>

<script setup>
/**
 * Historial de cambios de los datos de una matrícula (`GET /matriculas/{id}/historial-cambios`),
 * del más reciente al más antiguo y paginado, con filtro por campo.
 * Permiso del endpoint: aca_matriculas.
 */
import { ref, computed, watch } from 'vue'
import matriculaService from '@/services/matriculaService.js'
import { fechaHoraLocal } from '@/utils/documentacion.js'
import { etiquetaCampoCambio, valorCambio, camposDelHistorial } from '@/utils/historialCambios.js'
import ModalBase  from '@/components/ModalBase.vue'
import FormSelect from '@/components/forms/FormSelect.vue'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  /** Matrícula del listado (MatriculaResource). */
  matricula:  { type: Object,  default: null }
})
const emit = defineEmits(['update:modelValue'])

const POR_PAGINA = 15

const cambios  = ref([])
const meta     = ref(null)
const campo    = ref('')
const cargando = ref(false)
const error    = ref('')

// El filtro se arma con los campos que ya se vieron: la API no expone un catálogo de campos.
const camposVistos = ref([])
const campoOpciones = computed(() => [
  { value: '', label: 'Todos' },
  ...camposVistos.value.map((c) => ({ value: c, label: etiquetaCampoCambio(c) }))
])

async function cargar(page = 1) {
  if (!props.matricula?.id) return
  cargando.value = true
  error.value    = ''
  try {
    const params = { page, per_page: POR_PAGINA }
    if (campo.value) params.campo = campo.value
    const res = await matriculaService.getHistorialCambios(props.matricula.id, params)
    cambios.value = res.data ?? []
    meta.value    = res.meta ?? null
    camposVistos.value = [...new Set([...camposVistos.value, ...camposDelHistorial(cambios.value)])]
  } catch (e) {
    cambios.value = []
    meta.value    = null
    error.value   = e?.response?.status === 403
      ? 'No tienes permiso para ver el historial de cambios.'
      : (e?.response?.data?.message ?? 'No se pudo cargar el historial de cambios.')
  } finally {
    cargando.value = false
  }
}

watch(() => props.modelValue, (abierto) => {
  if (!abierto) return
  campo.value        = ''
  camposVistos.value = []
  cargar(1)
})
</script>

<template>
  <ModalBase
    :model-value="modelValue"
    size="lg"
    title="Nuevo traslado"
    description="Busca al estudiante y elige la matrícula que se va a trasladar."
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="flex flex-col gap-4 pb-2">
      <!-- Paso 1: estudiante (por nombre o documento) -->
      <div v-if="estudiante" class="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2">
        <div>
          <p class="font-medium text-slate-900">{{ estudiante.name }}</p>
          <p class="text-xs text-slate-500">{{ estudiante.documento ?? estudiante.email ?? '' }}</p>
        </div>
        <button type="button" class="text-xs font-medium text-slate-600 underline focus:outline-none focus:ring-2 focus:ring-blue-500" @click="cambiarEstudiante">
          Cambiar
        </button>
      </div>
      <template v-else>
        <FormInputSearch
          ref="buscadorRef"
          v-model="busqueda"
          label="Estudiante"
          placeholder="Nombre o documento..."
          required
          span="full"
          autocomplete="off"
          role="combobox"
          aria-expanded="true"
          :aria-controls="idLista"
          :aria-activedescendant="resultados.length ? idOpcion(indiceActivo) : undefined"
          @keydown="alPresionarTecla"
        />
        <p v-if="buscando" class="text-xs text-slate-500">Buscando...</p>
        <ul
          v-else-if="resultados.length"
          :id="idLista"
          class="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200"
          role="listbox"
          aria-label="Estudiantes encontrados"
        >
          <li
            v-for="(e, i) in resultados"
            :id="idOpcion(i)"
            :key="e.id"
            role="option"
            :aria-selected="i === indiceActivo"
          >
            <button
              type="button"
              tabindex="-1"
              class="flex w-full items-center justify-between px-4 py-2 text-left text-sm focus:outline-none"
              :class="i === indiceActivo ? 'bg-blue-50 ring-2 ring-inset ring-blue-500' : 'hover:bg-slate-50'"
              @mousemove="indiceActivo = i"
              @click="elegirEstudiante(e)"
            >
              <span class="font-medium text-slate-900">{{ e.name }}</span>
              <span class="text-xs text-slate-500">{{ e.documento ?? '' }}</span>
            </button>
          </li>
        </ul>
        <p v-else-if="busqueda.trim().length >= MINIMO" class="text-xs text-slate-500">Ningún estudiante coincide.</p>
        <p v-else class="text-sm text-slate-400">Escribe al menos 2 letras del nombre o del documento.</p>
      </template>

      <!-- Paso 2: matrículas del estudiante que se pueden trasladar -->
      <template v-if="estudiante">
        <p v-if="cargandoMatriculas" class="text-sm text-slate-500">Cargando matrículas...</p>
        <p v-else-if="error" role="alert" class="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{{ error }}</p>
        <p v-else-if="!matriculas.length" class="rounded-lg bg-slate-50 p-3 text-sm text-slate-500">
          El estudiante no tiene matrículas vigentes que se puedan trasladar (deben estar activas, aplazadas o pendientes por iniciar).
        </p>
        <ul v-else class="divide-y divide-slate-100 rounded-lg border border-slate-200" aria-label="Matrículas del estudiante">
          <li v-for="matricula in matriculas" :key="matricula.id" class="flex items-center justify-between gap-3 px-4 py-3 text-sm">
            <span>
              <span class="block font-medium text-slate-900">{{ matricula.curso?.nombre ?? '—' }}</span>
              <span class="block text-slate-600">{{ matricula.ciclo?.nombre ?? '—' }}</span>
              <span class="mt-0.5 inline-flex rounded-full px-2 py-0.5 text-xs font-medium" :class="claseEstadoAcademico(matricula.estado_academico)">
                {{ matricula.estado_academico_texto ?? '—' }}
              </span>
            </span>
            <button
              type="button"
              class="shrink-0 rounded-lg bg-[#213360] px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-[#1a294d] focus:outline-none focus:ring-2 focus:ring-blue-500"
              @click="emit('seleccionada', matricula)"
            >
              Trasladar
            </button>
          </li>
        </ul>
      </template>
    </div>

    <template #footer>
      <button
        type="button"
        class="rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
        @click="emit('update:modelValue', false)"
      >
        Cancelar
      </button>
    </template>
  </ModalBase>
</template>

<script setup>
import { ref, watch, nextTick, onBeforeUnmount } from 'vue'
import ModalBase       from '@/components/ModalBase.vue'
import FormInputSearch from '@/components/forms/FormInputSearch.vue'
import estudianteService from '@/services/estudianteService.js'
import matriculaService  from '@/services/matriculaService.js'
import { claseEstadoAcademico } from '@/utils/estadoAcademico.js'
import { puedeTrasladar } from '@/utils/traslados.js'
import { useNavegacionResultados } from '@/composables/useNavegacionResultados.js'

/**
 * Primer paso de un traslado iniciado desde el módulo de traslados: se busca al estudiante por
 * nombre o documento (igual que en reposiciones y cartera), se listan sus matrículas trasladables
 * y se avisa cuál se eligió (`seleccionada`) para abrir el modal del traslado.
 *
 * Teclado: con el foco en el buscador, ↑/↓ recorren los resultados (el primero queda resaltado)
 * y Enter elige el resaltado; con el mouse basta pasar sobre una fila y hacer clic.
 */
const props = defineProps({
  modelValue: { type: Boolean, default: false }
})
const emit = defineEmits(['update:modelValue', 'seleccionada'])

const MINIMO = 2
const ESPERA_MS = 350

const busqueda   = ref('')
const resultados = ref([])
const buscadorRef = ref(null)
const buscando   = ref(false)
const estudiante = ref(null)
const matriculas = ref([])
const cargandoMatriculas = ref(false)
const error      = ref('')

let temporizador = null
let consulta = 0

const { indiceActivo, idLista, idOpcion, alPresionarTecla } = useNavegacionResultados(resultados, elegirEstudiante)

async function buscarEstudiantes() {
  const texto = busqueda.value.trim()
  if (texto.length < MINIMO) {
    resultados.value = []
    return
  }
  const numero = ++consulta
  buscando.value = true
  try {
    const res = await estudianteService.buscar({ search: texto, per_page: 8 })
    // Una respuesta lenta de una búsqueda anterior no pisa a la más reciente
    if (numero === consulta) resultados.value = res.data ?? []
  } catch {
    if (numero === consulta) resultados.value = []
  } finally {
    if (numero === consulta) buscando.value = false
  }
}

watch(busqueda, () => {
  clearTimeout(temporizador)
  resultados.value = []
  temporizador = setTimeout(buscarEstudiantes, ESPERA_MS)
})

async function elegirEstudiante(e) {
  estudiante.value = e
  resultados.value = []
  error.value      = ''
  cargandoMatriculas.value = true
  try {
    const res = await matriculaService.getAll({ estudiante_id: e.id, per_page: 50 })
    matriculas.value = (res.data ?? []).filter(puedeTrasladar)
  } catch (err) {
    matriculas.value = []
    error.value = err?.response?.data?.message ?? 'No se pudieron cargar las matrículas del estudiante.'
  } finally {
    cargandoMatriculas.value = false
  }
}

function quitarEstudiante() {
  estudiante.value = null
  matriculas.value = []
  error.value      = ''
}

function enfocarBuscador() {
  nextTick(() => buscadorRef.value?.focus())
}

function cambiarEstudiante() {
  quitarEstudiante()
  enfocarBuscador()
}

watch(() => props.modelValue, (abierto) => {
  if (!abierto) return
  clearTimeout(temporizador)
  busqueda.value   = ''
  resultados.value = []
  quitarEstudiante()
  enfocarBuscador()
})

onBeforeUnmount(() => clearTimeout(temporizador))
</script>

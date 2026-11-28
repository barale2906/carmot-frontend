<template>
  <div class="flex flex-col gap-6">
    <section aria-labelledby="filtros-traslados" class="rounded-[14px] border border-black/10 bg-white p-6">
      <h2 id="filtros-traslados" class="sr-only">Filtros</h2>
      <div class="flex flex-wrap items-end gap-4">
        <FilterField size="select">
          <FormSelect v-model="filters.tipo" label="Tipo:" :options="opcionesTipo" @change="cargar(1)" />
        </FilterField>
        <FilterField size="select">
          <FormSelect v-model="filters.sede_id" label="Sede:" :options="opcionesSede" @change="cargar(1)" />
        </FilterField>
        <FilterField v-if="!soloNivelaciones" size="select">
          <FormSelect v-model="filters.nivelacion_pendiente" label="Nivelación:" :options="opcionesNivelacion" @change="cargar(1)" />
        </FilterField>
        <FilterField size="date">
          <FormInput v-model="filters.fecha_inicio" type="date" label="Desde:" @change="cargar(1)" />
        </FilterField>
        <FilterField size="date">
          <FormInput v-model="filters.fecha_fin" type="date" label="Hasta:" @change="cargar(1)" />
        </FilterField>
      </div>
    </section>

    <section aria-labelledby="listado-traslados">
      <div class="mb-4 flex flex-wrap items-start justify-between gap-4">
        <SectionHeader
          id="listado-traslados"
          :title="soloNivelaciones ? 'Nivelaciones pendientes' : 'Traslados de estudiantes'"
          :description="soloNivelaciones
            ? 'Estudiantes trasladados a quienes les faltan temas por dictar: define y registra cómo se nivelan.'
            : 'Cambios de programación, curso o sede de las matrículas, con lo que pasó en la cartera y la nivelación.'"
        />
        <button
          v-if="can('tra_trasladoCrear') && !soloNivelaciones"
          ref="botonNuevoRef"
          type="button"
          class="inline-flex items-center gap-2 rounded-lg bg-[#213360] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1a294d] focus:outline-none focus:ring-2 focus:ring-blue-500"
          @click="buscadorAbierto = true"
        >
          <NavIcon name="plus" class="size-4" />
          Nuevo traslado
        </button>
      </div>

      <div v-if="loading" class="flex items-center justify-center rounded-[14px] border border-black/10 bg-white py-16">
        <span class="text-sm text-slate-500">Cargando traslados...</span>
      </div>
      <div v-else-if="error" class="rounded-[14px] border border-red-200 bg-red-50 p-6 text-sm text-red-700">{{ error }}</div>
      <div v-else-if="!traslados.length" class="rounded-[14px] border border-black/10 bg-white py-12 text-center text-sm text-slate-400">
        {{ soloNivelaciones ? 'No hay nivelaciones pendientes.' : 'No hay traslados con los filtros seleccionados.' }}
      </div>

      <DataTable v-else :columns="columnas" :data="traslados" row-key="id" aria-label="Traslados de estudiantes" actions-first>
        <template #cell="{ column, row }">
          <span v-if="column.key === 'estudiante'" class="font-medium text-slate-900">{{ row.estudiante?.name ?? '—' }}</span>
          <span v-else-if="column.key === 'tipo'" class="inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium" :class="claseTipo(row.tipo)">{{ row.tipo_texto }}</span>
          <span v-else-if="column.key === 'fecha'">
            <span class="block">{{ fechaCorta(row.fecha) }}</span>
            <span class="block text-xs text-slate-500">{{ row.usuario?.name ?? '—' }}</span>
          </span>
          <span v-else-if="column.key === 'ruta'" class="text-slate-700">
            <span class="block">{{ ubicacion(row.origen) }}</span>
            <span class="block text-xs text-slate-400">→</span>
            <span class="block font-medium text-slate-900">{{ ubicacion(row.destino) }}</span>
          </span>
          <span v-else-if="column.key === 'cartera'" class="text-slate-700">
            <span v-if="row.financiero.saldo_nuevo > 0 || row.financiero.costo_traslado > 0">
              <span class="block">Saldo nuevo: ${{ formatMoney(row.financiero.saldo_nuevo) }}</span>
              <span v-if="row.financiero.costo_traslado > 0" class="block text-xs text-slate-500">Traslado: ${{ formatMoney(row.financiero.costo_traslado) }}</span>
            </span>
            <span v-else class="text-slate-400">Sin cambios</span>
          </span>
          <span v-else-if="column.key === 'nivelacion'" class="inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium" :class="estadoNivelacion(row).clase">
            {{ estadoNivelacion(row).texto }}
          </span>
        </template>
        <template #actions="{ row }">
          <button
            type="button"
            class="rounded p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            title="Ver detalle"
            @click="abrirDetalle(row)"
          >
            <NavIcon name="eye" class="size-4" />
          </button>
        </template>
      </DataTable>

      <div
        v-if="pagination.lastPage > 1"
        class="mt-4 flex items-center justify-between rounded-[14px] border border-black/10 bg-white px-6 py-3"
      >
        <p class="text-sm text-slate-500">
          Mostrando {{ pagination.from }}–{{ pagination.to }} de {{ pagination.total }} traslados
        </p>
        <div class="flex gap-2">
          <button
            type="button"
            :disabled="pagination.currentPage === 1"
            class="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 focus:outline-none focus:ring-2 focus:ring-blue-500"
            @click="cargar(pagination.currentPage - 1)"
          >
            Anterior
          </button>
          <button
            type="button"
            :disabled="pagination.currentPage === pagination.lastPage"
            class="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 focus:outline-none focus:ring-2 focus:ring-blue-500"
            @click="cargar(pagination.currentPage + 1)"
          >
            Siguiente
          </button>
        </div>
      </div>
    </section>

    <!-- Nuevo traslado: se busca la matrícula y luego se abre el modal del traslado -->
    <TrasladoMatriculaBuscador v-model="buscadorAbierto" @seleccionada="iniciarTraslado" />
    <TrasladoModal
      v-model="trasladoAbierto"
      :matricula="matriculaATrasladar"
      :sedes="sedes"
      :cursos="cursos"
      :puede-acordar-pago="can('tra_trasladoPagoAcordado')"
      @saved="cargar(1)"
    />

    <TrasladoDetalleModal
      v-model="detalleAbierto"
      :traslado="trasladoSeleccionado"
      :puede-resolver="can('tra_trasladoNivelacion')"
      @changed="cargar(pagination.currentPage)"
    />
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, nextTick, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import FilterField from '@/components/forms/FilterField.vue'
import FormSelect  from '@/components/forms/FormSelect.vue'
import FormInput   from '@/components/forms/FormInput.vue'
import NavIcon     from '@/components/icons/NavIcon.vue'
import SectionHeader from '@/components/activos/SectionHeader.vue'
import DataTable     from '@/components/activos/DataTable.vue'
import TrasladoDetalleModal from '@/components/traslados/TrasladoDetalleModal.vue'
import TrasladoMatriculaBuscador from '@/components/traslados/TrasladoMatriculaBuscador.vue'
import TrasladoModal from '@/components/traslados/TrasladoModal.vue'
import trasladoService from '@/services/trasladoService.js'
import sedeService     from '@/services/sedeService.js'
import matriculaService from '@/services/matriculaService.js'
import { usePermisos } from '@/composables/usePermisos.js'
import { fechaCorta } from '@/utils/crm.js'
import { formatMoney } from '@/utils/formatters.js'
import { TIPOS_TRASLADO, claseTipo, estadoNivelacion } from '@/utils/traslados.js'

const route = useRoute()
const { can, loadPermisos } = usePermisos()

/** La ruta de nivelaciones muestra solo los traslados con la nivelación pendiente. */
const soloNivelaciones = computed(() => route.meta?.nivelaciones === true)

const opcionesTipo = [{ value: '', label: 'Todos' }, ...TIPOS_TRASLADO]
const opcionesNivelacion = [
  { value: '',  label: 'Todas' },
  { value: '1', label: 'Pendiente' },
  { value: '0', label: 'Sin pendiente' }
]
const sedes  = ref([])
const cursos = ref([])
const opcionesSede = computed(() => [{ value: '', label: 'Todas' }, ...sedes.value.map((s) => ({ value: String(s.id), label: s.nombre }))])

const columnas = [
  { key: 'estudiante', label: 'Estudiante' },
  { key: 'tipo',       label: 'Tipo' },
  { key: 'fecha',      label: 'Fecha', icon: 'calendario' },
  { key: 'ruta',       label: 'Origen → destino', icon: 'location' },
  { key: 'cartera',    label: 'Cartera' },
  { key: 'nivelacion', label: 'Nivelación' }
]

const ubicacion = (lado) => [lado.sede.nombre, lado.curso.nombre, lado.ciclo.nombre].filter(Boolean).join(' · ')

// ─── Listado ──────────────────────────────────────────────────────────────────
const traslados  = ref([])
const loading    = ref(false)
const error      = ref('')
const pagination = reactive({ currentPage: 1, lastPage: 1, total: 0, from: 0, to: 0 })
const filters    = reactive({ tipo: '', sede_id: '', nivelacion_pendiente: '', fecha_inicio: '', fecha_fin: '' })

async function cargar(page = 1) {
  loading.value = true
  error.value   = ''
  try {
    const params = { page, per_page: 15 }
    for (const [clave, valor] of Object.entries(filters)) {
      if (valor !== '' && valor !== null) params[clave] = valor
    }
    if (soloNivelaciones.value) params.nivelacion_pendiente = 1
    const res = await trasladoService.listar(params)
    traslados.value = res.data ?? []
    if (res.meta) {
      pagination.currentPage = res.meta.current_page
      pagination.lastPage    = res.meta.last_page
      pagination.total       = res.meta.total
      pagination.from        = res.meta.from ?? 0
      pagination.to          = res.meta.to ?? 0
    }
  } catch (e) {
    error.value = e?.response?.data?.message ?? 'Error al cargar los traslados.'
  } finally {
    loading.value = false
  }
}

async function cargarSedes() {
  try {
    const res = await sedeService.getActivas()
    sedes.value = res.data ?? []
  } catch { /* sin catálogo el filtro de sede queda solo con "Todas" */ }
}

async function cargarCursos() {
  try {
    const res = await matriculaService.getFilters()
    cursos.value = res.data?.cursos ?? []
  } catch { /* sin catálogo el modal no puede ofrecer otros cursos */ }
}

// ─── Nuevo traslado ───────────────────────────────────────────────────────────
const buscadorAbierto     = ref(false)
const trasladoAbierto     = ref(false)
const matriculaATrasladar = ref(null)
const botonNuevoRef       = ref(null)

function iniciarTraslado(matricula) {
  matriculaATrasladar.value = matricula
  buscadorAbierto.value = false
  trasladoAbierto.value = true
}

// Si el buscador se cierra sin elegir matrícula, el foco vuelve al botón que lo abrió
watch(buscadorAbierto, (abierto) => {
  if (!abierto && !trasladoAbierto.value) nextTick(() => botonNuevoRef.value?.focus())
})

// ─── Detalle ──────────────────────────────────────────────────────────────────
const trasladoSeleccionado = ref(null)
const detalleAbierto = ref(false)

function abrirDetalle(row) {
  trasladoSeleccionado.value = row
  detalleAbierto.value = true
}

// Traslados y nivelaciones pendientes comparten la vista: al pasar de una a otra se vuelve a consultar
watch(soloNivelaciones, () => cargar(1))

onMounted(() => {
  loadPermisos().catch(() => {})
  cargarSedes()
  cargarCursos()
  cargar(1)
})
</script>

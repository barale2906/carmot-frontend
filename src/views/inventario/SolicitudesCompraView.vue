<template>
  <div class="flex flex-col gap-6">

    <!-- Filtros y acciones -->
    <section aria-labelledby="filtros-solicitudes-heading" class="rounded-[14px] border border-black/10 bg-white p-6">
      <h2 id="filtros-solicitudes-heading" class="sr-only">Filtros y acciones</h2>
      <div class="flex flex-wrap items-end gap-4">
        <div class="w-full sm:w-[160px]">
          <FormSelect v-model="filters.status" label="Estado:" :options="estadoOpciones" />
        </div>
        <div class="w-full sm:w-[180px]">
          <FormSelect v-model="filters.sede_id" label="Sede:" :options="[{ value: '', label: 'Todas las sedes' }, ...sedesOpciones]" />
        </div>
        <div class="w-full sm:w-[200px]">
          <FormSelect v-model="filters.curso_id" label="Programa:" :options="[{ value: '', label: 'Todos los programas' }, ...cursosOpciones]" />
        </div>
        <div class="w-full sm:w-[160px]">
          <FormInput v-model="filters.fecha_desde" label="Desde:" type="date" />
        </div>
        <div class="w-full sm:w-[160px]">
          <FormInput v-model="filters.fecha_hasta" label="Hasta:" type="date" :min="filters.fecha_desde" />
        </div>
        <div class="flex w-full items-end gap-2 sm:ml-auto sm:w-auto">
          <button
            v-if="hayFiltros"
            type="button"
            class="h-9 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
            @click="limpiarFiltros"
          >
            Limpiar filtros
          </button>
          <router-link
            v-if="can('inv_solicitudesCrear')"
            to="/inventario/solicitudes-compra/nueva"
            class="flex h-9 items-center gap-2 rounded-lg bg-[#213360] px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1a294d] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
          >
            <NavIcon name="plus" class="size-4" /> Nueva solicitud
          </router-link>
        </div>
      </div>
    </section>

    <!-- Bandeja -->
    <section aria-labelledby="listado-solicitudes-heading">
      <SectionHeader
        id="listado-solicitudes-heading"
        :title="puedeAprobar ? 'Solicitudes de compra' : 'Mis solicitudes'"
        :description="puedeAprobar
          ? 'Solicitudes radicadas por los instructores, más tus borradores. Abre una para decidir sus elementos.'
          : 'Elementos que pediste para tus clases y el estado de cada solicitud.'"
        class="mb-4"
      />

      <div v-if="loading" class="flex items-center justify-center rounded-[14px] border border-black/10 bg-white py-16">
        <span class="text-sm text-slate-500">Cargando solicitudes...</span>
      </div>
      <div v-else-if="error" class="rounded-[14px] border border-red-200 bg-red-50 p-6">
        <p class="text-sm text-red-700">{{ error }}</p>
        <button type="button" class="mt-3 text-sm font-medium text-red-700 underline" @click="cargar(1)">Reintentar</button>
      </div>
      <div v-else-if="!solicitudes.length" class="rounded-[14px] border border-black/10 bg-white py-16 text-center text-sm text-slate-400">
        {{ hayFiltros ? 'No se encontraron solicitudes con esos filtros.' : 'Aún no hay solicitudes de compra.' }}
      </div>

      <DataTable v-else :columns="columnas" :data="solicitudes" row-key="id" aria-label="Listado de solicitudes de compra" actions-first>
        <template #cell="{ column, value, row }">
          <template v-if="column.key === 'id'">
            <code class="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-mono text-slate-700">#{{ value }}</code>
          </template>
          <template v-else-if="column.key === 'fecha_solicitud'">{{ formatFecha(value) }}</template>
          <template v-else-if="column.key === 'sede'">{{ row.sede?.nombre ?? '—' }}</template>
          <template v-else-if="column.key === 'curso'">{{ row.curso?.nombre ?? '—' }}</template>
          <template v-else-if="column.key === 'solicitante'">{{ row.solicitante?.nombre ?? '—' }}</template>
          <template v-else-if="column.key === 'status'">
            <StatusBadge :label="estadoSolicitud(row.status).label" :variant="estadoSolicitud(row.status).variant" />
          </template>
          <template v-else>{{ value ?? '—' }}</template>
        </template>
        <template #actions="{ row }">
          <router-link
            :to="`/inventario/solicitudes-compra/${row.id}`"
            class="inline-flex rounded p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            title="Ver detalle"
          >
            <NavIcon name="eye" class="size-4" />
          </router-link>
          <router-link
            v-if="row.status === 'borrador' && can('inv_solicitudesCrear')"
            :to="`/inventario/solicitudes-compra/${row.id}/editar`"
            class="inline-flex rounded p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            title="Editar borrador"
          >
            <NavIcon name="edit" class="size-4" />
          </router-link>
        </template>
      </DataTable>

      <div v-if="pagination.lastPage > 1" class="mt-4 flex items-center justify-between rounded-[14px] border border-black/10 bg-white px-6 py-3">
        <p class="text-sm text-slate-500">Mostrando {{ pagination.from }}–{{ pagination.to }} de {{ pagination.total }}</p>
        <div class="flex gap-2">
          <button type="button" :disabled="pagination.currentPage === 1" class="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 focus:outline-none focus:ring-2 focus:ring-blue-500" @click="irAPagina(pagination.currentPage - 1)">Anterior</button>
          <button type="button" :disabled="pagination.currentPage === pagination.lastPage" class="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 focus:outline-none focus:ring-2 focus:ring-blue-500" @click="irAPagina(pagination.currentPage + 1)">Siguiente</button>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue'

import DataTable     from '@/components/activos/DataTable.vue'
import SectionHeader from '@/components/activos/SectionHeader.vue'
import StatusBadge   from '@/components/activos/StatusBadge.vue'
import NavIcon       from '@/components/icons/NavIcon.vue'
import FormInput     from '@/components/forms/FormInput.vue'
import FormSelect    from '@/components/forms/FormSelect.vue'

import invSolicitudCompraService from '@/services/invSolicitudCompraService.js'
import sedeService   from '@/services/sedeService.js'
import cursoService  from '@/services/cursoService.js'
import { usePermisos } from '@/composables/usePermisos.js'
import { ESTADOS_SOLICITUD, estadoSolicitud } from '@/utils/solicitudesCompra.js'

const { can, loadPermisos } = usePermisos()
const puedeAprobar = computed(() => can('inv_solicitudesAprobar'))

const solicitudes = ref([])
const loading = ref(false)
const error   = ref('')
const pagination = reactive({ currentPage: 1, lastPage: 1, total: 0, from: 0, to: 0 })
const filters = reactive({ status: '', sede_id: '', curso_id: '', fecha_desde: '', fecha_hasta: '' })

const estados = ref(Object.keys(ESTADOS_SOLICITUD))
const sedes   = ref([])
const cursos  = ref([])

const columnas = [
  { key: 'id',              label: '#' },
  { key: 'fecha_solicitud', label: 'Fecha' },
  { key: 'sede',            label: 'Sede' },
  { key: 'curso',           label: 'Programa' },
  { key: 'solicitante',     label: 'Instructor' },
  { key: 'items_count',     label: 'Elementos' },
  { key: 'status',          label: 'Estado' }
]

const estadoOpciones = computed(() => [
  { value: '', label: 'Todos' },
  ...estados.value.map(estado => ({ value: estado, label: estadoSolicitud(estado).label }))
])
const sedesOpciones  = computed(() => sedes.value.map(s => ({ value: String(s.id), label: s.nombre })))
const cursosOpciones = computed(() => cursos.value.map(c => ({ value: String(c.id), label: c.nombre })))

const hayFiltros = computed(() => Object.values(filters).some(Boolean))

const formatFecha = (fecha) => {
  if (!fecha) return '—'
  const [y, m, d] = String(fecha).slice(0, 10).split('-')
  return `${d}/${m}/${y}`
}

async function cargar(page = 1) {
  loading.value = true
  error.value = ''
  try {
    const params = { page, per_page: 15 }
    Object.entries(filters).forEach(([campo, valor]) => { if (valor) params[campo] = valor })
    const res = await invSolicitudCompraService.getAll(params)
    solicitudes.value = res.data ?? []
    if (res.meta) {
      Object.assign(pagination, {
        currentPage: res.meta.current_page, lastPage: res.meta.last_page,
        total: res.meta.total, from: res.meta.from ?? 0, to: res.meta.to ?? 0
      })
    }
  } catch (e) {
    error.value = e?.response?.data?.message ?? 'No se pudieron cargar las solicitudes.'
  } finally {
    loading.value = false
  }
}

const irAPagina = (pagina) => { if (pagina >= 1 && pagina <= pagination.lastPage) cargar(pagina) }
const limpiarFiltros = () => Object.keys(filters).forEach(campo => { filters[campo] = '' })

async function cargarCatalogos() {
  const [filtrosRes, sedesRes, cursosRes] = await Promise.allSettled([
    invSolicitudCompraService.getFilters(),
    sedeService.getActivas(),
    cursoService.getAll({ per_page: 200, sort_by: 'nombre', sort_direction: 'asc', status: 1 })
  ])
  if (filtrosRes.status === 'fulfilled' && filtrosRes.value?.data?.estados?.length) estados.value = filtrosRes.value.data.estados
  if (sedesRes.status === 'fulfilled') sedes.value = sedesRes.value?.data ?? []
  if (cursosRes.status === 'fulfilled') cursos.value = cursosRes.value?.data ?? []
}

watch(filters, () => cargar(1))

onMounted(() => {
  loadPermisos()
  cargarCatalogos()
  cargar(1)
})
</script>

<template>
  <div class="flex flex-col gap-6">

    <!-- Filtros y acciones -->
    <section aria-labelledby="filtros-alternos-heading" class="rounded-[14px] border border-black/10 bg-white p-6">
      <h2 id="filtros-alternos-heading" class="sr-only">Filtros y acciones</h2>
      <div class="flex flex-wrap items-end gap-4">
        <FilterField size="search">
          <FormInputSearch v-model="filters.search" label="Buscar:" placeholder="Nombre o descripción..." @input="onSearchInput" />
        </FilterField>
        <div class="w-full sm:w-[170px]">
          <FormSelect v-model="filters.grupo" label="Clasificación:" :options="[{ value: '', label: 'Todas' }, ...gruposOpciones]" @change="cargar(1)" />
        </div>
        <div class="w-full sm:w-[150px]">
          <FormSelect v-model="filters.status" label="Estado:" :options="statusOptions" @change="cargar(1)" />
        </div>
        <div class="flex w-full items-end gap-2 sm:w-auto">
          <button v-if="canCrear" type="button" class="flex h-9 items-center gap-2 rounded-lg bg-[#213360] px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1a294d] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2" @click="abrirCrear">
            <NavIcon name="plus" class="size-4" /> Nuevo producto alterno
          </button>
          <button v-if="canInactivar" type="button" class="flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2" @click="abrirPapelera">
            <NavIcon name="trash" class="size-4" /> Papelera
          </button>
          <button type="button" class="flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2" @click="limpiarFiltros">Limpiar filtros</button>
        </div>
      </div>
    </section>

    <!-- Tabla -->
    <section aria-labelledby="listado-alternos-heading">
      <SectionHeader
        id="listado-alternos-heading"
        title="Productos alternos"
        description="Compras ocasionales que no pertenecen al catálogo de inventario. Se alimentan solos cuando un instructor registra un elemento nuevo."
        class="mb-4"
      />

      <div v-if="loading" class="flex items-center justify-center rounded-[14px] border border-black/10 bg-white py-16">
        <span class="text-sm text-slate-500">Cargando productos alternos...</span>
      </div>
      <div v-else-if="error" class="rounded-[14px] border border-red-200 bg-red-50 p-6">
        <p class="text-sm text-red-700">{{ error }}</p>
        <button type="button" class="mt-3 text-sm font-medium text-red-700 underline" @click="cargar(1)">Reintentar</button>
      </div>

      <DataTable v-else :columns="columnas" :data="productos" row-key="id" aria-label="Listado de productos alternos" actions-first>
        <template #cell="{ column, value, row }">
          <template v-if="column.key === 'nombre'">
            <p class="font-medium text-slate-900">{{ value }}</p>
            <p v-if="row.descripcion" class="text-xs text-slate-500">{{ row.descripcion }}</p>
          </template>
          <template v-else-if="column.key === 'grupo'">{{ etiquetaGrupo(value) }}</template>
          <template v-else-if="column.key === 'precio_estimado'">
            <span v-if="value" class="font-mono">$ {{ formatMoney(value) }}</span>
            <span v-else class="text-slate-400">—</span>
          </template>
          <template v-else-if="column.key === 'fuentes_compra'">
            <template v-if="value?.length">
              <template v-for="(fuente, indice) in value" :key="indice">
                <a v-if="fuente.url" :href="fuente.url" target="_blank" rel="noopener noreferrer" class="text-blue-600 hover:underline">{{ fuente.lugar }}</a>
                <span v-else>{{ fuente.lugar }}</span>
                <span v-if="indice < value.length - 1">, </span>
              </template>
            </template>
            <span v-else class="text-slate-400">—</span>
          </template>
          <template v-else-if="column.key === 'status'">
            <StatusBadge :label="row.status === 1 ? 'Activo' : 'Inactivo'" :variant="row.status === 1 ? 'activo' : 'inactivo'" />
          </template>
          <template v-else>{{ value ?? '—' }}</template>
        </template>
        <template #actions="{ row }">
          <button v-if="canEditar" type="button" class="rounded p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500" title="Editar" @click="abrirEditar(row)">
            <NavIcon name="edit" class="size-4" />
          </button>
          <button v-if="canInactivar" type="button" class="rounded p-1.5 text-slate-500 transition-colors hover:bg-red-100 hover:text-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 disabled:cursor-not-allowed disabled:opacity-40" title="Eliminar" :disabled="!!eliminando[row.id]" @click="eliminar(row)">
            <NavIcon name="trash" class="size-4" />
          </button>
        </template>
      </DataTable>

      <div v-if="pagination.lastPage > 1" class="mt-4 flex items-center justify-between rounded-[14px] border border-black/10 bg-white px-6 py-3">
        <p class="text-sm text-slate-500">Mostrando {{ pagination.from }}–{{ pagination.to }} de {{ pagination.total }}</p>
        <div class="flex gap-2">
          <button type="button" :disabled="pagination.currentPage === 1" class="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 focus:outline-none focus:ring-2 focus:ring-blue-500" @click="irAPagina(pagination.currentPage - 1)">Anterior</button>
          <button type="button" :disabled="pagination.currentPage === pagination.lastPage" class="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 focus:outline-none focus:ring-2 focus:ring-blue-500" @click="irAPagina(pagination.currentPage + 1)">Siguiente</button>
        </div>
      </div>
      <div v-if="actionError" class="mt-3 flex items-start gap-3 rounded-[14px] border border-red-200 bg-red-50 p-4">
        <p class="text-sm text-red-700">{{ actionError }}</p>
        <button type="button" class="ml-auto text-sm font-medium text-red-700 underline" @click="actionError = ''">Cerrar</button>
      </div>
    </section>

    <!-- Modal: crear / editar -->
    <ModalBase v-model="showForm" :title="editando ? 'Editar producto alterno' : 'Nuevo producto alterno'" description="Producto de compra ocasional, fuera del catálogo de inventario" size="lg">
      <form class="flex flex-col gap-4 pb-2" @submit.prevent="guardar">
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormInput v-model="form.nombre" label="Nombre" placeholder="Ej: Punta lógica AUTEL PS100" maxlength="255" required :error="formErrors.nombre?.[0]" />
          <FormSelect v-model="form.grupo" label="Clasificación" placeholder="Seleccionar..." :options="gruposOpciones" required :error="formErrors.grupo?.[0]" />
          <FormInput v-model="form.precio_estimado" label="Precio estimado" type="number" min="0" step="0.01" :error="formErrors.precio_estimado?.[0]" />
          <FormSelect v-model="form.status" label="Estado" :options="statusFormOptions" :error="formErrors.status?.[0]" />
        </div>
        <FormTextarea v-model="form.descripcion" label="Descripción" :rows="2" placeholder="Características, referencia, marca..." />
        <FuentesCompraEditor v-model="form.fuentes_compra" :errors="erroresFuentes" />
        <div v-if="formError" class="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">{{ formError }}</div>
      </form>
      <template #footer>
        <button type="button" class="rounded-lg px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500" @click="showForm = false">Cancelar</button>
        <button type="button" :disabled="saving" class="rounded-lg bg-[#213360] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1a294d] focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50" @click="guardar">
          {{ saving ? 'Guardando...' : (editando ? 'Guardar cambios' : 'Crear producto') }}
        </button>
      </template>
    </ModalBase>

    <!-- Modal: papelera -->
    <ModalBase v-model="showTrashed" title="Papelera de productos alternos" description="Productos eliminados. Las solicitudes que ya los usan conservan su referencia.">
      <div v-if="trashedLoading" class="flex items-center justify-center py-8"><span class="text-sm text-slate-500">Cargando...</span></div>
      <div v-else-if="!trashedItems.length" class="py-6 text-center text-sm text-slate-400">No hay productos alternos eliminados.</div>
      <ul v-else class="divide-y divide-slate-100">
        <li v-for="item in trashedItems" :key="item.id" class="flex items-center justify-between gap-3 py-3">
          <div>
            <p class="text-sm font-medium text-slate-900">{{ item.nombre }}</p>
            <p class="text-xs text-slate-400">{{ etiquetaGrupo(item.grupo) }}</p>
          </div>
          <div class="flex shrink-0 gap-2">
            <button type="button" :disabled="restaurandoId === item.id" class="rounded-lg bg-green-100 px-2.5 py-1.5 text-xs font-medium text-green-800 transition-colors hover:bg-green-200 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-green-500" @click="restaurar(item)">Restaurar</button>
            <button type="button" :disabled="eliminandoDefinitivoId === item.id" class="rounded-lg bg-red-100 px-2.5 py-1.5 text-xs font-medium text-red-800 transition-colors hover:bg-red-200 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-red-500" @click="eliminarDefinitivo(item)">Eliminar definitivo</button>
          </div>
        </li>
      </ul>
      <template #footer>
        <button type="button" class="rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500" @click="showTrashed = false">Cerrar</button>
      </template>
    </ModalBase>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'

import FilterField     from '@/components/forms/FilterField.vue'
import FormInputSearch from '@/components/forms/FormInputSearch.vue'
import FormInput       from '@/components/forms/FormInput.vue'
import FormSelect      from '@/components/forms/FormSelect.vue'
import FormTextarea    from '@/components/forms/FormTextarea.vue'
import ModalBase       from '@/components/ModalBase.vue'
import NavIcon         from '@/components/icons/NavIcon.vue'
import SectionHeader   from '@/components/activos/SectionHeader.vue'
import DataTable       from '@/components/activos/DataTable.vue'
import StatusBadge     from '@/components/activos/StatusBadge.vue'
import FuentesCompraEditor from '@/components/inventario/FuentesCompraEditor.vue'

import invProductoAlternoService from '@/services/invProductoAlternoService.js'
import invSolicitudCompraService from '@/services/invSolicitudCompraService.js'
import { usePermisos }     from '@/composables/usePermisos.js'
import { useConfirm }      from '@/composables/useConfirm.js'
import { useNotification } from '@/composables/useNotification.js'
import { GRUPOS, etiquetaGrupo, limpiarFuentes } from '@/utils/solicitudesCompra.js'
import { formatMoney } from '@/utils/formatters.js'

const { confirm } = useConfirm()
const { success: notifySuccess } = useNotification()
const { can, loadPermisos } = usePermisos()

const canCrear     = computed(() => can('inv_productosAlternosCrear'))
const canEditar    = computed(() => can('inv_productosAlternosEditar'))
const canInactivar = computed(() => can('inv_productosAlternosInactivar'))

const productos   = ref([])
const loading     = ref(false)
const error       = ref('')
const actionError = ref('')
const eliminando  = ref({})
const pagination  = reactive({ currentPage: 1, lastPage: 1, total: 0, from: 0, to: 0 })
const filters     = reactive({ search: '', grupo: '', status: '' })

const grupos = ref(Object.keys(GRUPOS))
const gruposOpciones = computed(() => grupos.value.map(grupo => ({ value: grupo, label: etiquetaGrupo(grupo) })))

const columnas = [
  { key: 'nombre',          label: 'Producto' },
  { key: 'grupo',           label: 'Clasificación' },
  { key: 'precio_estimado', label: 'Precio estimado' },
  { key: 'fuentes_compra',  label: 'Lugares de compra' },
  { key: 'status',          label: 'Estado' }
]
const statusOptions     = [{ value: '', label: 'Todos' }, { value: '1', label: 'Activo' }, { value: '0', label: 'Inactivo' }]
const statusFormOptions = [{ value: 1, label: 'Activo' }, { value: 0, label: 'Inactivo' }]

async function cargar(page = 1) {
  loading.value = true
  error.value = ''
  try {
    const params = { page, per_page: 15 }
    if (filters.search) params.search = filters.search
    if (filters.grupo) params.grupo = filters.grupo
    if (filters.status !== '') params.status = filters.status
    const res = await invProductoAlternoService.getAll(params)
    productos.value = res.data ?? []
    if (res.meta) {
      Object.assign(pagination, {
        currentPage: res.meta.current_page, lastPage: res.meta.last_page,
        total: res.meta.total, from: res.meta.from ?? 0, to: res.meta.to ?? 0
      })
    }
  } catch (e) {
    error.value = e?.response?.data?.message ?? 'No se pudieron cargar los productos alternos.'
  } finally {
    loading.value = false
  }
}

let searchTimer = null
const onSearchInput = () => { clearTimeout(searchTimer); searchTimer = setTimeout(() => cargar(1), 400) }
const irAPagina = (pagina) => { if (pagina >= 1 && pagina <= pagination.lastPage) cargar(pagina) }
function limpiarFiltros() {
  Object.assign(filters, { search: '', grupo: '', status: '' })
  cargar(1)
}

// ─── Crear / editar ───────────────────────────────────────────────────────────
const showForm   = ref(false)
const editando   = ref(null)
const saving     = ref(false)
const formError  = ref('')
const formErrors = ref({})
const FORM_VACIO = () => ({ nombre: '', grupo: '', descripcion: '', precio_estimado: '', fuentes_compra: [], status: 1 })
const form = reactive(FORM_VACIO())

/** `fuentes_compra.M.url` del backend → `M.url` del editor. */
const erroresFuentes = computed(() =>
  Object.fromEntries(
    Object.entries(formErrors.value)
      .filter(([clave]) => clave.startsWith('fuentes_compra.'))
      .map(([clave, mensajes]) => [clave.replace('fuentes_compra.', ''), mensajes[0]])
  )
)

function abrirCrear() {
  editando.value = null
  Object.assign(form, FORM_VACIO())
  formError.value = ''
  formErrors.value = {}
  showForm.value = true
}

function abrirEditar(fila) {
  editando.value = fila
  Object.assign(form, {
    nombre: fila.nombre ?? '',
    grupo: fila.grupo ?? '',
    descripcion: fila.descripcion ?? '',
    precio_estimado: fila.precio_estimado ?? '',
    fuentes_compra: (fila.fuentes_compra ?? []).map(({ lugar, url }) => ({ lugar, url: url ?? '' })),
    status: fila.status ?? 1
  })
  formError.value = ''
  formErrors.value = {}
  showForm.value = true
}

async function guardar() {
  formError.value = ''
  formErrors.value = {}
  saving.value = true
  const payload = {
    nombre: form.nombre.trim(),
    grupo: form.grupo,
    descripcion: form.descripcion.trim() || null,
    precio_estimado: form.precio_estimado === '' ? null : Number(form.precio_estimado),
    fuentes_compra: limpiarFuentes(form.fuentes_compra),
    status: form.status
  }
  try {
    if (editando.value) {
      await invProductoAlternoService.update(editando.value.id, payload)
      notifySuccess('Producto alterno actualizado.')
    } else {
      await invProductoAlternoService.create(payload)
      notifySuccess('Producto alterno creado.')
    }
    showForm.value = false
    cargar(pagination.currentPage)
  } catch (e) {
    if (e?.response?.status === 422) {
      formErrors.value = e.response.data?.errors ?? {}
      formError.value = e.response.data?.message ?? 'Verifica los datos.'
    } else {
      formError.value = e?.response?.data?.message ?? 'Ocurrió un error.'
    }
  } finally {
    saving.value = false
  }
}

// ─── Eliminar / papelera ──────────────────────────────────────────────────────
async function eliminar(fila) {
  if (!await confirm(`¿Eliminar el producto alterno "${fila.nombre}"? Las solicitudes que ya lo usan conservan su referencia.`)) return
  eliminando.value = { ...eliminando.value, [fila.id]: true }
  actionError.value = ''
  try {
    await invProductoAlternoService.delete(fila.id)
    notifySuccess('Producto alterno eliminado.')
    cargar(pagination.currentPage)
  } catch (e) {
    actionError.value = e?.response?.data?.message ?? 'No se pudo eliminar.'
  } finally {
    const resto = { ...eliminando.value }
    delete resto[fila.id]
    eliminando.value = resto
  }
}

const showTrashed = ref(false)
const trashedItems = ref([])
const trashedLoading = ref(false)
const restaurandoId = ref(null)
const eliminandoDefinitivoId = ref(null)

async function abrirPapelera() {
  showTrashed.value = true
  trashedLoading.value = true
  try {
    const res = await invProductoAlternoService.getTrashed({ per_page: 100 })
    trashedItems.value = res.data ?? []
  } catch {
    trashedItems.value = []
  } finally {
    trashedLoading.value = false
  }
}

async function restaurar(item) {
  restaurandoId.value = item.id
  try {
    await invProductoAlternoService.restore(item.id)
    notifySuccess(`Producto alterno "${item.nombre}" restaurado.`)
    trashedItems.value = trashedItems.value.filter(i => i.id !== item.id)
    cargar(pagination.currentPage)
  } catch (e) {
    actionError.value = e?.response?.data?.message ?? 'No se pudo restaurar.'
  } finally {
    restaurandoId.value = null
  }
}

async function eliminarDefinitivo(item) {
  if (!await confirm(`¿Eliminar permanentemente "${item.nombre}"? Esta acción no se puede deshacer.`)) return
  eliminandoDefinitivoId.value = item.id
  try {
    await invProductoAlternoService.forceDelete(item.id)
    notifySuccess(`Producto alterno "${item.nombre}" eliminado permanentemente.`)
    trashedItems.value = trashedItems.value.filter(i => i.id !== item.id)
  } catch (e) {
    actionError.value = e?.response?.data?.message ?? 'No se pudo eliminar permanentemente.'
  } finally {
    eliminandoDefinitivoId.value = null
  }
}

onMounted(async () => {
  loadPermisos()
  cargar(1)
  try {
    const res = await invSolicitudCompraService.getFilters()
    if (res?.data?.grupos?.length) grupos.value = res.data.grupos
  } catch { /* se usan las clasificaciones por defecto */ }
})
</script>

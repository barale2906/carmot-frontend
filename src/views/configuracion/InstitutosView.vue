<template>
  <div class="flex flex-col gap-6">

    <!-- Instituto vigente: el que se imprime hoy en los documentos -->
    <section aria-labelledby="vigente-heading" class="rounded-[14px] border border-black/10 bg-white p-6">
      <h2 id="vigente-heading" class="text-sm font-medium text-slate-900">Instituto vigente</h2>
      <p v-if="cargandoVigente" class="mt-2 text-sm text-slate-500">Cargando...</p>
      <p v-else-if="!vigente" class="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
        No hay un instituto activo: los documentos usan los datos de respaldo del servidor. Registra uno para que se impriman desde aquí.
      </p>
      <dl v-else class="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
        <div><dt class="text-xs text-slate-400">Razón social</dt><dd class="font-medium text-slate-900">{{ vigente.razon_social }}</dd></div>
        <div><dt class="text-xs text-slate-400">Nombre comercial</dt><dd class="text-slate-800">{{ vigente.nombre_comercial }}</dd></div>
        <div><dt class="text-xs text-slate-400">NIT</dt><dd class="text-slate-800">{{ vigente.nit_completo }}</dd></div>
        <div v-if="vigente.direccion"><dt class="text-xs text-slate-400">Dirección</dt><dd class="text-slate-800">{{ vigente.direccion }}</dd></div>
        <div v-if="vigente.poblacion"><dt class="text-xs text-slate-400">Ciudad</dt><dd class="text-slate-800">{{ vigente.poblacion.nombre }}</dd></div>
        <div v-if="vigente.resolucion_numero">
          <dt class="text-xs text-slate-400">Resolución</dt>
          <dd class="text-slate-800">{{ vigente.resolucion_numero }}<template v-if="vigente.resolucion_fecha"> · {{ formatDate(vigente.resolucion_fecha) }}</template></dd>
        </div>
      </dl>
    </section>

    <!-- Filtros y acciones -->
    <section aria-labelledby="filtros-institutos-heading" class="rounded-[14px] border border-black/10 bg-white p-6">
      <h2 id="filtros-institutos-heading" class="sr-only">Filtros de institutos</h2>
      <div class="flex flex-wrap items-end gap-4">
        <FilterField size="search">
          <FormInputSearch v-model="filters.search" label="Buscar:" placeholder="Razón social, nombre o NIT..." @input="onSearchInput" />
        </FilterField>
        <div class="w-full sm:w-[160px]">
          <FormSelect v-model="filters.status" label="Estado:" placeholder="Todos" :options="statusOptions" @change="loadInstitutos(1)" />
        </div>
        <div class="flex w-full items-end gap-2 sm:w-auto">
          <button
            v-if="can('co_institutosCrear')"
            type="button"
            class="flex h-9 items-center gap-2 rounded-lg bg-[#213360] px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1a294d] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            @click="openCreate"
          >
            <NavIcon name="plus" class="size-4" /> Nuevo instituto
          </button>
          <button
            v-if="can('co_institutosInactivar')"
            type="button"
            class="flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            @click="openTrashed"
          >
            <NavIcon name="trash" class="size-4" /> Papelera
          </button>
          <button
            type="button"
            class="flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            @click="clearFilters"
          >
            Limpiar
          </button>
        </div>
      </div>
    </section>

    <!-- Listado -->
    <section aria-labelledby="listado-institutos-heading">
      <SectionHeader
        id="listado-institutos-heading"
        title="Institutos"
        description="Datos del instituto que se imprimen en los documentos legales. Solo uno está activo a la vez."
        class="mb-4"
      />

      <p class="mb-4 rounded-lg border border-blue-100 bg-blue-50 p-3 text-xs text-blue-800">
        Los documentos de una matrícula muestran los datos que tenía el instituto el día de la matrícula. Si cambia la
        <strong>razón social o el NIT</strong>, lo recomendable es crear un instituto nuevo: el anterior queda inactivo y conserva lo que respaldó.
      </p>

      <div v-if="loading" class="flex items-center justify-center rounded-[14px] border border-black/10 bg-white py-16">
        <span class="text-sm text-slate-500">Cargando institutos...</span>
      </div>
      <div v-else-if="error" class="rounded-[14px] border border-red-200 bg-red-50 p-6">
        <p class="text-sm text-red-700">{{ error }}</p>
        <button type="button" class="mt-3 text-sm font-medium text-red-700 underline" @click="loadInstitutos(1)">Reintentar</button>
      </div>

      <DataTable
        v-else
        :columns="tableColumns"
        :data="institutos"
        row-key="id"
        aria-label="Listado de institutos"
        actions-first
      >
        <template #cell="{ column, row }">
          <template v-if="column.key === 'razon_social'">
            <p class="font-medium text-slate-900">{{ row.razon_social }}</p>
            <p class="text-xs text-slate-400">{{ row.nombre_comercial }}</p>
          </template>
          <template v-else-if="column.key === 'nit'">{{ row.nit_completo }}</template>
          <template v-else-if="column.key === 'resolucion'">
            <span v-if="row.resolucion_numero" class="text-slate-700">{{ row.resolucion_numero }}</span>
            <span v-else class="text-slate-400">—</span>
          </template>
          <template v-else-if="column.key === 'status'">
            <StatusBadge :label="row.status_text ?? (row.status === 1 ? 'Activo' : 'Inactivo')" :variant="row.status === 1 ? 'activo' : 'inactivo'" />
          </template>
        </template>

        <template #actions="{ row }">
          <div class="flex items-center gap-1 whitespace-nowrap">
            <button
              v-if="can('co_institutosEditar')"
              type="button"
              title="Editar instituto"
              class="rounded p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              @click="openEdit(row)"
            >
              <NavIcon name="pencil" class="size-4" />
            </button>
            <button
              v-if="row.status !== 1 && can('co_institutosEditar')"
              type="button"
              title="Activar (el instituto activo pasa a inactivo)"
              class="rounded p-1.5 text-slate-500 transition-colors hover:bg-green-100 hover:text-green-700 focus:outline-none focus:ring-2 focus:ring-green-500"
              @click="handleActivar(row)"
            >
              <NavIcon name="check" class="size-4" />
            </button>
            <button
              v-if="row.status !== 1 && can('co_institutosInactivar')"
              type="button"
              title="Eliminar instituto"
              class="rounded p-1.5 text-slate-500 transition-colors hover:bg-red-100 hover:text-red-700 focus:outline-none focus:ring-2 focus:ring-red-500"
              @click="handleDelete(row)"
            >
              <NavIcon name="trash" class="size-4" />
            </button>
          </div>
        </template>
      </DataTable>

      <DocPaginacion :pagination="pagination" entidad="institutos" @page="goToPage" />
    </section>

    <!-- Modal: Crear / Editar -->
    <ModalBase
      v-model="showForm"
      :title="editingItem ? 'Editar instituto' : 'Nuevo instituto'"
      :description="editingItem ? 'Los cambios quedan en el historial; los documentos ya firmados no cambian.' : 'Al crearlo queda activo y el anterior pasa a inactivo.'"
      size="xl"
    >
      <form class="flex flex-col gap-5 pb-2" @submit.prevent="handleSubmit">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          <FormInput v-model="form.razon_social" label="Razón social" required :error="formErrors.razon_social?.[0]" />
          <FormInput v-model="form.nombre_comercial" label="Nombre comercial" required :error="formErrors.nombre_comercial?.[0]" />
          <FormInput v-model="form.nit" label="NIT" placeholder="Sin dígito de verificación" required :error="formErrors.nit?.[0]" />
          <FormInput v-model="form.digito_verificacion" label="Dígito de verificación" maxlength="1" :error="formErrors.digito_verificacion?.[0]" />
        </div>

        <fieldset class="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 p-4 md:grid-cols-2">
          <legend class="px-1 text-xs font-medium text-slate-500">Contacto</legend>
          <FormSelect
            v-model="form.poblacion_id"
            label="Ciudad"
            placeholder="Seleccionar..."
            :options="poblacionesOpciones"
            :error="formErrors.poblacion_id?.[0]"
          />
          <FormInput v-model="form.direccion" label="Dirección principal" :error="formErrors.direccion?.[0]" />
          <FormInput v-model="form.telefono" label="Teléfono" type="tel" :error="formErrors.telefono?.[0]" />
          <FormInput v-model="form.email" label="Correo" type="email" :error="formErrors.email?.[0]" />
          <FormInput v-model="form.sitio_web" label="Sitio web" :error="formErrors.sitio_web?.[0]" />
          <FormInput v-model="form.logo_path" label="Logo" placeholder="Ruta del archivo del logo" :error="formErrors.logo_path?.[0]" />
        </fieldset>

        <fieldset class="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 p-4 md:grid-cols-3">
          <legend class="px-1 text-xs font-medium text-slate-500">Resolución de funcionamiento</legend>
          <FormInput v-model="form.resolucion_numero" label="Número" :error="formErrors.resolucion_numero?.[0]" />
          <FormInput v-model="form.resolucion_fecha" label="Fecha" type="date" :error="formErrors.resolucion_fecha?.[0]" />
          <FormInput v-model="form.resolucion_entidad" label="Entidad que la expide" :error="formErrors.resolucion_entidad?.[0]" />
        </fieldset>

        <p v-if="formError" class="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{{ formError }}</p>
      </form>

      <template #footer>
        <button type="button" class="rounded-lg px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500" @click="showForm = false">Cancelar</button>
        <button type="button" :disabled="saving" class="rounded-lg bg-[#213360] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1a294d] focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50" @click="handleSubmit">
          {{ saving ? 'Guardando...' : (editingItem ? 'Guardar cambios' : 'Crear instituto') }}
        </button>
      </template>
    </ModalBase>

    <!-- Modal: Papelera -->
    <ModalBase v-model="showTrashed" title="Papelera de institutos" description="Institutos eliminados. Puedes restaurarlos.">
      <div v-if="trashedLoading" class="py-8 text-center text-sm text-slate-500">Cargando papelera...</div>
      <div v-else-if="!trashedItems.length" class="py-6 text-center text-sm text-slate-400">No hay institutos eliminados.</div>
      <ul v-else class="divide-y divide-slate-100">
        <li v-for="item in trashedItems" :key="item.id" class="flex items-center justify-between gap-3 py-3">
          <div>
            <p class="text-sm font-medium text-slate-900">{{ item.razon_social }}</p>
            <p class="text-xs text-slate-400">{{ item.nit_completo }}</p>
          </div>
          <button type="button" :disabled="trashedBusy === item.id" class="shrink-0 rounded-lg bg-green-100 px-2.5 py-1.5 text-xs font-medium text-green-800 transition-colors hover:bg-green-200 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-green-500" @click="handleRestore(item)">Restaurar</button>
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
import institutoService     from '@/services/institutoService.js'
import { usePermisos }      from '@/composables/usePermisos.js'
import { useNotification }  from '@/composables/useNotification'
import { useConfirm }       from '@/composables/useConfirm.js'
import { usePoblacionSelector } from '@/composables/usePoblacion.js'
import { formatDate }       from '@/composables/useMatriculaWizard.js'
import FilterField     from '@/components/forms/FilterField.vue'
import SectionHeader   from '@/components/activos/SectionHeader.vue'
import DataTable       from '@/components/activos/DataTable.vue'
import StatusBadge     from '@/components/activos/StatusBadge.vue'
import NavIcon         from '@/components/icons/NavIcon.vue'
import FormInputSearch from '@/components/forms/FormInputSearch.vue'
import FormInput       from '@/components/forms/FormInput.vue'
import FormSelect      from '@/components/forms/FormSelect.vue'
import ModalBase       from '@/components/ModalBase.vue'
import DocPaginacion   from '@/components/documentacion/DocPaginacion.vue'

const { success: notifySuccess, error: notifyError } = useNotification()
const { confirm } = useConfirm()
const { can, loadPermisos } = usePermisos()
const { poblacionesOptions, loadPoblaciones } = usePoblacionSelector()

const mensajeError = (e, fallback) => e?.response?.data?.message ?? fallback

const statusOptions = [
  { value: '1', label: 'Activo' },
  { value: '0', label: 'Inactivo' },
]

// FormSelect trabaja con texto: los ids de población se pasan a string.
const poblacionesOpciones = computed(() =>
  poblacionesOptions.value.map((p) => ({ value: String(p.value), label: p.description ? `${p.label} (${p.description})` : p.label })),
)

// ─── Instituto vigente ────────────────────────────────────────────────────────
const vigente         = ref(null)
const cargandoVigente = ref(false)

async function loadVigente() {
  cargandoVigente.value = true
  try {
    vigente.value = (await institutoService.getVigente()).data ?? null
  } catch {
    vigente.value = null
  } finally {
    cargandoVigente.value = false
  }
}

// ─── Listado ──────────────────────────────────────────────────────────────────
const institutos = ref([])
const loading    = ref(false)
const error      = ref('')
const pagination = reactive({ currentPage: 1, lastPage: 1, total: 0, from: 0, to: 0 })
const filters    = reactive({ search: '', status: '' })

const tableColumns = [
  { key: 'razon_social', label: 'Instituto' },
  { key: 'nit',          label: 'NIT' },
  { key: 'resolucion',   label: 'Resolución' },
  { key: 'status',       label: 'Estado' },
]

async function loadInstitutos(page = 1) {
  loading.value = true
  error.value   = ''
  try {
    const params = { page, per_page: 15 }
    if (filters.search)        params.search = filters.search
    if (filters.status !== '') params.status = filters.status
    const res = await institutoService.getAll(params)
    institutos.value = res.data ?? []
    if (res.meta) {
      pagination.currentPage = res.meta.current_page
      pagination.lastPage    = res.meta.last_page
      pagination.total       = res.meta.total
      pagination.from        = res.meta.from ?? 0
      pagination.to          = res.meta.to   ?? 0
    }
  } catch (e) {
    error.value = mensajeError(e, 'Error al cargar los institutos.')
  } finally {
    loading.value = false
  }
}

/** Recarga el listado y el instituto vigente tras un cambio de estado. */
function recargar() {
  loadInstitutos(pagination.currentPage)
  loadVigente()
}

let searchTimer = null
function onSearchInput() {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => loadInstitutos(1), 400)
}
function clearFilters() { filters.search = ''; filters.status = ''; loadInstitutos(1) }
function goToPage(page) { if (page >= 1 && page <= pagination.lastPage) loadInstitutos(page) }

// ─── Crear / Editar ───────────────────────────────────────────────────────────
const CAMPOS = [
  'razon_social', 'nombre_comercial', 'nit', 'digito_verificacion', 'direccion', 'telefono', 'email',
  'sitio_web', 'resolucion_numero', 'resolucion_fecha', 'resolucion_entidad', 'logo_path',
]

const showForm    = ref(false)
const editingItem = ref(null)
const saving      = ref(false)
const formError   = ref('')
const formErrors  = ref({})
const form        = reactive({ poblacion_id: '', ...Object.fromEntries(CAMPOS.map((c) => [c, ''])) })

function resetForm(instituto = null) {
  CAMPOS.forEach((campo) => { form[campo] = instituto?.[campo] ?? '' })
  form.poblacion_id = instituto?.poblacion_id ? String(instituto.poblacion_id) : ''
  formError.value = ''; formErrors.value = {}
}

function openCreate() { editingItem.value = null; resetForm(); showForm.value = true; loadPoblaciones() }
function openEdit(instituto) { editingItem.value = instituto; resetForm(instituto); showForm.value = true; loadPoblaciones() }

/** Los campos opcionales vacíos viajan como `null` para que el backend los borre. */
function buildPayload() {
  const payload = Object.fromEntries(CAMPOS.map((campo) => [campo, String(form[campo]).trim() || null]))
  payload.poblacion_id = form.poblacion_id ? Number(form.poblacion_id) : null
  return payload
}

async function handleSubmit() {
  formError.value = ''; formErrors.value = {}
  saving.value = true
  try {
    if (editingItem.value) {
      await institutoService.update(editingItem.value.id, buildPayload())
      notifySuccess('Instituto actualizado.')
    } else {
      await institutoService.create(buildPayload())
      notifySuccess('Instituto creado y activado.')
    }
    showForm.value = false
    recargar()
  } catch (e) {
    formErrors.value = e?.response?.data?.errors ?? {}
    formError.value  = mensajeError(e, 'Ocurrió un error. Intenta de nuevo.')
  } finally {
    saving.value = false
  }
}

async function handleActivar(instituto) {
  if (!await confirm(`¿Activar "${instituto.razon_social}"? El instituto activo actual pasará a inactivo.`, { title: 'Activar instituto', confirmLabel: 'Activar' })) return
  try {
    await institutoService.update(instituto.id, { status: 1 })
    notifySuccess('Instituto activado.')
    recargar()
  } catch (e) {
    notifyError(mensajeError(e, 'No se pudo activar el instituto.'))
  }
}

async function handleDelete(instituto) {
  if (!await confirm(`¿Eliminar "${instituto.razon_social}"?`, { title: 'Eliminar instituto', confirmLabel: 'Eliminar' })) return
  try {
    await institutoService.delete(instituto.id)
    notifySuccess('Instituto eliminado.')
    recargar()
  } catch (e) {
    notifyError(mensajeError(e, 'No se pudo eliminar el instituto.'))
  }
}

// ─── Papelera ─────────────────────────────────────────────────────────────────
const showTrashed    = ref(false)
const trashedItems   = ref([])
const trashedLoading = ref(false)
const trashedBusy    = ref(null)

async function openTrashed() {
  showTrashed.value    = true
  trashedLoading.value = true
  try {
    const res = await institutoService.getTrashed({ per_page: 50 })
    trashedItems.value = res.data ?? []
  } catch {
    trashedItems.value = []
  } finally {
    trashedLoading.value = false
  }
}

async function handleRestore(item) {
  trashedBusy.value = item.id
  try {
    await institutoService.restore(item.id)
    notifySuccess(`Instituto "${item.razon_social}" restaurado.`)
    trashedItems.value = trashedItems.value.filter((i) => i.id !== item.id)
    recargar()
  } catch (e) {
    notifyError(mensajeError(e, 'No se pudo restaurar el instituto.'))
  } finally {
    trashedBusy.value = null
  }
}

onMounted(() => {
  loadPermisos()
  loadVigente()
  loadInstitutos(1)
})
</script>

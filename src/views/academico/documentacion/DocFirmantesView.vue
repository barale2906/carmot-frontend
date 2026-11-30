<template>
  <div class="flex flex-col gap-6">

    <!-- Filtros y acciones -->
    <section aria-labelledby="filtros-firmantes-heading" class="rounded-[14px] border border-black/10 bg-white p-6">
      <h2 id="filtros-firmantes-heading" class="sr-only">Filtros de firmantes</h2>
      <div class="flex flex-wrap items-end gap-4">
        <FilterField size="search">
          <FormInputSearch v-model="filters.search" label="Buscar:" placeholder="Nombre, documento o cargo..." @input="onSearchInput" />
        </FilterField>
        <div class="w-full sm:w-[160px]">
          <FormSelect v-model="filters.status" label="Estado:" placeholder="Todos" :options="statusOptions" @change="loadFirmantes(1)" />
        </div>
        <div class="flex w-full items-end gap-2 sm:w-auto">
          <button
            v-if="can('aca_docFirmanteCrear')"
            type="button"
            class="flex h-9 items-center gap-2 rounded-lg bg-[#213360] px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1a294d] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            @click="openCreate"
          >
            <NavIcon name="plus" class="size-4" /> Nuevo firmante
          </button>
          <button
            v-if="can('aca_docFirmanteInactivar')"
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
    <section aria-labelledby="listado-firmantes-heading">
      <SectionHeader
        id="listado-firmantes-heading"
        title="Firmantes del instituto"
        description="Personas cuyo nombre, cargo y firma se imprimen en los documentos (representante legal, profesores...). Al armar una plantilla solo se puede elegir un firmante aprobado."
        class="mb-4"
      />

      <p class="mb-4 rounded-lg border border-blue-100 bg-blue-50 p-3 text-xs text-blue-800">
        Un firmante aprobado no se modifica: si cambia su cargo o su firma se crea un <strong>reemplazo</strong>, se corrige y se aprueba;
        el anterior pasa a inactivo y las plantillas viejas siguen mostrando al firmante con el que se firmaron.
      </p>

      <div v-if="loading" class="flex items-center justify-center rounded-[14px] border border-black/10 bg-white py-16">
        <span class="text-sm text-slate-500">Cargando firmantes...</span>
      </div>
      <div v-else-if="error" class="rounded-[14px] border border-red-200 bg-red-50 p-6">
        <p class="text-sm text-red-700">{{ error }}</p>
        <button type="button" class="mt-3 text-sm font-medium text-red-700 underline" @click="loadFirmantes(1)">Reintentar</button>
      </div>

      <DataTable
        v-else
        :columns="tableColumns"
        :data="firmantes"
        row-key="id"
        aria-label="Listado de firmantes"
        actions-first
      >
        <template #cell="{ column, row }">
          <template v-if="column.key === 'nombre'">
            <p class="font-medium text-slate-900">{{ row.nombre }}</p>
            <p class="text-xs text-slate-400">{{ row.tipo_identificacion }} {{ row.documento }}</p>
          </template>
          <template v-else-if="column.key === 'firma'">
            <span :class="row.tiene_firma ? 'text-green-700' : 'text-slate-400'">{{ row.tiene_firma ? 'Registrada' : 'Sin firma' }}</span>
          </template>
          <template v-else-if="column.key === 'huella'">
            <template v-if="row.tiene_huella">
              <span class="text-green-700">{{ dedoLabel(row.huella_dedo) }}</span>
              <p class="font-mono text-xs text-slate-400">{{ row.huella_codigo_corto }}</p>
            </template>
            <span v-else class="text-slate-400">Sin huella</span>
          </template>
          <template v-else-if="column.key === 'status'">
            <span class="inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium" :class="firmanteStatusClass(row.status)">
              {{ row.status_text }}
            </span>
          </template>
        </template>

        <template #actions="{ row }">
          <div class="flex items-center gap-1 whitespace-nowrap">
            <button
              v-if="firmanteEditable(row) && can('aca_docFirmanteEditar')"
              type="button"
              title="Editar firmante"
              class="rounded p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              @click="openEdit(row)"
            >
              <NavIcon name="pencil" class="size-4" />
            </button>
            <button
              v-if="firmanteEditable(row) && can('aca_docFirmanteAprobar')"
              type="button"
              title="Aprobar firmante"
              class="rounded p-1.5 text-slate-500 transition-colors hover:bg-green-100 hover:text-green-700 focus:outline-none focus:ring-2 focus:ring-green-500"
              @click="handleAprobar(row)"
            >
              <NavIcon name="check" class="size-4" />
            </button>
            <button
              v-if="row.status === FIRMANTE_STATUS.APROBADO && can('aca_docFirmanteCrear')"
              type="button"
              title="Crear reemplazo (cambió su cargo o su firma)"
              class="rounded p-1.5 text-slate-500 transition-colors hover:bg-blue-100 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              @click="handleReemplazar(row)"
            >
              <NavIcon name="copy" class="size-4" />
            </button>
            <button
              v-if="row.status === FIRMANTE_STATUS.APROBADO && can('aca_docFirmanteInactivar')"
              type="button"
              title="Inactivar firmante"
              class="rounded p-1.5 text-slate-500 transition-colors hover:bg-amber-100 hover:text-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-500"
              @click="handleInactivar(row)"
            >
              <NavIcon name="ban" class="size-4" />
            </button>
            <button
              v-if="firmanteEditable(row) && can('aca_docFirmanteInactivar')"
              type="button"
              title="Eliminar firmante"
              class="rounded p-1.5 text-slate-500 transition-colors hover:bg-red-100 hover:text-red-700 focus:outline-none focus:ring-2 focus:ring-red-500"
              @click="handleDelete(row)"
            >
              <NavIcon name="trash" class="size-4" />
            </button>
          </div>
        </template>
      </DataTable>

      <DocPaginacion :pagination="pagination" entidad="firmantes" @page="goToPage" />
    </section>

    <!-- Modal: Crear / Editar -->
    <ModalBase
      v-model="showForm"
      :title="editingItem ? 'Editar firmante' : 'Nuevo firmante'"
      description="La firma y la huella son opcionales: sin ellas el documento imprime un recuadro para firmar a mano."
      size="xl"
    >
      <form class="grid grid-cols-1 gap-4 pb-2 md:grid-cols-2" @submit.prevent="handleSubmit">
        <FormInput v-model="form.nombre" label="Nombre completo" placeholder="Ej: Laura Mendoza Ruiz" required :error="formErrors.nombre?.[0]" />
        <FormInput v-model="form.cargo" label="Cargo" placeholder="Ej: Representante legal" required :error="formErrors.cargo?.[0]" />
        <FormSelect v-model="form.tipo_identificacion" label="Tipo de documento" :options="TIPOS_IDENTIFICACION" required :error="formErrors.tipo_identificacion?.[0]" />
        <FormInput v-model="form.documento" label="Número de documento" required :error="formErrors.documento?.[0]" />

        <!-- Firma manuscrita -->
        <div class="flex flex-col gap-2 rounded-lg border border-slate-200 p-4">
          <h3 class="text-sm font-medium text-slate-900">Firma</h3>
          <p v-if="editingItem?.tiene_firma && !quitarFirma" class="text-xs text-slate-500">
            Ya tiene una firma registrada. Dibuja una nueva para reemplazarla.
          </p>
          <FirmaPad v-model="firmaTrazos" :disabled="quitarFirma" />
          <label v-if="editingItem?.tiene_firma" class="flex items-center gap-2 text-xs text-slate-600">
            <input v-model="quitarFirma" type="checkbox" class="rounded border-slate-300 text-blue-600 focus:ring-blue-500" />
            Quitar la firma registrada
          </label>
          <p v-if="formErrors.firma?.[0]" class="text-xs text-red-600">{{ formErrors.firma[0] }}</p>
        </div>

        <!-- Huella -->
        <div class="flex flex-col gap-2 rounded-lg border border-slate-200 p-4">
          <h3 class="text-sm font-medium text-slate-900">Huella</h3>
          <p v-if="editingItem?.tiene_huella && !quitarHuella" class="text-xs text-slate-500">
            Ya tiene una huella registrada ({{ dedoLabel(editingItem.huella_dedo) }}). Captura otra para reemplazarla.
          </p>
          <HuellaCaptura v-model="huella" />
          <label v-if="editingItem?.tiene_huella" class="flex items-center gap-2 text-xs text-slate-600">
            <input v-model="quitarHuella" type="checkbox" class="rounded border-slate-300 text-blue-600 focus:ring-blue-500" />
            Quitar la huella registrada
          </label>
          <p v-if="formErrors.huella?.[0]" class="text-xs text-red-600">{{ formErrors.huella[0] }}</p>
        </div>

        <p v-if="formError" class="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 md:col-span-2">{{ formError }}</p>
      </form>

      <template #footer>
        <button type="button" class="rounded-lg px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500" @click="showForm = false">Cancelar</button>
        <button type="button" :disabled="saving" class="rounded-lg bg-[#213360] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1a294d] focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50" @click="handleSubmit">
          {{ saving ? 'Guardando...' : (editingItem ? 'Guardar cambios' : 'Registrar firmante') }}
        </button>
      </template>
    </ModalBase>

    <!-- Modal: Papelera -->
    <ModalBase v-model="showTrashed" title="Papelera de firmantes" description="Firmantes eliminados. Puedes restaurarlos.">
      <div v-if="trashedLoading" class="py-8 text-center text-sm text-slate-500">Cargando papelera...</div>
      <div v-else-if="!trashedItems.length" class="py-6 text-center text-sm text-slate-400">No hay firmantes eliminados.</div>
      <ul v-else class="divide-y divide-slate-100">
        <li v-for="item in trashedItems" :key="item.id" class="flex items-center justify-between gap-3 py-3">
          <div>
            <p class="text-sm font-medium text-slate-900">{{ item.nombre }}</p>
            <p class="text-xs text-slate-400">{{ item.cargo }}</p>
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
import { ref, reactive, onMounted } from 'vue'
import docFirmanteService from '@/services/docFirmanteService.js'
import { usePermisos }     from '@/composables/usePermisos.js'
import { useNotification } from '@/composables/useNotification'
import { useConfirm }      from '@/composables/useConfirm.js'
import {
  FIRMANTE_STATUS, firmanteStatusClass, firmanteEditable, dedoLabel,
  construirPayloadFirma,
} from '@/utils/firmas.js'
import { TIPOS_IDENTIFICACION } from '@/utils/identificacion.js'
import FilterField     from '@/components/forms/FilterField.vue'
import SectionHeader   from '@/components/activos/SectionHeader.vue'
import DataTable       from '@/components/activos/DataTable.vue'
import NavIcon         from '@/components/icons/NavIcon.vue'
import FormInputSearch from '@/components/forms/FormInputSearch.vue'
import FormInput       from '@/components/forms/FormInput.vue'
import FormSelect      from '@/components/forms/FormSelect.vue'
import ModalBase       from '@/components/ModalBase.vue'
import DocPaginacion   from '@/components/documentacion/DocPaginacion.vue'
import FirmaPad        from '@/components/firmas/FirmaPad.vue'
import HuellaCaptura   from '@/components/firmas/HuellaCaptura.vue'

const { success: notifySuccess, error: notifyError } = useNotification()
const { confirm } = useConfirm()
const { can, loadPermisos } = usePermisos()

const mensajeError = (e, fallback) => e?.response?.data?.message ?? fallback

const statusOptions = [
  { value: String(FIRMANTE_STATUS.EN_PROCESO), label: 'En Proceso' },
  { value: String(FIRMANTE_STATUS.APROBADO),   label: 'Aprobado' },
  { value: String(FIRMANTE_STATUS.INACTIVO),   label: 'Inactivo' },
]

// ─── Listado ──────────────────────────────────────────────────────────────────
const firmantes  = ref([])
const loading    = ref(false)
const error      = ref('')
const pagination = reactive({ currentPage: 1, lastPage: 1, total: 0, from: 0, to: 0 })
const filters    = reactive({ search: '', status: '' })

const tableColumns = [
  { key: 'nombre', label: 'Firmante' },
  { key: 'cargo',  label: 'Cargo' },
  { key: 'firma',  label: 'Firma' },
  { key: 'huella', label: 'Huella' },
  { key: 'status', label: 'Estado' },
]

async function loadFirmantes(page = 1) {
  loading.value = true
  error.value   = ''
  try {
    const params = { page, per_page: 15 }
    if (filters.search)        params.search = filters.search
    if (filters.status !== '') params.status = filters.status
    const res = await docFirmanteService.getAll(params)
    firmantes.value = res.data ?? []
    if (res.meta) {
      pagination.currentPage = res.meta.current_page
      pagination.lastPage    = res.meta.last_page
      pagination.total       = res.meta.total
      pagination.from        = res.meta.from ?? 0
      pagination.to          = res.meta.to   ?? 0
    }
  } catch (e) {
    error.value = mensajeError(e, 'Error al cargar los firmantes.')
  } finally {
    loading.value = false
  }
}

let searchTimer = null
function onSearchInput() {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => loadFirmantes(1), 400)
}
function clearFilters() { filters.search = ''; filters.status = ''; loadFirmantes(1) }
function goToPage(page) { if (page >= 1 && page <= pagination.lastPage) loadFirmantes(page) }

// ─── Crear / Editar ───────────────────────────────────────────────────────────
const showForm    = ref(false)
const editingItem = ref(null)
const saving      = ref(false)
const formError   = ref('')
const formErrors  = ref({})
const form        = reactive({ nombre: '', tipo_identificacion: 'CC', documento: '', cargo: '' })

// La firma y la huella ya guardadas no se devuelven: solo se envían si se capturan de nuevo o se quitan.
const firmaTrazos  = ref([])
const huella       = ref(null)
const quitarFirma  = ref(false)
const quitarHuella = ref(false)

function resetForm(firmante = null) {
  form.nombre              = firmante?.nombre ?? ''
  form.tipo_identificacion = firmante?.tipo_identificacion ?? 'CC'
  form.documento           = firmante?.documento ?? ''
  form.cargo               = firmante?.cargo ?? ''
  firmaTrazos.value  = []
  huella.value       = null
  quitarFirma.value  = false
  quitarHuella.value = false
  formError.value = ''; formErrors.value = {}
}

function openCreate() { editingItem.value = null; resetForm(); showForm.value = true }
function openEdit(firmante) { editingItem.value = firmante; resetForm(firmante); showForm.value = true }

function buildPayload() {
  const payload = {
    nombre:              form.nombre.trim(),
    tipo_identificacion: form.tipo_identificacion,
    documento:           form.documento.trim(),
    cargo:               form.cargo.trim(),
  }

  const firma = construirPayloadFirma(firmaTrazos.value)
  if (firma) payload.firma = firma
  else if (quitarFirma.value) payload.firma = null

  if (huella.value) {
    payload.huella = { codigo: huella.value.codigo, formato: huella.value.formato, dedo: huella.value.dedo }
  } else if (quitarHuella.value) {
    payload.huella = null
  }
  return payload
}

async function handleSubmit() {
  formError.value = ''; formErrors.value = {}
  saving.value = true
  try {
    if (editingItem.value) {
      await docFirmanteService.update(editingItem.value.id, buildPayload())
      notifySuccess('Firmante actualizado.')
    } else {
      await docFirmanteService.create(buildPayload())
      notifySuccess('Firmante registrado. Apruébalo para poder elegirlo en las plantillas.')
    }
    showForm.value = false
    loadFirmantes(pagination.currentPage)
  } catch (e) {
    formErrors.value = e?.response?.data?.errors ?? {}
    formError.value  = mensajeError(e, 'Ocurrió un error. Intenta de nuevo.')
  } finally {
    saving.value = false
  }
}

// ─── Flujo de aprobación ──────────────────────────────────────────────────────
async function ejecutar(accion, mensajeExito, mensajeFallo) {
  try {
    await accion()
    notifySuccess(mensajeExito)
    loadFirmantes(pagination.currentPage)
  } catch (e) {
    notifyError(mensajeError(e, mensajeFallo))
  }
}

async function handleAprobar(firmante) {
  const reemplaza = firmante.reemplaza_id ? ' Al aprobarlo, el firmante al que reemplaza pasa a inactivo.' : ''
  if (!await confirm(`¿Aprobar a "${firmante.nombre}"? Un firmante aprobado ya no se puede modificar.${reemplaza}`, { title: 'Aprobar firmante', confirmLabel: 'Aprobar' })) return
  await ejecutar(() => docFirmanteService.aprobar(firmante.id), 'Firmante aprobado.', 'No se pudo aprobar el firmante.')
}

async function handleReemplazar(firmante) {
  if (!await confirm(`Se creará una copia de "${firmante.nombre}" En Proceso para corregir su cargo o su firma. Al aprobarla, el firmante actual pasa a inactivo.`, { title: 'Crear reemplazo', confirmLabel: 'Crear reemplazo' })) return
  await ejecutar(() => docFirmanteService.reemplazar(firmante.id), 'Reemplazo creado. Modifícalo y apruébalo.', 'No se pudo crear el reemplazo.')
}

async function handleInactivar(firmante) {
  if (!await confirm(`¿Inactivar a "${firmante.nombre}"? Ya no podrá elegirse en plantillas nuevas; las existentes conservan su firma.`, { title: 'Inactivar firmante', confirmLabel: 'Inactivar' })) return
  await ejecutar(() => docFirmanteService.inactivar(firmante.id), 'Firmante inactivado.', 'No se pudo inactivar el firmante.')
}

async function handleDelete(firmante) {
  if (!await confirm(`¿Eliminar a "${firmante.nombre}"?`, { title: 'Eliminar firmante', confirmLabel: 'Eliminar' })) return
  await ejecutar(() => docFirmanteService.delete(firmante.id), 'Firmante eliminado.', 'No se pudo eliminar el firmante.')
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
    const res = await docFirmanteService.getTrashed({ per_page: 50 })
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
    await docFirmanteService.restore(item.id)
    notifySuccess(`Firmante "${item.nombre}" restaurado.`)
    trashedItems.value = trashedItems.value.filter((i) => i.id !== item.id)
    loadFirmantes(pagination.currentPage)
  } catch (e) {
    notifyError(mensajeError(e, 'No se pudo restaurar el firmante.'))
  } finally {
    trashedBusy.value = null
  }
}

onMounted(() => {
  loadPermisos()
  loadFirmantes(1)
})
</script>

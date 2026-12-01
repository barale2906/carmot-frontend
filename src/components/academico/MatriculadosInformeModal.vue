<template>
  <ModalBase
    :model-value="modelValue"
    title="Informe de matriculados"
    description="Descarga la plantilla oficial para entes de control, con una fila por matrícula."
    @update:model-value="emit('update:modelValue', $event)"
  >
    <form class="flex flex-col gap-4 pb-2" @submit.prevent="descargar">
      <p class="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
        Todos los filtros son opcionales. Las matrículas anuladas no se incluyen. Con muchos registros
        la descarga puede tardar unos segundos.
      </p>

      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormSelect
          v-model="filtros.sede_id"
          label="Sede"
          :options="[{ value: '', label: 'Todas las sedes' }, ...opcionesDe(sedes)]"
          :error="errores.sede_id"
        />
        <FormSelect
          v-model="filtros.curso_id"
          label="Curso"
          :options="[{ value: '', label: 'Todos los cursos' }, ...opcionesDe(cursos)]"
          :error="errores.curso_id"
        />
        <FormSelect
          v-model="filtros.ciclo_id"
          label="Ciclo"
          :options="[{ value: '', label: 'Todos los ciclos' }, ...opcionesDe(ciclos)]"
          :error="errores.ciclo_id"
        />
        <FormSelect
          v-model="filtros.estado_academico"
          label="Estado académico"
          :options="[{ value: '', label: 'Todos' }, ...OPCIONES_ESTADO_ACADEMICO]"
          :error="errores.estado_academico"
        />
        <FormInput
          v-model="filtros.fecha_matricula_inicio"
          label="Matriculados desde"
          type="date"
          help="Fecha de matrícula inicial. Se envía junto con la final."
          :error="errores.fecha_matricula_inicio"
        />
        <FormInput
          v-model="filtros.fecha_matricula_fin"
          label="Matriculados hasta"
          type="date"
          :min="filtros.fecha_matricula_inicio"
          :error="errores.fecha_matricula_fin"
        />
      </div>

      <div v-if="errorGeneral" class="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">
        {{ errorGeneral }}
      </div>
    </form>

    <template #footer>
      <button
        type="button"
        class="rounded-lg px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
        @click="emit('update:modelValue', false)"
      >
        Cerrar
      </button>
      <button
        type="button"
        :disabled="descargando"
        class="flex items-center gap-2 rounded-lg bg-[#213360] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1a294d] disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-blue-500"
        @click="descargar"
      >
        <span v-if="descargando" class="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
        {{ descargando ? 'Generando informe...' : 'Descargar informe' }}
      </button>
    </template>
  </ModalBase>
</template>

<script setup>
import { reactive, ref } from 'vue'
import ModalBase   from '@/components/ModalBase.vue'
import FormInput   from '@/components/forms/FormInput.vue'
import FormSelect  from '@/components/forms/FormSelect.vue'
import matriculaService from '@/services/matriculaService.js'
import { useNotification } from '@/composables/useNotification.js'
import { OPCIONES_ESTADO_ACADEMICO } from '@/utils/estadoAcademico.js'
import { descargarBlob, cuerpoErrorBlob } from '@/utils/descargas.js'
import {
  FILTROS_INFORME_VACIOS, construirParametrosInforme, validarFiltrosInforme, primerosMensajes
} from '@/utils/matriculados.js'

defineProps({
  modelValue: { type: Boolean, default: false },
  sedes:      { type: Array,   default: () => [] },
  cursos:     { type: Array,   default: () => [] },
  ciclos:     { type: Array,   default: () => [] }
})
const emit = defineEmits(['update:modelValue'])

const { success: notifySuccess } = useNotification()

const filtros       = reactive({ ...FILTROS_INFORME_VACIOS })
const errores       = ref({})
const errorGeneral  = ref('')
const descargando   = ref(false)

const opcionesDe = (lista) => lista.map(item => ({ value: String(item.id), label: item.nombre }))

async function descargar() {
  errorGeneral.value = ''
  errores.value = validarFiltrosInforme(filtros)
  if (Object.keys(errores.value).length) return

  descargando.value = true
  try {
    const { archivo, nombre } = await matriculaService.descargarReporteMatriculados(construirParametrosInforme(filtros))
    descargarBlob(archivo, nombre)
    notifySuccess('El informe de matriculados se descargó correctamente.')
  } catch (e) {
    await mostrarError(e)
  } finally {
    descargando.value = false
  }
}

async function mostrarError(e) {
  const status = e?.response?.status
  const cuerpo = await cuerpoErrorBlob(e)
  if (status === 422) {
    errores.value = primerosMensajes(cuerpo.errors)
    errorGeneral.value = Object.keys(errores.value).length ? '' : (cuerpo.message ?? 'Revisa los filtros indicados.')
  } else if (status === 403) {
    errorGeneral.value = 'No tienes permiso para descargar el informe de matriculados.'
  } else {
    errorGeneral.value = cuerpo.message ?? 'No se pudo generar el informe de matriculados.'
  }
}
</script>

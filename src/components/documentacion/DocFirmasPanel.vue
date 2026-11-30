<template>
  <div class="flex flex-col gap-3">
    <p class="rounded-lg bg-slate-50 p-2.5 text-xs text-slate-600">
      Cada espacio de firma define quién firma el documento. En el texto se insertan la firma, la huella y
      los datos de quien firma; el sistema los completa al imprimir.
    </p>

    <p v-if="!firmas.length" class="text-xs text-slate-400">
      Esta versión no tiene espacios de firma todavía.
    </p>

    <article
      v-for="espacio in firmas"
      :key="espacio.clave"
      class="flex flex-col gap-2 rounded-lg border border-slate-200 p-3"
    >
      <div>
        <p class="text-sm font-medium text-slate-900">{{ espacio.etiqueta }}</p>
        <p class="mt-0.5 text-xs text-slate-500">
          {{ rolFirmaLabel(espacio.rol) }}<template v-if="espacio.firmante"> · {{ espacio.firmante.nombre }}</template>
          <template v-if="espacio.con_huella"> · con huella</template>
        </p>
        <p
          v-if="espacio.rol === ROL_FIRMA.FUNCIONARIO && espacio.firmante && espacio.firmante.status !== FIRMANTE_STATUS.APROBADO"
          class="mt-1 text-xs text-amber-700"
        >
          El firmante ya no está aprobado: elige otro antes de aprobar la versión.
        </p>
      </div>
      <div class="flex flex-wrap gap-1.5">
        <button
          v-for="marcador in marcadoresDe(espacio)"
          :key="marcador.clave"
          type="button"
          :disabled="!editable"
          :title="editable ? `Insertar «${marcador.label}» en el cursor` : marcador.label"
          class="rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-blue-50 hover:text-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-default disabled:opacity-60 disabled:hover:bg-transparent"
          @click="emit('insertar-variable', marcador.clave)"
        >
          {{ marcador.corto }}
        </button>
      </div>
    </article>

    <article class="flex flex-col gap-2 rounded-lg border border-slate-200 p-3">
      <div>
        <p class="text-sm font-medium text-slate-900">Foto del estudiante</p>
        <p class="mt-0.5 text-xs text-slate-500">La foto de la matrícula, o un recuadro vacío si no tiene.</p>
      </div>
      <button
        type="button"
        :disabled="!editable"
        class="self-start rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-blue-50 hover:text-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-default disabled:opacity-60 disabled:hover:bg-transparent"
        @click="emit('insertar-variable', MARCADOR_FOTO_ESTUDIANTE)"
      >
        Insertar foto
      </button>
    </article>

    <button
      v-if="editable"
      type="button"
      class="flex items-center justify-center gap-1 rounded-lg bg-[#213360] px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1a294d] focus:outline-none focus:ring-2 focus:ring-blue-500"
      @click="emit('configurar')"
    >
      <NavIcon name="pencil" class="size-3.5" /> Configurar quién firma
    </button>
    <button
      v-else
      type="button"
      class="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
      @click="emit('configurar')"
    >
      Ver espacios de firma
    </button>
  </div>
</template>

<script setup>
import { DATOS_FIRMANTE, MARCADOR_FOTO_ESTUDIANTE } from '@/utils/documentacion.js'
import { ROL_FIRMA, FIRMANTE_STATUS, rolFirmaLabel } from '@/utils/firmas.js'
import NavIcon from '@/components/icons/NavIcon.vue'

defineProps({
  /** Espacios de firma de la versión (`GET /plantillas/{id}/firmas`). */
  firmas:   { type: Array, default: () => [] },
  editable: { type: Boolean, default: true },
})
const emit = defineEmits(['insertar-variable', 'configurar'])

/** Marcadores que se pueden insertar para un espacio: firma, huella y los datos de quien firma. */
function marcadoresDe(espacio) {
  return [
    { clave: `firma.${espacio.clave}`, corto: 'Firma', label: `Firma: ${espacio.etiqueta}` },
    { clave: `huella.${espacio.clave}`, corto: 'Huella', label: `Huella: ${espacio.etiqueta}` },
    ...DATOS_FIRMANTE.map((dato) => ({
      clave: `firma.${espacio.clave}.${dato.clave}`,
      corto: dato.label,
      label: `${dato.label}: ${espacio.etiqueta}`,
    })),
  ]
}
</script>

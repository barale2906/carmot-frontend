<template>
  <ModalBase
    :model-value="modelValue"
    :title="`Firma: ${espacio?.etiqueta ?? ''}`"
    :description="documento ? `${documento.tipo_documento} · ${rolFirmaLabel(espacio?.rol)}` : ''"
    size="lg"
    @update:model-value="cerrar"
  >
    <div v-if="espacio" class="flex flex-col gap-5 pb-2">
      <p v-if="espacio.firmado" class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
        Este espacio ya está firmado. Capturar de nuevo revoca la firma anterior (queda en el historial).
      </p>

      <section class="flex flex-col gap-2">
        <h3 class="text-sm font-medium text-slate-900">Firma</h3>
        <p class="text-xs text-slate-500">
          No se necesita una tableta: se puede firmar con el mouse, el dedo en una pantalla táctil o un lápiz óptico.
        </p>
        <FirmaPad v-model="trazos" @dispositivo="dispositivoFirma = $event" />
      </section>

      <section v-if="espacio.con_huella" class="flex flex-col gap-2">
        <h3 class="text-sm font-medium text-slate-900">Huella</h3>
        <div v-if="!huellaPermitida" class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          <p>{{ motivoHuella }}</p>
          <p class="mt-1">La firma sí se puede guardar ahora; la huella queda pendiente.</p>
        </div>
        <HuellaCaptura v-else v-model="huella" />
      </section>

      <p class="text-xs text-slate-500">
        La firma se guarda como trazos cifrados, no como imagen. Al imprimir el documento solo la ven los usuarios con permiso.
      </p>

      <p v-if="error" class="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">{{ error }}</p>
    </div>

    <template #footer>
      <button
        type="button"
        class="rounded-lg px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
        @click="cerrar(false)"
      >
        Cancelar
      </button>
      <button
        type="button"
        :disabled="guardando || !hayCaptura"
        class="rounded-lg bg-[#213360] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1a294d] focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
        @click="guardar"
      >
        {{ guardando ? 'Guardando...' : 'Guardar firma' }}
      </button>
    </template>
  </ModalBase>
</template>

<script setup>
/**
 * Captura de la firma (tableta o pantalla) y, si el espacio lo pide, de la huella de quien firma un
 * documento de la matrícula. Envía los códigos a `POST /firmas`; el backend los cifra y nunca los devuelve.
 */
import { ref, computed, watch } from 'vue'
import docFirmaService from '@/services/docFirmaService.js'
import { construirPayloadFirma, rolFirmaLabel } from '@/utils/firmas.js'
import ModalBase     from '@/components/ModalBase.vue'
import FirmaPad      from '@/components/firmas/FirmaPad.vue'
import HuellaCaptura from '@/components/firmas/HuellaCaptura.vue'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  /** Espacio de firma (estado de `GET /firmas/estado`): clave, etiqueta, rol, con_huella, firmado. */
  espacio:    { type: Object, default: null },
  /** Documento al que pertenece: `{ tipo_documento_id, tipo_documento }`. */
  documento:  { type: Object, default: null },
  matriculaId: { type: Number, default: null },
  huellaPermitida: { type: Boolean, default: true },
  motivoHuella:    { type: String, default: '' },
})
const emit = defineEmits(['update:modelValue', 'capturada'])

const trazos          = ref([])
const huella          = ref(null)
const dispositivoFirma = ref('')
const guardando       = ref(false)
const error           = ref('')

const hayCaptura = computed(() => construirPayloadFirma(trazos.value) !== null || huella.value !== null)

watch(() => props.modelValue, (abierto) => {
  if (!abierto) return
  trazos.value = []
  huella.value = null
  dispositivoFirma.value = ''
  error.value  = ''
})

function cerrar(valor) {
  if (!guardando.value) emit('update:modelValue', valor)
}

async function guardar() {
  const firma = construirPayloadFirma(trazos.value)
  const payload = {
    tipo_documento_id: props.documento.tipo_documento_id,
    entidad_id:        props.matriculaId,
    clave:             props.espacio.clave,
  }
  if (firma) {
    payload.firma = firma
    if (dispositivoFirma.value) payload.dispositivo_firma = dispositivoFirma.value
  }
  if (huella.value) {
    payload.huella = { codigo: huella.value.codigo, formato: huella.value.formato, dedo: huella.value.dedo }
    payload.dispositivo_huella = huella.value.dispositivo
  }

  guardando.value = true
  error.value     = ''
  try {
    await docFirmaService.capturar(payload)
    emit('capturada', props.documento.tipo_documento_id)
    emit('update:modelValue', false)
  } catch (e) {
    const errores = e?.response?.data?.errors
    error.value = (errores && Object.values(errores)[0]?.[0])
      ?? e?.response?.data?.message
      ?? 'No se pudo guardar la firma.'
  } finally {
    guardando.value = false
  }
}
</script>

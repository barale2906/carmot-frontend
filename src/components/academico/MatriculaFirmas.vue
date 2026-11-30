<template>
  <section v-if="cargando || documentosConFirmas.length" class="flex flex-col gap-3 rounded-[14px] border border-black/10 p-4" aria-labelledby="firmas-matricula-heading">
    <div class="flex items-center justify-between gap-3">
      <h3 id="firmas-matricula-heading" class="text-sm font-medium text-slate-900">Firmas y huellas</h3>
      <p v-if="!cargando" class="text-xs text-slate-500">
        {{ resumen.firmadas }} de {{ resumen.total }} firmadas<template v-if="resumen.modificadas"> · {{ resumen.modificadas }} con el documento modificado</template>
      </p>
    </div>

    <p v-if="cargando" class="text-sm text-slate-500">Consultando firmas...</p>

    <template v-else>
      <p class="rounded-lg bg-slate-50 p-2.5 text-xs text-slate-600">
        La autorización de tratamiento de datos se firma primero: sin ella no se pueden capturar huellas.
        Las firmas se guardan cifradas y se ven en el documento solo con permiso.
      </p>

      <article v-for="item in documentosConFirmas" :key="item.documento.tipo_documento_id" class="flex flex-col gap-2">
        <h4 class="text-xs font-semibold uppercase tracking-wide text-slate-500">{{ item.documento.tipo_documento }}</h4>
        <ul class="divide-y divide-slate-100 rounded-lg border border-slate-200">
          <li v-for="espacio in item.estado.firmas" :key="espacio.clave" class="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5">
            <div class="min-w-0">
              <p class="text-sm font-medium text-slate-900">{{ espacio.etiqueta }}</p>
              <p class="text-xs text-slate-500">
                {{ rolFirmaLabel(espacio.rol) }}<template v-if="espacio.con_huella"> · con huella</template>
                <template v-if="espacio.captura">
                  · {{ capturaDetalle(espacio.captura) }} · {{ fechaHoraLocal(espacio.captura.capturado_at) }}
                </template>
              </p>
            </div>

            <div class="flex items-center gap-2">
              <span class="inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium" :class="estadoFirmaClass(espacio)">
                {{ estadoFirmaTexto(espacio) }}
              </span>
              <!-- Un funcionario firma con la firma registrada en su ficha, no se captura aquí -->
              <template v-if="espacio.rol !== ROL_FIRMA.FUNCIONARIO">
                <button
                  v-if="puedeCapturar && espacio.requerida"
                  type="button"
                  class="rounded-md border border-[#213360] px-2.5 py-1 text-xs font-medium text-[#213360] transition-colors hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  @click="abrirCaptura(item, espacio)"
                >
                  {{ espacio.firmado ? 'Volver a capturar' : 'Capturar' }}
                </button>
                <button
                  v-if="puedeRevocar && espacio.captura"
                  type="button"
                  :disabled="revocando === espacio.captura.id"
                  class="rounded-md px-2.5 py-1 text-xs font-medium text-red-700 transition-colors hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-500 disabled:opacity-50"
                  @click="revocar(item, espacio)"
                >
                  Revocar
                </button>
              </template>
            </div>
          </li>
        </ul>
      </article>

      <p v-if="error" class="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">{{ error }}</p>
    </template>

    <FirmaCapturaModal
      v-model="capturaAbierta"
      :espacio="espacioActivo"
      :documento="documentoActivo"
      :matricula-id="matriculaId"
      :huella-permitida="reglaActiva.permitida"
      :motivo-huella="reglaActiva.motivo"
      @capturada="alCapturar"
    />
  </section>
</template>

<script setup>
/**
 * Estado de las firmas y huellas de los documentos de una matrícula, con la captura (tableta y lector
 * de huellas) y la revocación. Solo lista los documentos cuya versión vigente define espacios de firma.
 *
 * Emite `actualizado` con el tipo de documento cuando cambia una firma, para que el padre vuelva a
 * armar el documento mostrado (las firmas se dibujan al imprimir).
 */
import { ref, computed, watch } from 'vue'
import docFirmaService from '@/services/docFirmaService.js'
import { useConfirm }  from '@/composables/useConfirm.js'
import { fechaHoraLocal } from '@/utils/documentacion.js'
import {
  ROL_FIRMA, CODIGO_AUTORIZACION_DATOS, rolFirmaLabel, estadoFirmaTexto, estadoFirmaClass,
  resumenEstadoFirmas, ordenarParaCaptura, reglaHuella, documentoFirmado,
} from '@/utils/firmas.js'
import FirmaCapturaModal from '@/components/firmas/FirmaCapturaModal.vue'

const props = defineProps({
  matriculaId: { type: Number, required: true },
  /** Documentos generados para la matrícula (`tipo_documento_id`, `codigo`, `tipo_documento`). */
  documentos:  { type: Array, default: () => [] },
  puedeCapturar: { type: Boolean, default: false },
  puedeRevocar:  { type: Boolean, default: false },
})
const emit = defineEmits(['actualizado'])

const { confirm } = useConfirm()

/** Estado por documento: `[{ documento, estado: { firmas: [...] } }]`, la autorización primero. */
const estados  = ref([])
const cargando = ref(false)
const error    = ref('')
const revocando = ref(null)

const documentosConFirmas = computed(() => estados.value.filter(({ estado }) => estado.firmas.length))

const resumen = computed(() => resumenEstadoFirmas(documentosConFirmas.value.flatMap(({ estado }) => estado.firmas)))

const autorizacion = computed(() => {
  const item = estados.value.find(({ documento }) => documento.codigo === CODIGO_AUTORIZACION_DATOS)
  return { presente: !!item, firmada: documentoFirmado(item?.estado.firmas) }
})

const capturaDetalle = (captura) => {
  const partes = []
  if (captura.con_firma) partes.push('firma')
  if (captura.con_huella) partes.push('huella')
  return `${partes.join(' y ')} · firmó ${rolFirmaLabel(captura.rol).toLowerCase()}`
}

async function cargar() {
  cargando.value = true
  error.value    = ''
  const documentos = ordenarParaCaptura(props.documentos)
  const resultados = await Promise.allSettled(
    documentos.map((documento) => docFirmaService.getEstado(
      { tipo_documento_id: documento.tipo_documento_id, entidad_id: props.matriculaId },
      { _silent: true },
    )),
  )
  // Un documento sin plantilla vigente o sin permiso simplemente no muestra firmas.
  estados.value = resultados
    .map((resultado, i) => (resultado.status === 'fulfilled'
      ? { documento: documentos[i], estado: { firmas: resultado.value.data?.firmas ?? [] } }
      : null))
    .filter(Boolean)
  cargando.value = false
}

watch(() => [props.matriculaId, props.documentos], () => {
  if (props.documentos.length) cargar()
}, { immediate: true })

// ─── Captura ──────────────────────────────────────────────────────────────────
const capturaAbierta  = ref(false)
const documentoActivo = ref(null)
const espacioActivo   = ref(null)

const reglaActiva = computed(() => reglaHuella(documentoActivo.value?.codigo, autorizacion.value))

function abrirCaptura(item, espacio) {
  documentoActivo.value = item.documento
  espacioActivo.value   = espacio
  capturaAbierta.value  = true
}

async function alCapturar(tipoDocumentoId) {
  await cargar()
  emit('actualizado', tipoDocumentoId)
}

async function revocar(item, espacio) {
  const mensaje = `¿Revocar la firma de «${espacio.etiqueta}»? El espacio vuelve a quedar por firmar y la captura queda en el historial.`
  if (!await confirm(mensaje, { title: 'Revocar firma', confirmLabel: 'Revocar' })) return

  revocando.value = espacio.captura.id
  error.value     = ''
  try {
    await docFirmaService.revocar(espacio.captura.id)
    await cargar()
    emit('actualizado', item.documento.tipo_documento_id)
  } catch (e) {
    error.value = e?.response?.data?.message ?? 'No se pudo revocar la firma.'
  } finally {
    revocando.value = null
  }
}
</script>

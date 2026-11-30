<template>
  <div class="flex flex-col gap-2">
    <div class="relative overflow-hidden rounded-lg border-2 border-dashed border-slate-300 bg-white" :class="{ 'opacity-60': disabled }">
      <canvas
        ref="canvasRef"
        :width="area.ancho"
        :height="area.alto"
        class="block w-full touch-none select-none"
        :style="{ aspectRatio: `${area.ancho} / ${area.alto}`, cursor: disabled ? 'not-allowed' : 'crosshair' }"
        role="img"
        aria-label="Área de firma"
        @pointerdown="iniciarTrazo"
        @pointermove="continuarTrazo"
        @pointerup="terminarTrazo"
        @pointercancel="terminarTrazo"
        @pointerleave="terminarTrazo"
      />
      <p v-if="!puntos" class="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-slate-400">
        Firma aquí con el lápiz, el dedo o el mouse
      </p>
      <span class="pointer-events-none absolute inset-x-4 bottom-8 border-b border-slate-300" aria-hidden="true" />
    </div>

    <div class="flex items-center justify-between text-xs text-slate-500">
      <span>
        <template v-if="puntos">{{ modelValue.length }} {{ modelValue.length === 1 ? 'trazo' : 'trazos' }} · {{ puntos }} puntos</template>
        <template v-else>Sin firma</template>
      </span>
      <button
        type="button"
        :disabled="disabled || !puntos"
        class="rounded-md px-2.5 py-1 font-medium text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-40"
        @click="limpiar"
      >
        Borrar firma
      </button>
    </div>
  </div>
</template>

<script setup>
/**
 * Área de firma manuscrita. Captura **trazos** (puntos `x`, `y`, presión `p` y tiempo `t`), no una
 * imagen: así lo pide el backend, que vuelve a dibujar la firma al imprimir y la guarda cifrada.
 *
 * Usa eventos de puntero, por lo que sirve igual con lápiz de tableta, dedo o mouse. Cuando el
 * dispositivo informa presión (lápiz) se usa para el grosor de la línea.
 *
 * v-model: trazos `Array<Array<{ x, y, p, t }>>`. El tipo de dispositivo detectado sale por `dispositivo`.
 */
import { ref, computed, watch, onMounted } from 'vue'
import { AREA_FIRMA, contarPuntos, puntoDesdeEvento } from '@/utils/firmas.js'

const props = defineProps({
  modelValue: { type: Array, default: () => [] },
  area:       { type: Object, default: () => AREA_FIRMA },
  disabled:   { type: Boolean, default: false },
})
const emit = defineEmits(['update:modelValue', 'dispositivo'])

const DISPOSITIVOS = { pen: 'Tableta con lápiz', touch: 'Pantalla táctil', mouse: 'Mouse' }

const canvasRef = ref(null)
const puntos    = computed(() => contarPuntos(props.modelValue))

// Los trazos se acumulan en un arreglo propio y se emiten copias: el padre nunca muta el que se dibuja.
let trazos      = []
let trazoActual = null
let inicio      = 0

const contexto = () => canvasRef.value.getContext('2d')

function prepararLienzo() {
  const ctx = contexto()
  ctx.clearRect(0, 0, props.area.ancho, props.area.alto)
  ctx.lineCap     = 'round'
  ctx.lineJoin    = 'round'
  ctx.strokeStyle = '#111827'
}

/** Vuelve a dibujar todos los trazos (al restaurar una firma o tras borrar). */
function redibujar() {
  prepararLienzo()
  for (const trazo of trazos) trazo.forEach((punto, i) => dibujarSegmento(trazo[i - 1] ?? punto, punto))
}

function dibujarSegmento(desde, hasta) {
  const ctx = contexto()
  ctx.lineWidth = 1.5 + hasta.p * 2.5
  ctx.beginPath()
  ctx.moveTo(desde.x, desde.y)
  ctx.lineTo(hasta.x, hasta.y)
  ctx.stroke()
}

function puntoDe(evento) {
  return puntoDesdeEvento(evento, canvasRef.value.getBoundingClientRect(), props.area, performance.now() - inicio)
}

function iniciarTrazo(evento) {
  if (props.disabled) return
  if (!puntos.value && !trazoActual) inicio = performance.now()
  canvasRef.value.setPointerCapture(evento.pointerId)
  emit('dispositivo', DISPOSITIVOS[evento.pointerType] ?? 'Dispositivo de puntero')

  const punto = puntoDe(evento)
  trazoActual = [punto]
  trazos.push(trazoActual)
  dibujarSegmento(punto, punto)
}

function continuarTrazo(evento) {
  if (!trazoActual) return
  const anterior = trazoActual[trazoActual.length - 1]
  const punto    = puntoDe(evento)
  trazoActual.push(punto)
  dibujarSegmento(anterior, punto)
}

function terminarTrazo() {
  if (!trazoActual) return
  trazoActual = null
  emit('update:modelValue', trazos.map((trazo) => [...trazo]))
}

function limpiar() {
  trazos      = []
  trazoActual = null
  prepararLienzo()
  emit('update:modelValue', [])
}

// Un cambio externo (p. ej. el padre vacía la firma) se refleja en el lienzo.
watch(() => props.modelValue, (valor) => {
  if (trazoActual || valor === trazos) return
  if (!valor.length || contarPuntos(valor) !== contarPuntos(trazos)) {
    trazos = valor.map((trazo) => [...trazo])
    redibujar()
  }
})

onMounted(prepararLienzo)
</script>

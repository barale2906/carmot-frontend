<template>
  <div v-if="nivelacion" class="rounded-lg border p-4 text-sm" :class="clasePanel" aria-live="polite">
    <p class="font-medium">{{ nivelacion.mensaje }}</p>

    <template v-if="nivelacion.aplica">
      <!-- Tema en el que va cada ciclo a la fecha del traslado -->
      <dl class="mt-3 grid grid-cols-1 gap-3 text-slate-700 sm:grid-cols-2">
        <div>
          <dt class="text-xs font-medium uppercase tracking-wide text-slate-500">Tema que le sigue en su ciclo actual</dt>
          <dd>{{ descripcionTema(nivelacion.tema_actual_origen) }}</dd>
        </div>
        <div>
          <dt class="text-xs font-medium uppercase tracking-wide text-slate-500">Tema que sigue en el ciclo de destino</dt>
          <dd>{{ descripcionTema(nivelacion.tema_actual_destino) }}</dd>
        </div>
      </dl>

      <section
        v-for="seccion in secciones"
        :key="seccion.clave"
        class="mt-4"
        :aria-label="seccion.titulo"
      >
        <h4 class="font-semibold text-slate-900">
          {{ seccion.titulo }}
          <span class="font-normal text-slate-600">· {{ seccion.horas }} h</span>
        </h4>
        <p class="text-xs text-slate-600">{{ seccion.ayuda }}</p>
        <ul class="mt-2 space-y-2">
          <li v-for="modulo in seccion.modulos" :key="modulo.modulo_id" class="rounded-md bg-white/70 p-2">
            <p class="font-medium text-slate-800">{{ modulo.modulo }} <span class="font-normal text-slate-500">· {{ modulo.horas }} h</span></p>
            <ul class="mt-1 list-disc pl-5 text-slate-700">
              <li v-for="tema in modulo.temas" :key="tema.tema_id">
                {{ tema.tema }}
                <span class="text-xs text-slate-500">({{ tema.topico }} · {{ tema.horas }} h · {{ fechaCorta(tema.fecha_fin) }})</span>
              </li>
            </ul>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { fechaCorta } from '@/utils/crm.js'

/**
 * Resultado de cruzar la planeación de temas del ciclo de origen con la del ciclo de destino
 * (campo `nivelacion` de la simulación o del traslado). Es solo informativo.
 */
const props = defineProps({
  nivelacion: { type: Object, default: null }
})

const clasePanel = computed(() => {
  const n = props.nivelacion
  if (!n?.aplica) return 'border-slate-200 bg-slate-50 text-slate-700'
  if (n.requiere_nivelacion) return 'border-amber-300 bg-amber-50 text-amber-900'
  return n.coincide ? 'border-green-200 bg-green-50 text-green-900' : 'border-sky-200 bg-sky-50 text-sky-900'
})

/** Lo que falta dictar al estudiante y lo que repetirá, solo si hay algo. */
const secciones = computed(() => {
  const n = props.nivelacion
  return [
    { clave: 'faltante', titulo: 'Falta por dictar al estudiante', ayuda: 'Temas que el ciclo de destino ya dictó y el estudiante no vio.', modulos: n?.faltante_por_dictar ?? [], horas: n?.horas_faltantes ?? 0 },
    { clave: 'repite', titulo: 'El estudiante repetirá', ayuda: 'Temas que ya vio y el ciclo de destino todavía va a dictar.', modulos: n?.repite ?? [], horas: n?.horas_repite ?? 0 }
  ].filter((s) => s.modulos.length)
})

const descripcionTema = (tema) => (tema ? `${tema.tema} (${tema.modulo})` : 'Sin tema en curso ni por dictar')
</script>

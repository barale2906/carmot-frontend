<template>
  <ModalBase
    :model-value="modelValue"
    size="xl"
    title="Trasladar estudiante"
    :description="descripcion"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div v-if="matricula" class="flex flex-col gap-5 pb-2">
      <!-- Origen -->
      <section class="rounded-lg bg-slate-50 p-3 text-sm text-slate-700" aria-label="Ubicación actual">
        <p class="text-xs font-medium uppercase tracking-wide text-slate-500">Ubicación actual</p>
        <p class="mt-1">
          {{ nombreSede(matricula.sede_id) }} · {{ matricula.curso?.nombre ?? '—' }} · {{ matricula.ciclo?.nombre ?? '—' }}
        </p>
      </section>

      <!-- Destino -->
      <form class="grid grid-cols-1 gap-4 md:grid-cols-2" @submit.prevent="simular">
        <FormSelect v-model="form.sede_id" label="Sede de destino" required :options="opcionesSedes" :error="errores.sede_id?.[0]" />
        <FormSelect v-model="form.curso_id" label="Curso de destino" required :options="opcionesCursos" :error="errores.curso_id?.[0]" />

        <FormSelect
          v-model="form.ciclo_id"
          label="Ciclo de destino"
          required
          help="Ciclos activos de la sede y el curso elegidos, con su jornada."
          :options="ciclosOpciones"
          :disabled="cargandoOpciones || !ciclosOpciones.length"
          :placeholder="cargandoOpciones ? 'Cargando ciclos...' : 'Seleccione el ciclo'"
          :error="errores.ciclo_id?.[0]"
        />
        <FormSelect
          v-if="programacionesOpciones.length"
          v-model="form.programacion_id"
          label="Programación (jornada)"
          required
          :options="programacionesOpciones"
          :error="errores.programacion_id?.[0]"
        />
        <FormSelect
          v-if="admitePrecioDestino"
          v-model="form.lp_precio_producto_id"
          label="Precio de lista del destino"
          help="Opcional. Si el destino tiene otro precio, elígelo para que el estudiante pague la diferencia. Si no eliges ninguno, se asume que no hubo diferencia y la cartera pendiente pasa tal cual a la nueva sede."
          :options="preciosOpciones"
          :disabled="cargandoOpciones"
          :hint="!cargandoOpciones && preciosOpciones.length === 1 ? 'No hay precios vigentes para este curso en la sede.' : ''"
          :error="errores.lp_precio_producto_id?.[0]"
        />
        <FormInput
          v-model="form.fecha"
          type="date"
          label="Fecha del traslado"
          hint="Si se deja vacía, es hoy."
          :min="matricula.fecha_matricula"
          :error="errores.fecha?.[0]"
        />

        <p v-if="!cargandoOpciones && form.sede_id && form.curso_id && !ciclosOpciones.length" class="text-sm text-amber-700 md:col-span-2">
          No hay ciclos disponibles en esa sede y curso (deben estar activos, sin terminar y con las notas abiertas).
        </p>

        <label class="flex cursor-pointer items-start gap-3 text-sm text-slate-700 md:col-span-2">
          <input v-model="form.recalcular_descuentos" type="checkbox" class="mt-0.5 size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500" />
          <span>
            <span class="font-medium">Recalcular los descuentos con el destino</span>
            <span class="block text-xs text-slate-500">Si no lo marcas, se conservan los descuentos pactados al matricular.</span>
          </span>
        </label>
        <p v-if="errores.recalcular_descuentos" role="alert" class="text-xs text-red-600 md:col-span-2">{{ errores.recalcular_descuentos[0] }}</p>

        <div class="flex items-center gap-3 md:col-span-2">
          <button
            type="submit"
            :disabled="!puedeSimular"
            class="rounded-lg bg-[#213360] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1a294d] disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {{ simulando ? 'Calculando...' : 'Simular traslado' }}
          </button>
          <span v-if="tipo" class="inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium" :class="claseTipo(tipo)">{{ etiquetaTipo(tipo) }}</span>
        </div>
      </form>

      <p v-if="error || errores.matricula_id" role="alert" class="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
        {{ errores.matricula_id?.[0] ?? error }}
      </p>

      <!-- Resultado de la simulación -->
      <section v-if="simulacion" class="flex flex-col gap-4" aria-labelledby="traslado-resultado" aria-live="polite">
        <h3 id="traslado-resultado" class="text-sm font-semibold text-slate-900">
          Resultado: {{ simulacion.tipo_texto }}
          <span class="font-normal text-slate-500">
            · {{ simulacion.origen.ciclo.nombre }} → {{ simulacion.destino.ciclo.nombre }} ({{ simulacion.destino.sede.nombre }}) · desde {{ fechaCorta(simulacion.fecha) }}
          </span>
        </h3>

        <TrasladoFinancieroPanel :financiero="simulacion.financiero" :ocultar-cuotas-nuevas="form.acordar_plan" />

        <!-- Acuerdos que solo hace quien tiene el permiso especial -->
        <template v-if="puedeAcordarPago">
          <label v-if="simulacion.financiero.regenera_cartera" class="flex cursor-pointer items-start gap-3 text-sm text-slate-700">
            <input v-model="form.acordar_plan" type="checkbox" class="mt-0.5 size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500" />
            <span>
              <span class="font-medium">Acordar el plan de pagos con el estudiante</span>
              <span class="block text-xs text-slate-500">Reemplaza las cuotas propuestas por las que se acuerden.</span>
            </span>
          </label>
          <TrasladoPlanPagos
            v-if="form.acordar_plan"
            :cuotas="form.cuotas"
            :propuesto="simulacion.financiero.saldo_nuevo"
            :error="errores.cuotas?.[0] ?? ''"
            @agregar="agregarCuota"
            @quitar="quitarCuota"
          />
          <label v-if="simulacion.financiero.tarifa_traslado > 0" class="flex cursor-pointer items-start gap-3 text-sm text-slate-700">
            <input v-model="form.condonar_costo" type="checkbox" class="mt-0.5 size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500" />
            <span>
              <span class="font-medium">Condonar el cobro del traslado (${{ formatMoney(simulacion.financiero.tarifa_traslado) }})</span>
              <span class="block text-xs text-slate-500">Cambiar esta opción obliga a simular de nuevo.</span>
            </span>
          </label>
        </template>

        <TrasladoNivelacionPanel :nivelacion="simulacion.nivelacion" />
        <p v-if="simulacion.nivelacion?.requiere_nivelacion" class="text-xs text-slate-500">
          La nivelación no impide el traslado: quedará pendiente para que coordinación defina cómo nivelar al estudiante.
        </p>

        <div>
          <FormTextarea v-model="form.motivo" label="Motivo del traslado" required :rows="3" maxlength="1000" placeholder="Ej: Cambio de domicilio del estudiante." />
          <p v-if="errores.motivo" role="alert" class="mt-1 text-xs text-red-600">{{ errores.motivo[0] }}</p>
        </div>
      </section>

      <!-- Traslados anteriores de la matrícula -->
      <section aria-labelledby="traslado-historial">
        <h3 id="traslado-historial" class="mb-2 text-sm font-semibold text-slate-900">Traslados anteriores</h3>
        <p v-if="cargandoHistorial" class="text-sm text-slate-500">Cargando historial...</p>
        <p v-else-if="!historial.length" class="text-sm text-slate-400">Esta matrícula no se ha trasladado.</p>
        <ol v-else class="space-y-2">
          <li v-for="item in historial" :key="item.id" class="rounded-lg border border-slate-200 p-3 text-sm">
            <p class="flex flex-wrap items-center gap-2 text-slate-800">
              <span class="inline-flex rounded-full px-2 py-0.5 text-xs font-medium" :class="claseTipo(item.tipo)">{{ item.tipo_texto }}</span>
              {{ item.origen.ciclo.nombre }} → <strong>{{ item.destino.ciclo.nombre }}</strong>
              <span class="text-xs text-slate-400">· {{ fechaCorta(item.fecha) }} · {{ item.usuario?.name ?? '—' }}</span>
              <span class="inline-flex rounded-full px-2 py-0.5 text-xs font-medium" :class="estadoNivelacion(item).clase">
                Nivelación: {{ estadoNivelacion(item).texto }}
              </span>
            </p>
            <p class="mt-1 text-slate-600">{{ item.motivo }}</p>
          </li>
        </ol>
      </section>
    </div>

    <template #footer>
      <button
        type="button"
        class="rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
        @click="emit('update:modelValue', false)"
      >
        Cerrar
      </button>
      <button
        type="button"
        :disabled="!puedeRegistrar"
        class="rounded-lg bg-[#213360] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1a294d] disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
        @click="guardar"
      >
        {{ registrando ? 'Registrando...' : 'Registrar traslado' }}
      </button>
    </template>
  </ModalBase>
</template>

<script setup>
import { computed, watch } from 'vue'
import ModalBase    from '@/components/ModalBase.vue'
import FormSelect   from '@/components/forms/FormSelect.vue'
import FormInput    from '@/components/forms/FormInput.vue'
import FormTextarea from '@/components/forms/FormTextarea.vue'
import TrasladoFinancieroPanel from '@/components/traslados/TrasladoFinancieroPanel.vue'
import TrasladoNivelacionPanel from '@/components/traslados/TrasladoNivelacionPanel.vue'
import TrasladoPlanPagos       from '@/components/traslados/TrasladoPlanPagos.vue'
import { useTrasladoMatricula } from '@/composables/useTrasladoMatricula.js'
import { fechaCorta } from '@/utils/crm.js'
import { formatMoney } from '@/utils/formatters.js'
import { etiquetaTipo, claseTipo, estadoNivelacion } from '@/utils/traslados.js'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  /** Matrícula del listado (MatriculaResource). */
  matricula:  { type: Object,  default: null },
  /** Sedes y cursos para elegir el destino ({ id, nombre }). */
  sedes:      { type: Array,   default: () => [] },
  cursos:     { type: Array,   default: () => [] },
  /** Acordar el plan de pagos y condonar el cobro (permiso tra_trasladoPagoAcordado). */
  puedeAcordarPago: { type: Boolean, default: false }
})
const emit = defineEmits(['update:modelValue', 'saved'])

const {
  form, simulacion, historial, errores, error, tipo,
  cargandoOpciones, cargandoHistorial, simulando, registrando,
  admitePrecioDestino, ciclosOpciones, preciosOpciones, programacionesOpciones,
  puedeSimular, puedeRegistrar,
  abrir, simular, registrar, agregarCuota, quitarCuota
} = useTrasladoMatricula()

const opcionesSedes  = computed(() => props.sedes.map((s) => ({ value: String(s.id), label: s.nombre })))
const opcionesCursos = computed(() => props.cursos.map((c) => ({ value: String(c.id), label: c.nombre })))
const nombreSede     = (id) => props.sedes.find((s) => s.id === id)?.nombre ?? '—'

const descripcion = computed(() =>
  props.matricula ? `${props.matricula.estudiante?.name ?? 'Estudiante'} · ${props.matricula.curso?.nombre ?? ''}` : ''
)

watch(() => [props.modelValue, props.matricula?.id], ([abierto]) => {
  if (abierto && props.matricula) abrir(props.matricula)
})

async function guardar() {
  const traslado = await registrar()
  if (!traslado) return
  emit('saved', traslado)
  emit('update:modelValue', false)
}
</script>

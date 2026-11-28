<template>
  <div v-if="financiero" class="rounded-lg border border-slate-200 p-4 text-sm">
    <h4 class="mb-3 font-semibold text-slate-900">Cartera</h4>

    <p v-if="!financiero.regenera_cartera && !(financiero.costo_traslado > 0)" class="text-slate-600">
      El traslado no cambia la cartera de la matrícula.
    </p>

    <dl class="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
      <div v-for="dato in datos" :key="dato.etiqueta">
        <dt class="text-xs text-slate-500">{{ dato.etiqueta }}</dt>
        <dd class="font-medium text-slate-900">{{ dato.valor }}</dd>
      </div>
    </dl>

    <p v-if="financiero.regenera_cartera" class="mt-3 text-xs text-slate-500">
      Lo ya pagado se queda en la sede de origen y no se devuelve nada. Lo pendiente se cancela allí y
      {{ financiero.cambia_precio ? 'el saldo nuevo se cobra' : 'pasa tal cual, con los mismos valores y vencimientos,' }} en la sede de destino.
    </p>
    <p v-if="financiero.mora_pendiente > 0" class="mt-2 rounded-md bg-amber-50 p-2 text-xs text-amber-800">
      Las cuotas que se cancelan tienen mora acumulada de ${{ formatMoney(financiero.mora_pendiente) }}; no se traslada ni se cobra.
    </p>

    <div v-if="financiero.carteras_a_cancelar?.length" class="mt-4">
      <h5 class="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">Se cancelan en la sede de origen</h5>
      <ul class="divide-y divide-slate-100 rounded-md border border-slate-200">
        <li v-for="c in financiero.carteras_a_cancelar" :key="c.id" class="flex justify-between gap-3 px-3 py-1.5 text-slate-700">
          <span>{{ c.concepto }} #{{ c.numero_cuota }} · vence {{ fechaCorta(c.fecha_vencimiento) }}</span>
          <span class="font-medium">${{ formatMoney(c.saldo) }}</span>
        </li>
      </ul>
    </div>

    <div v-if="mostrarCuotasNuevas" class="mt-4">
      <h5 class="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">Se generan en la sede de destino</h5>
      <ul class="divide-y divide-slate-100 rounded-md border border-slate-200">
        <li v-for="c in financiero.cuotas_nuevas" :key="c.numero_cuota" class="flex justify-between gap-3 px-3 py-1.5 text-slate-700">
          <span>Cuota #{{ c.numero_cuota }} · vence {{ fechaCorta(c.fecha_vencimiento) }}</span>
          <span class="font-medium">${{ formatMoney(c.valor) }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { fechaCorta } from '@/utils/crm.js'
import { formatMoney } from '@/utils/formatters.js'

/**
 * Parte financiera de la simulación de un traslado (`financiero`): lo pagado, lo que se cancela,
 * el saldo nuevo y el cobro del traslado.
 */
const props = defineProps({
  financiero: { type: Object, default: null },
  /** Oculta el detalle de cuotas nuevas cuando el plan se está editando aparte. */
  ocultarCuotasNuevas: { type: Boolean, default: false }
})

const mostrarCuotasNuevas = computed(() => !props.ocultarCuotasNuevas && props.financiero?.cuotas_nuevas?.length)

const dinero = (valor) => `$${formatMoney(valor)}`

const datos = computed(() => {
  const f = props.financiero
  if (!f) return []
  return [
    f.regenera_cartera && { etiqueta: 'Ya pagado (no se traslada)', valor: dinero(f.valor_pagado) },
    f.regenera_cartera && { etiqueta: 'Precio del destino', valor: f.cambia_precio ? dinero(f.precio_destino) : 'Sin cambio' },
    f.regenera_cartera && { etiqueta: 'Saldo que se cancela', valor: dinero(f.saldo_anulado) },
    f.regenera_cartera && { etiqueta: 'Saldo nuevo a pagar', valor: dinero(f.saldo_nuevo) },
    { etiqueta: 'Cobro del traslado', valor: f.costo_traslado > 0 ? dinero(f.costo_traslado) : 'Sin cobro' }
  ].filter(Boolean)
})
</script>

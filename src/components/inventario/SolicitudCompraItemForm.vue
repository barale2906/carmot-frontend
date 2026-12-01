<template>
  <article class="rounded-[14px] border border-black/10 bg-white p-4" :aria-label="`Elemento ${numero}`">
    <header class="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h3 class="text-sm font-medium text-slate-900">Elemento {{ numero }}</h3>
      <button
        v-if="puedeQuitar"
        type="button"
        class="flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-slate-500 hover:bg-red-100 hover:text-red-700 focus:outline-none focus:ring-2 focus:ring-red-500"
        @click="emit('quitar')"
      >
        <NavIcon name="trash" class="size-4" /> Quitar
      </button>
    </header>

    <!-- Origen del elemento: exactamente uno de los tres -->
    <div class="mb-4 inline-flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1" role="group" aria-label="Origen del elemento">
      <button
        v-for="opcion in opcionesOrigen"
        :key="opcion.valor"
        type="button"
        :disabled="opcion.deshabilitado"
        :title="opcion.deshabilitado ? 'Tu rol no tiene permiso para esta opción.' : undefined"
        class="rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
        :class="item.origen === opcion.valor ? 'bg-white text-[#213360] shadow-sm' : 'text-slate-600 hover:text-slate-900'"
        :aria-pressed="item.origen === opcion.valor"
        @click="item.origen = opcion.valor"
      >
        {{ opcion.label }}
      </button>
    </div>

    <div class="flex flex-col gap-4">
      <!-- Origen 1: producto del catálogo de inventario -->
      <div v-if="item.origen === ORIGENES.INVENTARIO">
        <InvProductoBuscador
          label="Producto del inventario"
          placeholder="Buscar por nombre o código..."
          :selected-product="item.producto"
          @select="producto => item.producto = producto"
          @clear="item.producto = null"
        />
        <p v-if="errors.producto" role="alert" class="mt-1 text-xs text-red-600">{{ errors.producto }}</p>
      </div>

      <!-- Origen 2: producto alterno ya registrado -->
      <div v-else-if="item.origen === ORIGENES.ALTERNO" class="flex flex-col gap-2">
        <label class="text-sm font-medium text-slate-900">Producto alterno registrado</label>
        <SearchableSelect
          :model-value="item.productoAlterno?.id ?? null"
          :options="opcionesAlternos"
          :selected-option="item.productoAlterno ? aOpcion(item.productoAlterno) : null"
          placeholder="Buscar producto alterno..."
          search-placeholder="Buscar por nombre..."
          empty-text="No hay productos alternos con ese nombre."
          variant="outline"
          @select="opcion => item.productoAlterno = opcion.raw"
        />
        <p v-if="errors.producto" role="alert" class="text-xs text-red-600">{{ errors.producto }}</p>
        <p v-if="item.productoAlterno" class="text-xs text-slate-500">
          {{ etiquetaGrupo(item.productoAlterno.grupo) }}
          <template v-if="item.productoAlterno.precio_estimado"> · Precio estimado $ {{ formatMoney(item.productoAlterno.precio_estimado) }}</template>
          <template v-if="item.productoAlterno.fuentes_compra?.length"> · {{ item.productoAlterno.fuentes_compra.map(f => f.lugar).join(', ') }}</template>
        </p>
      </div>

      <!-- Origen 3: elemento nuevo (se registra en la base alterna al guardar) -->
      <div v-else class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormInput
          v-model="item.nuevo.nombre"
          label="Nombre del elemento"
          placeholder="Ej: Punta lógica AUTEL PS100"
          maxlength="255"
          required
          :error="errors.nombre"
        />
        <FormSelect
          v-model="item.nuevo.grupo"
          label="Clasificación"
          placeholder="Seleccionar..."
          :options="gruposOpciones"
          required
          :error="errors.grupo"
        />
        <FormInput
          v-model="item.nuevo.precio_estimado"
          label="Precio estimado"
          type="number"
          min="0"
          step="0.01"
          :error="errors['nuevo.precio_estimado']"
        />
        <FormInput
          v-model="item.nuevo.descripcion"
          label="Descripción"
          placeholder="Características, referencia, marca..."
          :error="errors['nuevo.descripcion']"
        />
        <div class="sm:col-span-2">
          <FuentesCompraEditor v-model="item.nuevo.fuentes_compra" :errors="erroresFuentes" />
        </div>
      </div>

      <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <FormInput
          v-model="item.cantidad"
          label="Cantidad"
          type="number"
          min="1"
          step="1"
          required
          :error="errors.cantidad"
        />
        <FormInput
          v-model="item.aplicacion"
          label="Vehículo / motor"
          placeholder="Ej: maqueta práctica"
          maxlength="255"
          class="sm:col-span-2"
          :error="errors.aplicacion"
        />
      </div>

      <FormTextarea
        v-model="item.detalle"
        label="Detalle del elemento"
        placeholder="Ej: va dentro del distribuidor, adjunto foto"
        :rows="2"
      />
      <FormTextarea
        v-model="item.justificacion"
        :label="item.origen === ORIGENES.INVENTARIO ? 'Justificación (opcional)' : 'Justificación'"
        placeholder="¿Para qué se necesita?"
        :required="item.origen !== ORIGENES.INVENTARIO"
        :rows="2"
      />
      <p v-if="errors.justificacion" role="alert" class="-mt-3 text-xs text-red-600">{{ errors.justificacion }}</p>
      <FormInput
        v-model="item.enlace_referencia"
        label="Link de referencia o compra"
        placeholder="https://..."
        :error="errors.enlace_referencia"
      />
    </div>
  </article>
</template>

<script setup>
/**
 * Fila editable del formulario de solicitud de compra (una fila del formato F-CO-06).
 * Edita en sitio el objeto `item` del formulario (ver `itemVacio` en utils/solicitudesCompra.js).
 *
 * @emits quitar  Se pidió eliminar la fila
 */
import { computed } from 'vue'
import FormInput    from '@/components/forms/FormInput.vue'
import FormSelect   from '@/components/forms/FormSelect.vue'
import FormTextarea from '@/components/forms/FormTextarea.vue'
import SearchableSelect from '@/components/forms/SearchableSelect.vue'
import NavIcon      from '@/components/icons/NavIcon.vue'
import InvProductoBuscador from '@/components/inventario/InvProductoBuscador.vue'
import FuentesCompraEditor from '@/components/inventario/FuentesCompraEditor.vue'
import { ORIGENES, GRUPOS, etiquetaGrupo } from '@/utils/solicitudesCompra.js'
import { formatMoney } from '@/utils/formatters.js'

const props = defineProps({
  item:    { type: Object, required: true },
  numero:  { type: Number, default: 1 },
  /** Productos alternos activos para elegir uno ya registrado. */
  alternos: { type: Array, default: () => [] },
  /** Clasificaciones (`grupos` de `solicitudes-compra/filters`). */
  grupos:  { type: Array, default: () => Object.keys(GRUPOS) },
  /** El rol puede buscar en el catálogo de inventario (`inv_productos`). */
  puedeCatalogo: { type: Boolean, default: true },
  /** El rol puede ver los productos alternos registrados (`inv_productosAlternos`). */
  puedeAlternos: { type: Boolean, default: true },
  puedeQuitar:   { type: Boolean, default: true },
  /** Errores de la fila por campo (validación previa o del backend). */
  errors: { type: Object, default: () => ({}) }
})
const emit = defineEmits(['quitar'])

const opcionesOrigen = computed(() => [
  { valor: ORIGENES.INVENTARIO, label: 'Catálogo de inventario', deshabilitado: !props.puedeCatalogo },
  { valor: ORIGENES.ALTERNO,    label: 'Alterno registrado',     deshabilitado: !props.puedeAlternos },
  { valor: ORIGENES.NUEVO,      label: 'Elemento nuevo',         deshabilitado: false }
])

const gruposOpciones = computed(() => props.grupos.map(grupo => ({ value: grupo, label: etiquetaGrupo(grupo) })))

function aOpcion(alterno) {
  return { value: alterno.id, label: alterno.nombre, description: etiquetaGrupo(alterno.grupo), raw: alterno }
}
const opcionesAlternos = computed(() => props.alternos.map(aOpcion))

/** `nuevo.fuentes_compra.M.url` del backend → `M.url` del editor. */
const erroresFuentes = computed(() =>
  Object.fromEntries(
    Object.entries(props.errors)
      .filter(([clave]) => clave.startsWith('nuevo.fuentes_compra.'))
      .map(([clave, mensaje]) => [clave.replace('nuevo.fuentes_compra.', ''), mensaje])
  )
)
</script>

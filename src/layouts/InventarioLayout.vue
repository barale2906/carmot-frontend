<template>
  <div class="space-y-6">
    <header class="border-b border-black/10 pb-6">
      <h1 class="text-xl font-medium text-slate-900">
        {{ currentGroup.title }}
      </h1>
      <p class="mt-1 text-sm text-slate-500">
        {{ currentGroup.description }}
      </p>
      <FormulariosNav :items="currentGroup.items" class="mt-4" />
    </header>
    <router-view />
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FormulariosNav from '@/components/forms/FormulariosNav.vue'

const route = useRoute()

const groups = [
  {
    routes: [
      '/inventario/categorias',
      '/inventario/unidades-medida',
      '/inventario/productos',
      '/inventario/almacenes',
      '/inventario/proveedores',
    ],
    title: 'Catálogos de inventario',
    description: 'Gestiona categorías, unidades de medida, productos, almacenes y proveedores.',
    items: [
      { label: 'Categorías',       to: '/inventario/categorias' },
      { label: 'Unidades medida',  to: '/inventario/unidades-medida' },
      { label: 'Productos',        to: '/inventario/productos' },
      { label: 'Almacenes',        to: '/inventario/almacenes' },
      { label: 'Proveedores',      to: '/inventario/proveedores' },
    ],
  },
  {
    routes: [
      '/inventario/stock',
      '/inventario/movimientos',
    ],
    title: 'Stock y movimientos',
    description: 'Consulta el stock disponible y registra movimientos de entrada, salida y ajuste.',
    items: [
      { label: 'Stock',       to: '/inventario/stock' },
      { label: 'Movimientos', to: '/inventario/movimientos' },
    ],
  },
  {
    routes: [
      '/inventario/ventas',
      '/inventario/entregas',
    ],
    title: 'Ventas y entregas',
    description: 'Registra nuevas ventas, gestiona pedidos activos y despacha entregas pendientes.',
    items: [
      { label: 'Caja / Ventas', to: '/inventario/ventas' },
      { label: 'Entregas',      to: '/inventario/entregas' },
    ],
  },
  {
    routes: [
      '/inventario/precios',
      '/inventario/recibos-pago',
      '/inventario/transferencias',
    ],
    title: 'Facturación de inventario',
    description: 'Gestiona los precios de venta, consulta los recibos de pago emitidos y aprueba transferencias pendientes.',
    items: [
      { label: 'Precios de venta',  to: '/inventario/precios' },
      { label: 'Recibos de pago',   to: '/inventario/recibos-pago' },
      { label: 'Transferencias',    to: '/inventario/transferencias' },
    ],
  },
  {
    routes: ['/inventario/ordenes-compra'],
    title: 'Órdenes de compra',
    description: 'Crea y gestiona órdenes de compra a proveedores para reabastecer el inventario.',
    items: [
      { label: 'Órdenes de compra', to: '/inventario/ordenes-compra' },
    ],
  },
  {
    routes: [
      '/inventario/solicitudes-compra',
      '/inventario/productos-alternos',
    ],
    title: 'Solicitudes de compra',
    description: 'Pide repuestos, herramientas e insumos para las clases y gestiona los productos de compra ocasional.',
    items: [
      { label: 'Solicitudes de compra', to: '/inventario/solicitudes-compra' },
      { label: 'Productos alternos',    to: '/inventario/productos-alternos' },
    ],
  },
]

const fallback = {
  title: 'Inventario',
  description: 'Gestiona el módulo de inventario.',
  items: [],
}

// Las pantallas de una solicitud (nueva, detalle, editar) cuelgan de la ruta del grupo
const perteneceARuta = (ruta) => route.path === ruta || route.path.startsWith(`${ruta}/`)

const currentGroup = computed(() =>
  groups.find((g) => g.routes.some(perteneceARuta)) ?? fallback
)
</script>

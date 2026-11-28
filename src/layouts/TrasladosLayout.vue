<template>
  <div class="space-y-6">
    <header class="border-b border-black/10 pb-6">
      <h1 class="text-xl font-medium text-slate-900">
        Traslados de estudiantes
      </h1>
      <p class="mt-1 text-sm text-slate-500">
        Cambios de programación, de curso o de sede de una matrícula, con su efecto en la cartera y el seguimiento de la nivelación.
      </p>
      <FormulariosNav v-if="navItems.length > 1" :items="navItems" class="mt-4" />
    </header>
    <router-view />
  </div>
</template>

<script setup>
import { computed, onMounted } from 'vue'
import FormulariosNav  from '@/components/forms/FormulariosNav.vue'
import { usePermisos } from '@/composables/usePermisos.js'

const { can, loadPermisos } = usePermisos()

onMounted(() => loadPermisos().catch(() => {}))

const navItems = computed(() => [
  can('tra_traslados')          && { label: 'Traslados', to: '/traslados', exact: true },
  can('tra_trasladoNivelacion') && { label: 'Nivelaciones pendientes', to: '/traslados/nivelaciones' }
].filter(Boolean))
</script>

<template>
  <div class="flex flex-col gap-6">

    <!-- ── Estadísticas ─────────────────────────────────────────────────────── -->
    <section v-if="!apiError" aria-labelledby="stats-cartera-heading">
      <h2 id="stats-cartera-heading" class="sr-only">Resumen de cartera</h2>
      <ul class="grid grid-cols-[repeat(auto-fit,minmax(12rem,1fr))] gap-4" role="list">
        <li role="listitem">
          <StatCard title="Total cuotas"  :value="stats.total"     description="Cuotas registradas"      icon="cartera"       icon-variant="blue" />
        </li>
        <li role="listitem">
          <StatCard title="Activas"       :value="stats.activas"   description="Pendientes de pago"      icon="pendientes"    icon-variant="blue" />
        </li>
        <li role="listitem">
          <StatCard title="Abonadas"      :value="stats.abonadas"  description="Con pagos parciales"     icon="disponible"    icon-variant="blue" />
        </li>
        <li role="listitem">
          <StatCard title="Cerradas"      :value="stats.cerradas"  description="Saldo en cero"           icon="activos"       icon-variant="blue" />
        </li>
        <li role="listitem">
          <StatCard title="Por cobrar"    :value="`$ ${formatMoney(stats.totalSaldo)}`" description="Saldo total pendiente" icon="cartera" icon-variant="amber" />
        </li>
        <li role="listitem">
          <StatCard title="Plazos acordados" :value="stats.prorrogas" :description="`${stats.prorrogasIncumplidas} incumplidos`" icon="pendientes" icon-variant="amber" />
        </li>
      </ul>
    </section>

    <!-- ── API no disponible ─────────────────────────────────────────────────── -->
    <section v-if="apiError" class="rounded-[14px] border border-amber-200 bg-amber-50 p-6">
      <p class="text-sm text-amber-800">{{ apiError }}</p>
      <p class="mt-2 text-xs text-amber-700">
        Verifica que el endpoint
        <code class="rounded bg-amber-200 px-1">/api/financiero/carteras</code>
        esté disponible.
      </p>
    </section>

    <template v-else>

      <!-- ── Filtros ──────────────────────────────────────────────────────── -->
      <section aria-labelledby="filtros-cartera-heading" class="rounded-[14px] border border-black/10 bg-white p-6">
        <h2 id="filtros-cartera-heading" class="sr-only">Filtros de cartera</h2>
        <div class="flex flex-wrap items-end gap-4">

          <!-- Búsqueda de estudiante por nombre o documento -->
          <FilterField size="search">
            <div class="flex flex-col gap-2">
              <span class="flex items-center gap-1 text-sm font-medium text-slate-900">
                Estudiante:
                <FormFieldHelp text="Busca por nombre completo o número de documento. Escribe al menos 2 caracteres para ver sugerencias." />
              </span>

              <!-- Estudiante seleccionado -->
              <div
                v-if="estudianteSeleccionado"
                class="flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3"
              >
                <div class="min-w-0 flex-1">
                  <span class="block truncate text-sm font-medium text-slate-900">{{ estudianteSeleccionado.nombre }}</span>
                </div>
                <button
                  type="button"
                  class="shrink-0 rounded p-0.5 text-slate-400 transition-colors hover:text-slate-600 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  title="Limpiar filtro de estudiante"
                  @click="limpiarEstudiante"
                >
                  <NavIcon name="close" class="size-3.5" />
                </button>
              </div>

              <!-- Input de búsqueda -->
              <div v-else class="relative">
                <span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true">
                  <NavIcon name="search" class="size-4" />
                </span>
                <input
                  v-model="busquedaEst"
                  type="search"
                  placeholder="Nombre o documento..."
                  autocomplete="off"
                  role="combobox"
                  aria-expanded="true"
                  :aria-controls="idListaEst"
                  :aria-activedescendant="resultadosEst.length ? idOpcionEst(indiceActivoEst) : undefined"
                  class="w-full rounded-lg border-0 bg-[#f3f3f5] py-2 pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  @input="onBusquedaEstInput"
                  @keydown="alPresionarTeclaEst"
                />
                <!-- Dropdown de resultados -->
                <div
                  v-if="resultadosEst.length || buscandoEst || sinResultadosEst"
                  class="absolute left-0 top-full z-10 mt-1 w-full overflow-hidden rounded-lg border border-black/10 bg-white shadow-lg"
                >
                  <div v-if="buscandoEst" class="px-4 py-3 text-sm text-slate-500">Buscando...</div>
                  <div v-else-if="resultadosEst.length" :id="idListaEst" role="listbox" aria-label="Estudiantes encontrados">
                    <button
                      v-for="(est, i) in resultadosEst"
                      :id="idOpcionEst(i)"
                      :key="est.id"
                      type="button"
                      role="option"
                      tabindex="-1"
                      :aria-selected="i === indiceActivoEst"
                      class="flex w-full items-center justify-between border-b border-black/5 px-4 py-3 text-left text-sm transition-colors last:border-0 focus:outline-none"
                      :class="i === indiceActivoEst ? 'bg-blue-50' : 'hover:bg-slate-50'"
                      @mousemove="indiceActivoEst = i"
                      @mousedown.prevent="seleccionarEstudiante(est)"
                    >
                      <span class="truncate font-medium text-slate-900">{{ est.name ?? [est.primer_nombre, est.primer_apellido].filter(Boolean).join(' ') }}</span>
                      <span class="ml-2 shrink-0 text-xs text-slate-500">{{ est.documento ?? est.email }}</span>
                    </button>
                  </div>
                  <p v-else-if="sinResultadosEst" class="px-4 py-3 text-sm text-slate-500">Sin resultados.</p>
                </div>
              </div>
            </div>
          </FilterField>

          <div class="w-full sm:w-[180px]">
            <FormSelect
              v-model="filters.status"
              label="Estado:"
              help="Activa: pendiente de pago. Abonada: con pagos parciales. Cerrada: saldo en cero. Anulada: cuota revertida. En Acuerdo: incluida en un plan de pago negociado."
              :options="statusFilterOptions"
            />
          </div>

          <div class="w-full sm:w-[180px]">
            <FormSelect
              v-model="filters.concepto"
              label="Concepto:"
              help="Matrícula: cargo inicial (cuota 0). Mensualidad: cuotas periódicas (1 en adelante)."
              :options="conceptoFilterOptions"
            />
          </div>

          <div class="w-full sm:w-[200px]">
            <FormSelect
              v-model="filters.curso_id"
              label="Curso:"
              help="Muestra solo las matrículas del programa académico seleccionado. Al elegir un curso se habilita el filtro de ciclo."
              :options="cursosOptions"
            />
          </div>

          <div class="w-full sm:w-[200px]">
            <FormSelect
              v-model="filters.ciclo_id"
              label="Ciclo:"
              help="Filtra por la cohorte o ciclo de apertura del curso. Selecciona primero un curso para ver los ciclos disponibles."
              :options="ciclosOptions"
              :disabled="!filters.curso_id"
            />
          </div>

          <div class="w-full sm:w-[170px]">
            <FormInput
              v-model="filters.fecha_desde"
              label="Vence desde:"
              type="date"
              help="Muestra cuotas cuya fecha de vencimiento es igual o posterior a este día."
              @change="loadCartera(1)"
            />
          </div>

          <div class="w-full sm:w-[170px]">
            <FormInput
              v-model="filters.fecha_hasta"
              label="Vence hasta:"
              type="date"
              help="Muestra cuotas cuya fecha de vencimiento es igual o anterior a este día."
              @change="loadCartera(1)"
            />
          </div>

          <div class="flex w-full flex-wrap items-end gap-2 sm:w-auto">
            <button
              type="button"
              title="Por defecto solo se muestran las cuotas que se deben. Actívalo para ver también las pagadas y las anuladas (primero lo que se debe, luego lo pagado y al final lo anulado)."
              class="flex h-9 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
              :class="filters.ver_todas
                ? 'border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'"
              :aria-pressed="filters.ver_todas"
              @click="filters.ver_todas = !filters.ver_todas"
            >
              Incluir pagadas y anuladas
            </button>

            <button
              type="button"
              title="Muestra únicamente cuotas con saldo pendiente cuya fecha de vencimiento ya pasó."
              class="flex h-9 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-red-500"
              :class="filters.solo_vencidas
                ? 'border-red-300 bg-red-50 text-red-700 hover:bg-red-100'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'"
              @click="toggleVencidas"
            >
              Solo vencidas
            </button>

            <button
              type="button"
              title="Muestra únicamente los estudiantes que tienen una transferencia pendiente de validar."
              class="flex h-9 items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
              :class="filters.con_transferencia_pendiente
                ? 'border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'"
              @click="filters.con_transferencia_pendiente = !filters.con_transferencia_pendiente"
            >
              Transferencias por validar
            </button>

            <button
              v-if="hayFiltros"
              type="button"
              class="flex h-9 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
              @click="limpiarFiltros"
            >
              Limpiar
            </button>
          </div>
        </div>
      </section>

      <!-- ── Grupos de matrículas ───────────────────────────────────────────── -->
      <section aria-labelledby="listado-cartera-heading">
        <div class="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between lg:gap-4">
          <SectionHeader
            id="listado-cartera-heading"
            title="Cartera — cuentas por cobrar"
            description="Cada grupo es una matrícula. Expande para ver el detalle de cuotas."
          />

          <!-- Resumen filtrado -->
          <div v-if="totalSaldoFiltrado !== null" class="grid w-full grid-cols-1 gap-2 min-[480px]:grid-cols-3 lg:flex lg:w-auto lg:shrink-0 lg:flex-wrap lg:items-stretch">
            <div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 sm:text-right">
              <p class="text-[11px] font-medium text-slate-500">Transferencias por aprobar</p>
              <p class="text-sm font-semibold text-slate-600">$ {{ formatMoney(totalTransferenciasPendientes) }}</p>
            </div>
            <div class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 sm:px-4 sm:text-right">
              <p class="text-xs font-medium text-amber-700">Total por cobrar (filtros)</p>
              <p class="text-base font-bold text-amber-900">$ {{ formatMoney(totalSaldoFiltrado) }}</p>
            </div>
            <div class="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 sm:px-4 sm:text-right">
              <p class="text-xs font-medium text-emerald-700">Cartera</p>
              <p class="text-base font-bold text-emerald-900">$ {{ formatMoney(totalCarteraNeta) }}</p>
            </div>
          </div>
        </div>

        <div v-if="loading" class="flex items-center justify-center rounded-[14px] border border-black/10 bg-white py-16">
          <span class="text-sm text-slate-500">Cargando cartera...</span>
        </div>

        <div v-else-if="error" class="rounded-[14px] border border-red-200 bg-red-50 p-6">
          <p class="text-sm text-red-700">{{ error }}</p>
          <button type="button" class="mt-3 text-sm font-medium text-red-700 underline" @click="loadCartera(1)">Reintentar</button>
        </div>

        <div v-else-if="grupos.length === 0" class="rounded-[14px] border border-black/10 bg-white px-6 py-16 text-center">
          <p class="text-sm text-slate-500">No hay registros de cartera que coincidan con los filtros.</p>
        </div>

        <div v-else class="flex flex-col gap-3">
          <article
            v-for="grupo in grupos"
            :key="grupo.matricula_id"
            class="overflow-hidden rounded-[14px] border border-black/10 bg-white"
          >
            <!-- Cabecera del grupo -->
            <button
              type="button"
              class="flex w-full flex-wrap items-start gap-x-3 gap-y-3 px-4 py-4 text-left sm:flex-nowrap sm:items-center sm:gap-4 sm:px-5 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500"
              :aria-expanded="expandedGroups.has(grupo.matricula_id)"
              :aria-controls="`cuotas-${grupo.matricula_id}`"
              @click="toggleGrupo(grupo.matricula_id)"
            >
              <!-- Ícono expandir -->
              <span class="mt-0.5 shrink-0 text-slate-400 sm:mt-0" aria-hidden="true">
                <NavIcon
                  :name="expandedGroups.has(grupo.matricula_id) ? 'expand_less' : 'expand_more'"
                  class="size-5"
                />
              </span>

              <!-- Datos del estudiante y matrícula -->
              <div class="min-w-0 flex-1">
                <p class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-slate-900">
                  <span class="break-words sm:truncate">{{ grupo.estudiante?.nombre ?? `Estudiante #${grupo.estudiante?.id}` }}</span>
                  <!-- Pago en revisión: aún no abona la cartera hasta que el validador lo apruebe -->
                  <span
                    v-if="grupo.transferencias_pendientes > 0"
                    class="inline-flex whitespace-nowrap rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-300"
                    :title="`${grupo.transferencias_pendientes} transferencia(s) pendiente(s) de aprobación por $ ${formatMoney(grupo.valor_transferencias_pendientes)}`"
                  >
                    Transferencia por aprobar · $ {{ formatMoney(grupo.valor_transferencias_pendientes) }}
                  </span>
                  <!-- Acuerdos verbales de plazo nuevo: veces que se concedió y cómo terminaron -->
                  <span
                    v-if="grupo.prorrogas_pago?.total > 0"
                    class="inline-flex whitespace-nowrap rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-300"
                    :title="`Plazos nuevos acordados: ${grupo.prorrogas_pago.vigentes} vigente(s), ${grupo.prorrogas_pago.cumplidas} cumplido(s), ${grupo.prorrogas_pago.incumplidas} incumplido(s)`"
                    data-test="prorrogas-estudiante"
                  >
                    {{ grupo.prorrogas_pago.total }} {{ grupo.prorrogas_pago.total === 1 ? 'plazo acordado' : 'plazos acordados' }}
                    <template v-if="grupo.prorrogas_pago.incumplidas > 0"> · {{ grupo.prorrogas_pago.incumplidas }} incumplido(s)</template>
                  </span>
                </p>
                <p class="mt-0.5 break-words text-xs text-slate-500 sm:truncate">
                  {{ grupo.matricula?.curso ?? `Matrícula #${grupo.matricula_id}` }}
                  <span v-if="grupo.sede?.nombre"> · {{ grupo.sede.nombre }}</span>
                  <span v-if="grupo.matricula?.fecha_matricula"> · Matric. {{ grupo.matricula.fecha_matricula }}</span>
                </p>
              </div>

              <!-- Totales del grupo -->
              <div class="grid w-full grid-cols-2 gap-x-4 gap-y-2 border-t border-slate-100 pt-3 min-[420px]:grid-cols-3 sm:flex sm:w-auto sm:shrink-0 sm:items-center sm:gap-6 sm:border-0 sm:pt-0" @click.stop>
                <div class="sm:text-right">
                  <p class="text-xs text-slate-500">Cuotas</p>
                  <p class="text-sm font-medium text-slate-700">{{ grupo.carteras?.length ?? 0 }}</p>
                </div>
                <div class="sm:text-right">
                  <p class="text-xs text-slate-500">Valor total</p>
                  <p class="font-mono text-sm font-medium text-slate-700">$ {{ formatMoney(grupo.total_valor) }}</p>
                </div>
                <div class="sm:text-right">
                  <p class="text-xs text-slate-500">Abonado</p>
                  <p class="font-mono text-sm font-medium text-green-700">$ {{ formatMoney(grupo.total_abono) }}</p>
                </div>
                <!-- Valor total = abonado + descuento + saldo (F16) -->
                <div class="sm:text-right">
                  <p class="text-xs text-slate-500">Descuento</p>
                  <p class="font-mono text-sm font-medium text-emerald-700">$ {{ formatMoney(grupo.total_descuento ?? 0) }}</p>
                </div>
                <div class="sm:text-right">
                  <p class="text-xs text-slate-500">Saldo</p>
                  <p
                    class="font-mono text-sm font-semibold"
                    :class="grupo.total_saldo > 0 ? 'text-amber-700' : 'text-slate-400'"
                  >
                    $ {{ formatMoney(grupo.total_saldo) }}
                  </p>
                </div>
              </div>
            </button>

            <!-- Tabla de cuotas (colapsable) -->
            <div
              :id="`cuotas-${grupo.matricula_id}`"
              v-show="expandedGroups.has(grupo.matricula_id)"
            >
              <!-- Cuotas en tarjetas (móvil) -->
              <ul class="divide-y divide-slate-100 border-t border-slate-100 sm:hidden" role="list">
                <li v-for="cuota in grupo.carteras" :key="cuota.id" class="flex flex-col gap-2 px-4 py-3">
                  <div class="flex items-center justify-between gap-2">
                    <span class="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                      {{ cuota.numero_cuota === 0 ? 'Matrícula' : `Cuota ${cuota.numero_cuota}` }}
                    </span>
                    <div class="flex items-center gap-2">
                      <StatusBadge :label="cuota.status_text ?? '—'" :variant="statusBadgeVariant(cuota.status)" />
                      <button
                        type="button"
                        class="rounded p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        title="Ver detalle de cuota"
                        @click="openDetail(cuota)"
                      >
                        <NavIcon name="eye" class="size-4" />
                      </button>
                    </div>
                  </div>
                  <p class="text-xs" :class="esVencida(cuota) ? 'font-medium text-red-600' : 'text-slate-500'">
                    Vence: {{ cuota.fecha_vencimiento ?? '—' }}<span v-if="esVencida(cuota)"> (vencida)</span>
                  </p>
                  <dl class="grid grid-cols-2 gap-x-4 gap-y-1 text-xs min-[420px]:grid-cols-4">
                    <div>
                      <dt class="text-slate-500">Valor</dt>
                      <dd class="font-mono text-slate-900">$ {{ formatMoney(cuota.valor) }}</dd>
                    </div>
                    <div>
                      <dt class="text-slate-500">Abonado</dt>
                      <dd class="font-mono text-green-700">$ {{ formatMoney(cuota.abono) }}</dd>
                    </div>
                    <div>
                      <dt class="text-slate-500">Descuento</dt>
                      <dd class="font-mono text-emerald-700">$ {{ formatMoney(cuota.descuento ?? 0) }}</dd>
                    </div>
                    <div>
                      <dt class="text-slate-500">Saldo</dt>
                      <dd class="font-mono" :class="Number(cuota.saldo) > 0 ? 'font-semibold text-amber-700' : 'text-slate-400'">$ {{ formatMoney(cuota.saldo) }}</dd>
                    </div>
                  </dl>
                </li>
              </ul>

              <!-- Cuotas en tabla (sm en adelante) -->
              <div class="hidden overflow-x-auto border-t border-slate-100 sm:block">
                <table class="w-full min-w-[640px] text-left text-sm">
                  <thead class="bg-slate-50/80">
                    <tr>
                      <th class="px-5 py-2.5 text-xs font-medium text-slate-600">Cuota</th>
                      <th class="px-4 py-2.5 text-xs font-medium text-slate-600">Vencimiento</th>
                      <th class="px-4 py-2.5 text-xs font-medium text-slate-600">Valor</th>
                      <th class="px-4 py-2.5 text-xs font-medium text-slate-600">Abonado</th>
                      <th class="px-4 py-2.5 text-xs font-medium text-slate-600">Descuento</th>
                      <th class="px-4 py-2.5 text-xs font-medium text-slate-600">Saldo</th>
                      <th class="px-4 py-2.5 text-xs font-medium text-slate-600">Estado</th>
                      <th class="px-4 py-2.5 text-xs font-medium text-slate-600 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100">
                    <tr
                      v-for="cuota in grupo.carteras"
                      :key="cuota.id"
                      class="transition-colors hover:bg-slate-50/50"
                    >
                      <td class="px-5 py-3">
                        <span class="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                          {{ cuota.numero_cuota === 0 ? 'Matrícula' : `Cuota ${cuota.numero_cuota}` }}
                        </span>
                      </td>
                      <td class="px-4 py-3">
                        <span :class="esVencida(cuota) ? 'font-medium text-red-600' : 'text-slate-700'">
                          {{ cuota.fecha_vencimiento ?? '—' }}
                          <span v-if="esVencida(cuota)" class="ml-1 text-xs text-red-400">(vencida)</span>
                        </span>
                      </td>
                      <td class="px-4 py-3 font-mono text-sm text-slate-900">$ {{ formatMoney(cuota.valor) }}</td>
                      <td class="px-4 py-3 font-mono text-sm text-green-700">$ {{ formatMoney(cuota.abono) }}</td>
                      <td class="px-4 py-3 font-mono text-sm text-emerald-700">$ {{ formatMoney(cuota.descuento ?? 0) }}</td>
                      <td class="px-4 py-3">
                        <span
                          class="font-mono text-sm"
                          :class="Number(cuota.saldo) > 0 ? 'font-semibold text-amber-700' : 'text-slate-400'"
                        >
                          $ {{ formatMoney(cuota.saldo) }}
                        </span>
                      </td>
                      <td class="px-4 py-3">
                        <StatusBadge :label="cuota.status_text ?? '—'" :variant="statusBadgeVariant(cuota.status)" />
                      </td>
                      <td class="px-4 py-3 text-right">
                        <button
                          type="button"
                          class="rounded p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                          title="Ver detalle de cuota"
                          @click="openDetail(cuota)"
                        >
                          <NavIcon name="eye" class="size-4" />
                        </button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </article>
        </div>

        <!-- Paginación -->
        <div v-if="pagination.lastPage > 1" class="mt-4 flex items-center justify-between rounded-[14px] border border-black/10 bg-white px-6 py-3">
          <p class="text-sm text-slate-500">
            Mostrando {{ pagination.from }}–{{ pagination.to }} de {{ pagination.total }} matrículas
          </p>
          <div class="flex gap-2">
            <button
              type="button"
              :disabled="pagination.currentPage === 1"
              class="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 focus:outline-none focus:ring-2 focus:ring-blue-500"
              @click="goToPage(pagination.currentPage - 1)"
            >Anterior</button>
            <button
              type="button"
              :disabled="pagination.currentPage === pagination.lastPage"
              class="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 focus:outline-none focus:ring-2 focus:ring-blue-500"
              @click="goToPage(pagination.currentPage + 1)"
            >Siguiente</button>
          </div>
        </div>
      </section>
    </template>
  </div>

  <!-- ── Modal: Detalle de cuota ───────────────────────────────────────────── -->
  <ModalBase v-model="showDetailModal" title="Detalle de cuota" size="lg">
    <template #icon>
      <span class="flex size-5 shrink-0 items-center justify-center text-[#213360]">
        <NavIcon name="cartera" class="size-5" />
      </span>
    </template>

    <div v-if="detailLoading" class="flex justify-center py-8">
      <span class="text-sm text-slate-500">Cargando detalle...</span>
    </div>

    <div v-else-if="detailCuota" class="space-y-4 pb-4">
      <dl class="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
        <div>
          <dt class="font-medium text-slate-500">Cuota</dt>
          <dd class="mt-0.5 text-slate-900">
            {{ detailCuota.numero_cuota === 0 ? 'Matrícula' : `Cuota ${detailCuota.numero_cuota}` }}
          </dd>
        </div>
        <div>
          <dt class="font-medium text-slate-500">Estado</dt>
          <dd class="mt-0.5">
            <StatusBadge :label="detailCuota.status_text ?? '—'" :variant="statusBadgeVariant(detailCuota.status)" />
          </dd>
        </div>
        <div>
          <dt class="font-medium text-slate-500">Valor original</dt>
          <dd class="mt-0.5 font-mono font-semibold text-slate-900">$ {{ formatMoney(detailCuota.valor) }}</dd>
        </div>
        <div>
          <dt class="font-medium text-slate-500">Saldo pendiente</dt>
          <dd class="mt-0.5 font-mono font-semibold" :class="Number(detailCuota.saldo) > 0 ? 'text-amber-700' : 'text-green-700'">
            $ {{ formatMoney(detailCuota.saldo) }}
          </dd>
        </div>
        <div>
          <dt class="font-medium text-slate-500">Total abonado</dt>
          <dd class="mt-0.5 font-mono text-green-700">$ {{ formatMoney(detailCuota.abono) }}</dd>
        </div>
        <div>
          <dt class="font-medium text-slate-500">Descuento aplicado</dt>
          <dd class="mt-0.5 font-mono text-slate-700">$ {{ formatMoney(detailCuota.descuento) }}</dd>
        </div>
        <div>
          <dt class="font-medium text-slate-500">Vencimiento</dt>
          <dd class="mt-0.5" :class="esVencida(detailCuota) ? 'font-medium text-red-600' : 'text-slate-900'">
            {{ detailCuota.fecha_vencimiento ?? '—' }}
            <span v-if="esVencida(detailCuota)" class="ml-1 text-xs text-red-500">(vencida)</span>
          </dd>
        </div>
        <div>
          <dt class="font-medium text-slate-500">Sede</dt>
          <dd class="mt-0.5 text-slate-900">{{ detailCuota.sede?.nombre ?? detailCuota.sede_id }}</dd>
        </div>
        <div v-if="detailCuota.matricula" class="col-span-2">
          <dt class="font-medium text-slate-500">Matrícula</dt>
          <dd class="mt-0.5 text-slate-900">
            {{ detailCuota.matricula.curso ?? `ID ${detailCuota.matricula_id}` }}
            <span v-if="detailCuota.matricula.estudiante" class="text-slate-500"> — {{ detailCuota.matricula.estudiante }}</span>
          </dd>
        </div>
        <div v-if="detailCuota.observaciones" class="col-span-2">
          <dt class="font-medium text-slate-500">Observaciones</dt>
          <dd class="mt-0.5 text-slate-700">{{ detailCuota.observaciones }}</dd>
        </div>
        <div>
          <dt class="font-medium text-slate-500">Última actualización</dt>
          <dd class="mt-0.5 text-slate-700">{{ detailCuota.updated_at ?? '—' }}</dd>
        </div>
      </dl>
    </div>

    <template #footer>
      <button
        type="button"
        class="rounded-lg px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
        @click="showDetailModal = false"
      >Cerrar</button>
    </template>
  </ModalBase>
</template>

<script setup>
import FilterField from '@/components/forms/FilterField.vue'
import { formatMoney } from '@/utils/formatters.js'
import { ref, reactive, computed, watch, onMounted } from 'vue'
import StatCard      from '@/components/dashboard/StatCard.vue'
import SectionHeader from '@/components/activos/SectionHeader.vue'
import StatusBadge   from '@/components/activos/StatusBadge.vue'
import FormInput     from '@/components/forms/FormInput.vue'
import FormSelect    from '@/components/forms/FormSelect.vue'
import FormFieldHelp from '@/components/forms/FormFieldHelp.vue'
import NavIcon       from '@/components/icons/NavIcon.vue'
import ModalBase     from '@/components/ModalBase.vue'
import carteraService from '@/services/carteraService.js'
import estudianteService from '@/services/estudianteService.js'
import cursoService   from '@/services/cursoService.js'
import cicloService   from '@/services/cicloService.js'
import { useNavegacionResultados } from '@/composables/useNavegacionResultados.js'

// ─── Estado del listado ───────────────────────────────────────────────────────
const grupos             = ref([])
const loading            = ref(false)
const error              = ref('')
const apiError           = ref('')
const totalSaldoFiltrado = ref(null)
const totalTransferenciasPendientes = ref(0)
const totalCarteraNeta = ref(0)

const expandedGroups = ref(new Set())

const pagination = reactive({ currentPage: 1, lastPage: 1, total: 0, from: 0, to: 0, perPage: 15 })
const stats      = reactive({ total: 0, activas: 0, abonadas: 0, cerradas: 0, totalSaldo: 0, prorrogas: 0, prorrogasIncumplidas: 0 })

const filters = reactive({
  estudiante_id:   '',
  status:          '',
  concepto:        '',
  curso_id:        '',
  ciclo_id:        '',
  fecha_desde:     '',
  fecha_hasta:     '',
  ver_todas:       false,
  solo_vencidas:   false,
  con_transferencia_pendiente: false,
})

const statusFilterOptions = [
  { value: '',   label: 'Todos los estados' },
  { value: '0',  label: 'Activa' },
  { value: '1',  label: 'Abonada' },
  { value: '2',  label: 'Cerrada' },
  { value: '3',  label: 'Anulada' },
  { value: '4',  label: 'En Acuerdo' },
]

const conceptoFilterOptions = [
  { value: '',             label: 'Todos los conceptos' },
  { value: 'matricula',   label: 'Matrícula' },
  { value: 'mensualidad', label: 'Mensualidad' },
]

// ─── Cursos y Ciclos (filtros) ────────────────────────────────────────────────
const cursosRef = ref([])
const ciclosRef = ref([])

const cursosOptions = computed(() =>
  [{ value: '', label: 'Todos los cursos' }, ...cursosRef.value.map(c => ({ value: String(c.id), label: c.nombre }))]
)

const ciclosOptions = computed(() =>
  [{ value: '', label: 'Todos los ciclos' }, ...ciclosRef.value.map(c => ({ value: String(c.id), label: c.nombre }))]
)

async function loadCursos() {
  try {
    const res = await cursoService.getAll({ status: 1, per_page: 200 })
    cursosRef.value = res.data ?? []
  } catch { /* silencioso */ }
}

async function loadCiclosPorCurso(cursoId) {
  ciclosRef.value = []
  if (!cursoId) return
  try {
    const res = await cicloService.getAll({ curso_id: cursoId, status: 1, per_page: 100 })
    ciclosRef.value = res.data ?? []
  } catch { /* silencioso */ }
}

const hayFiltros = computed(() =>
  filters.estudiante_id || filters.status !== '' || filters.concepto ||
  filters.curso_id || filters.ciclo_id ||
  filters.fecha_desde || filters.fecha_hasta ||
  filters.ver_todas || filters.solo_vencidas || filters.con_transferencia_pendiente
)

function statusBadgeVariant(status) {
  const map = { 0: 'disponible', 1: 'mantenimiento', 2: 'activo', 3: 'inactivo', 4: 'disponible' }
  return map[status] ?? 'inactivo'
}


function esVencida(cuota) {
  if (!cuota.fecha_vencimiento) return false
  if (Number(cuota.saldo) <= 0) return false
  return new Date(cuota.fecha_vencimiento) < new Date()
}

// ─── Acordeón ─────────────────────────────────────────────────────────────────
function toggleGrupo(matriculaId) {
  const next = new Set(expandedGroups.value)
  if (next.has(matriculaId)) {
    next.delete(matriculaId)
  } else {
    next.add(matriculaId)
  }
  expandedGroups.value = next
}

// ─── Carga del listado ────────────────────────────────────────────────────────
async function loadCartera(page = 1) {
  if (apiError.value) return
  loading.value          = true
  error.value            = ''
  totalSaldoFiltrado.value = null

  try {
    const params = { page, per_page: pagination.perPage }
    if (filters.estudiante_id)   params.estudiante_id    = filters.estudiante_id
    if (filters.status !== '')   params.status           = filters.status
    if (filters.concepto)        params.concepto         = filters.concepto
    if (filters.curso_id)        params.curso_id         = filters.curso_id
    if (filters.ciclo_id)        params.ciclo_id         = filters.ciclo_id
    if (filters.fecha_desde)     params.fecha_desde      = filters.fecha_desde
    if (filters.fecha_hasta)     params.fecha_hasta      = filters.fecha_hasta
    // Cartera = lo que se debe: sin elegir un estado concreto ni "incluir pagadas y anuladas" solo van las pendientes
    if (!filters.ver_todas && filters.status === '') params.solo_pendientes = true
    if (filters.solo_vencidas)   params.solo_vencidas    = true
    if (filters.con_transferencia_pendiente) params.con_transferencia_pendiente = true

    const res = await carteraService.getAll(params)
    grupos.value = res.data ?? []

    if (res.meta) {
      pagination.currentPage = res.meta.current_page
      pagination.lastPage    = res.meta.last_page
      pagination.total       = res.meta.total
      pagination.from        = res.meta.from ?? 0
      pagination.to          = res.meta.to   ?? 0
      totalSaldoFiltrado.value = res.meta.total_saldo_filtrado ?? null
      totalTransferenciasPendientes.value = res.meta.total_transferencias_pendientes ?? 0
      totalCarteraNeta.value = res.meta.total_cartera_neta ?? 0
    }
  } catch (e) {
    const status = e?.response?.status
    if (status === 404 || status >= 500) {
      apiError.value = 'El servicio de cartera no está disponible en este momento.'
    } else {
      error.value = e?.response?.data?.message ?? 'Error al cargar la cartera.'
    }
  } finally {
    loading.value = false
  }
}

async function loadStatistics() {
  if (apiError.value) return
  try {
    const res = await carteraService.getReportes()
    const porStatus = res.data?.por_status ?? []

    stats.activas   = porStatus.find(s => s.status === 0)?.total  ?? 0
    stats.abonadas  = porStatus.find(s => s.status === 1)?.total  ?? 0
    stats.cerradas  = porStatus.find(s => s.status === 2)?.total  ?? 0
    stats.total     = stats.activas + stats.abonadas + stats.cerradas
    stats.totalSaldo = res.data?.total_saldo ?? 0
    stats.prorrogas  = res.data?.prorrogas_pago?.total ?? 0
    stats.prorrogasIncumplidas = res.data?.prorrogas_pago?.incumplidas ?? 0
  } catch {
    // Informativo, no bloquea la vista
  }
}

// ─── Búsqueda de estudiante (filtro) ─────────────────────────────────────────
const busquedaEst          = ref('')
const resultadosEst        = ref([])
const buscandoEst          = ref(false)
const sinResultadosEst     = ref(false)
const estudianteSeleccionado = ref(null)  // { id, nombre, documento }
let   searchTimerEst       = null

const {
  indiceActivo: indiceActivoEst,
  idLista:      idListaEst,
  idOpcion:     idOpcionEst,
  alPresionarTecla: alPresionarTeclaEst,
} = useNavegacionResultados(resultadosEst, seleccionarEstudiante)

function onBusquedaEstInput() {
  clearTimeout(searchTimerEst)
  sinResultadosEst.value = false
  resultadosEst.value    = []
  if (busquedaEst.value.length < 2) return
  searchTimerEst = setTimeout(ejecutarBusquedaEst, 400)
}

async function ejecutarBusquedaEst() {
  if (busquedaEst.value.length < 2) return
  buscandoEst.value      = true
  resultadosEst.value    = []
  sinResultadosEst.value = false
  try {
    const res = await estudianteService.buscar({ search: busquedaEst.value, per_page: 10 })
    resultadosEst.value    = res.data ?? []
    sinResultadosEst.value = resultadosEst.value.length === 0
  } catch {
    sinResultadosEst.value = true
  } finally {
    buscandoEst.value = false
  }
}

function seleccionarEstudiante(est) {
  estudianteSeleccionado.value = {
    id:        est.id,
    nombre:    est.name ?? [est.primer_nombre, est.primer_apellido].filter(Boolean).join(' '),
    documento: est.documento ?? est.email ?? '',
  }
  filters.estudiante_id  = est.id
  resultadosEst.value    = []
  busquedaEst.value      = ''
  sinResultadosEst.value = false
  loadCartera(1)
}

function limpiarEstudiante() {
  estudianteSeleccionado.value = null
  filters.estudiante_id        = ''
  busquedaEst.value            = ''
  resultadosEst.value          = []
  sinResultadosEst.value       = false
  loadCartera(1)
}

// ─── Filtros ──────────────────────────────────────────────────────────────────
function toggleVencidas() {
  filters.solo_vencidas = !filters.solo_vencidas
}

function limpiarFiltros() {
  estudianteSeleccionado.value = null
  busquedaEst.value            = ''
  resultadosEst.value          = []
  sinResultadosEst.value       = false
  filters.estudiante_id        = ''
  filters.status               = ''
  filters.concepto             = ''
  filters.curso_id             = ''
  filters.ciclo_id             = ''
  ciclosRef.value              = []
  filters.fecha_desde          = ''
  filters.fecha_hasta          = ''
  filters.ver_todas            = false
  filters.solo_vencidas        = false
  filters.con_transferencia_pendiente = false
}

function goToPage(page) {
  if (page >= 1 && page <= pagination.lastPage) loadCartera(page)
}

watch(() => filters.status,          () => loadCartera(1))
watch(() => filters.concepto,        () => loadCartera(1))
watch(() => filters.ciclo_id,        () => loadCartera(1))
watch(() => filters.ver_todas,       () => loadCartera(1))
watch(() => filters.solo_vencidas,   () => loadCartera(1))
watch(() => filters.con_transferencia_pendiente, () => loadCartera(1))

watch(() => filters.curso_id, async (val) => {
  filters.ciclo_id = ''
  await loadCiclosPorCurso(val)
  loadCartera(1)
})

// ─── Modal Detalle ────────────────────────────────────────────────────────────
const showDetailModal = ref(false)
const detailCuota     = ref(null)
const detailLoading   = ref(false)

async function openDetail(cuota) {
  detailCuota.value     = cuota
  showDetailModal.value = true
  detailLoading.value   = true
  try {
    const res = await carteraService.getById(cuota.id, { with: 'matricula,sede,estudiante' })
    detailCuota.value = res.data
  } catch {
    // Mantiene los datos del listado
  } finally {
    detailLoading.value = false
  }
}

// ─── Ciclo de vida ────────────────────────────────────────────────────────────
onMounted(async () => {
  await Promise.all([loadCartera(1), loadCursos()])
  if (!apiError.value) {
    await loadStatistics()
  }
})
</script>

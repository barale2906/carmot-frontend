/**
 * useTrasladoMatricula
 *
 * Estado y operaciones del traslado de una matrícula a otra programación, curso o sede:
 *  - elegir el destino (sede, curso, ciclo, programación y precio) con las opciones que ofrece el backend;
 *  - simular el traslado (tipo, cartera y nivelación) sin escribir nada;
 *  - registrarlo, con el motivo y, para quien tiene el permiso, el plan de pagos acordado.
 *
 * El tipo no se elige: se deduce de la sede y el curso de destino (`tipo`). Cualquier cambio en el
 * destino descarta la simulación, porque ya no corresponde a lo elegido.
 */
import { ref, reactive, computed, watch } from 'vue'

import trasladoService from '@/services/trasladoService.js'
import { useNotification } from '@/composables/useNotification.js'
import {
  deducirTipo, admitePrecio, opcionesCiclos, opcionesProgramaciones, opcionesPrecios,
  cuotasEditables, planValido, construirPayload
} from '@/utils/traslados.js'

const FORM_VACIO = () => ({
  sede_id: '', curso_id: '', ciclo_id: '', programacion_id: '', lp_precio_producto_id: '', fecha: '',
  motivo: '', condonar_costo: false, recalcular_descuentos: false, acordar_plan: false, cuotas: []
})

const MOTIVO_MINIMO = 5

export function useTrasladoMatricula() {
  const { success: notifySuccess } = useNotification()

  const matricula = ref(null)
  const form      = reactive(FORM_VACIO())
  const opciones  = ref({ ciclos: [], precios: [] })
  const simulacion = ref(null)
  const historial  = ref([])

  const cargandoOpciones   = ref(false)
  const cargandoHistorial  = ref(false)
  const simulando          = ref(false)
  const registrando        = ref(false)
  const errores            = ref({})
  const error              = ref('')

  const tipo          = computed(() => deducirTipo(matricula.value, form))
  const admitePrecioDestino = computed(() => admitePrecio(tipo.value))

  const ciclosOpciones  = computed(() => opcionesCiclos(opciones.value.ciclos))
  /** La primera opción es no elegir precio: la cartera pendiente pasa tal cual. */
  const preciosOpciones = computed(() => [
    { value: '', label: 'Sin cambio de precio (la cartera pasa tal cual)' },
    ...opcionesPrecios(opciones.value.precios)
  ])
  const cicloElegido    = computed(() => opciones.value.ciclos.find((c) => String(c.id) === form.ciclo_id) ?? null)
  const programacionesOpciones = computed(() => opcionesProgramaciones(cicloElegido.value?.programaciones))

  /** El precio es opcional: solo la sede, el curso y el ciclo de destino son indispensables. */
  const destinoCompleto = computed(() => !!form.sede_id && !!form.curso_id && !!form.ciclo_id)
  const puedeSimular   = computed(() => destinoCompleto.value && !simulando.value)
  const puedeRegistrar = computed(() =>
    !!simulacion.value && !registrando.value &&
    form.motivo.trim().length >= MOTIVO_MINIMO &&
    (!form.acordar_plan || planValido(form.cuotas))
  )

  function limpiarMensajes() {
    errores.value = {}
    error.value   = ''
  }

  /** Aplica la respuesta de error de la API: errores por campo (422) y mensaje general. */
  function registrarError(e, mensajePorDefecto) {
    if (e?.response?.status === 422) errores.value = e.response.data?.errors ?? {}
    error.value = e?.response?.data?.message ?? mensajePorDefecto
  }

  async function cargarOpciones() {
    opciones.value = { ciclos: [], precios: [] }
    if (!matricula.value || !form.sede_id || !form.curso_id) return
    cargandoOpciones.value = true
    try {
      const res = await trasladoService.opciones({ matricula_id: matricula.value.id, sede_id: form.sede_id, curso_id: form.curso_id })
      opciones.value = { ciclos: res.data?.ciclos ?? [], precios: res.data?.precios ?? [] }
    } catch (e) {
      registrarError(e, 'No se pudieron cargar los ciclos disponibles.')
    } finally {
      cargandoOpciones.value = false
    }
  }

  async function cargarHistorial() {
    historial.value = []
    cargandoHistorial.value = true
    try {
      const res = await trasladoService.listar({ matricula_id: matricula.value.id, per_page: 50 })
      historial.value = res.data ?? []
    } catch {
      historial.value = []
    } finally {
      cargandoHistorial.value = false
    }
  }

  /** Al cambiar la sede o el curso las opciones ya no valen: se descarta lo elegido y se vuelven a pedir. */
  watch(() => [form.sede_id, form.curso_id], () => {
    Object.assign(form, { ciclo_id: '', programacion_id: '', lp_precio_producto_id: '', acordar_plan: false, cuotas: [] })
    simulacion.value = null
    cargarOpciones()
  })

  /** La programación del ciclo se elige sola cuando es la única. */
  watch(() => form.ciclo_id, () => {
    const programaciones = cicloElegido.value?.programaciones ?? []
    form.programacion_id = programaciones.length === 1 ? String(programaciones[0].id) : ''
  })

  watch(
    () => [form.ciclo_id, form.programacion_id, form.lp_precio_producto_id, form.fecha, form.condonar_costo, form.recalcular_descuentos],
    () => {
      simulacion.value = null
      form.acordar_plan = false
      form.cuotas = []
    }
  )

  /** Al acordar el plan se parte de las cuotas que propone la simulación; al quitarlo se vuelve a ella. */
  watch(() => form.acordar_plan, (acordar) => {
    form.cuotas = acordar ? cuotasEditables(simulacion.value?.financiero?.cuotas_nuevas) : []
  })

  /** Prepara el traslado de una matrícula: origen como punto de partida y su historial de traslados. */
  async function abrir(m) {
    matricula.value = m
    Object.assign(form, FORM_VACIO())
    simulacion.value = null
    opciones.value   = { ciclos: [], precios: [] }
    limpiarMensajes()
    // El watch de sede/curso carga las opciones al asignarlas
    form.sede_id  = String(m.sede_id)
    form.curso_id = String(m.curso_id)
    await cargarHistorial()
  }

  function agregarCuota() {
    form.cuotas.push({ valor: '', fecha_vencimiento: '' })
  }

  function quitarCuota(indice) {
    form.cuotas.splice(indice, 1)
  }

  async function simular() {
    limpiarMensajes()
    simulando.value = true
    try {
      const res = await trasladoService.simular(construirPayload(form, matricula.value.id))
      simulacion.value = res.data ?? null
    } catch (e) {
      simulacion.value = null
      registrarError(e, 'No se pudo simular el traslado.')
    } finally {
      simulando.value = false
    }
  }

  /** @returns {Promise<object|null>} el traslado registrado, o null si falló (errores en `errores`/`error`) */
  async function registrar() {
    limpiarMensajes()
    registrando.value = true
    try {
      const res = await trasladoService.crear({ ...construirPayload(form, matricula.value.id), motivo: form.motivo.trim() })
      notifySuccess(res.message ?? 'Traslado registrado exitosamente.')
      return res.data ?? null
    } catch (e) {
      registrarError(e, 'No se pudo registrar el traslado.')
      return null
    } finally {
      registrando.value = false
    }
  }

  return {
    matricula, form, opciones, simulacion, historial, errores, error,
    cargandoOpciones, cargandoHistorial, simulando, registrando,
    tipo, admitePrecioDestino, ciclosOpciones, preciosOpciones, programacionesOpciones, cicloElegido,
    destinoCompleto, puedeSimular, puedeRegistrar,
    abrir, simular, registrar, agregarCuota, quitarCuota
  }
}

/**
 * Utilidades puras del módulo de traslados de estudiantes.
 * Los tipos replican MatriculaTraslado::TIPOS del backend y el tipo se deduce, igual que allí,
 * comparando la sede y el curso de destino con los de origen.
 */
import { ESTADOS_ACADEMICOS } from '@/utils/estadoAcademico.js'
import { jornadaLabel } from '@/utils/jornadas.js'
import { fechaCorta } from '@/utils/crm.js'
import { formatMoney } from '@/utils/formatters.js'

export const TIPOS_TRASLADO = [
  { value: 'programacion', label: 'Cambio de programación' },
  { value: 'curso',        label: 'Cambio de curso' },
  { value: 'sede',         label: 'Cambio de sede' },
  { value: 'sede_curso',   label: 'Cambio de sede y de curso' }
]

const CLASES_TIPO = {
  programacion: 'bg-sky-100 text-sky-800',
  curso:        'bg-violet-100 text-violet-800',
  sede:         'bg-amber-100 text-amber-800',
  sede_curso:   'bg-rose-100 text-rose-800'
}

export const etiquetaTipo = (tipo) => TIPOS_TRASLADO.find((t) => t.value === tipo)?.label ?? '—'
export const claseTipo = (tipo) => CLASES_TIPO[tipo] ?? 'bg-slate-100 text-slate-700'

/** Estados académicos desde los que se puede trasladar (Activo, Aplazado y Pendiente por iniciar). */
const ESTADOS_TRASLADABLES = [ESTADOS_ACADEMICOS.ACTIVO, ESTADOS_ACADEMICOS.APLAZADO, ESTADOS_ACADEMICOS.PENDIENTE_INICIO]

/** Solo se traslada una matrícula vigente (status 1) que siga cursando. */
export function puedeTrasladar(matricula) {
  return matricula?.status === 1 && ESTADOS_TRASLADABLES.includes(Number(matricula.estado_academico))
}

const mismo = (a, b) => Number(a) === Number(b)

/**
 * Tipo de traslado que resulta de elegir el destino, o null si falta la sede o el curso.
 *
 * @param {{ sede_id: number, curso_id: number }} matricula
 * @param {{ sede_id: string|number, curso_id: string|number }} destino
 */
export function deducirTipo(matricula, destino) {
  if (!matricula || !destino?.sede_id || !destino?.curso_id) return null
  const cambiaSede  = !mismo(destino.sede_id, matricula.sede_id)
  const cambiaCurso = !mismo(destino.curso_id, matricula.curso_id)
  if (cambiaSede && cambiaCurso) return 'sede_curso'
  if (cambiaSede) return 'sede'
  return cambiaCurso ? 'curso' : 'programacion'
}

/**
 * Cambiar de sede o de curso puede cambiar el precio y la cartera, por eso se ofrece elegir el precio
 * de lista del destino. Es opcional: sin elegirlo, la cartera pendiente pasa tal cual a la sede nueva.
 */
export const admitePrecio = (tipo) => !!tipo && tipo !== 'programacion'

/** La nivelación solo aplica dentro del mismo curso. */
export const aplicaNivelacion = (tipo) => tipo === 'programacion' || tipo === 'sede'

/** "Ciclo B1 · 01/02/2027 – 30/06/2027 · Mañana" */
export function etiquetaCiclo(ciclo) {
  const fechas = ciclo.fecha_inicio ? `${fechaCorta(ciclo.fecha_inicio)} – ${fechaCorta(ciclo.fecha_fin)}` : ''
  const jornadas = (ciclo.jornadas ?? []).map(jornadaLabel).filter(Boolean).join(' / ')
  return [ciclo.nombre, fechas, jornadas].filter(Boolean).join(' · ')
}

export const opcionesCiclos = (ciclos) => (ciclos ?? []).map((c) => ({ value: String(c.id), label: etiquetaCiclo(c) }))

export const opcionesProgramaciones = (programaciones) =>
  (programaciones ?? []).map((p) => ({ value: String(p.id), label: [p.nombre, jornadaLabel(p.jornada)].filter(Boolean).join(' — ') }))

/** "Curso X · Lista 2027 — $1.300.000 (matrícula 300.000 + 4 cuotas)" */
export function opcionesPrecios(precios) {
  return (precios ?? []).map((p) => {
    const plan = p.numero_cuotas > 0 ? `matrícula ${formatMoney(p.matricula)} + ${p.numero_cuotas} cuotas` : 'de contado'
    return { value: String(p.id), label: `${[p.producto, p.lista].filter(Boolean).join(' · ')} — $${formatMoney(p.precio_total)} (${plan})` }
  })
}

/** Copia editable de las cuotas que propone la simulación. */
export const cuotasEditables = (cuotasNuevas) =>
  (cuotasNuevas ?? []).map((c) => ({ valor: c.valor, fecha_vencimiento: c.fecha_vencimiento }))

export const totalCuotas = (cuotas) =>
  Math.round((cuotas ?? []).reduce((suma, c) => suma + (Number(c.valor) || 0), 0) * 100) / 100

/** Un plan acordado necesita al menos una cuota, cada una con valor mayor a cero y fecha. */
export const planValido = (cuotas) =>
  Array.isArray(cuotas) && cuotas.length > 0 && cuotas.every((c) => Number(c.valor) > 0 && !!c.fecha_vencimiento)

/**
 * Cuerpo de la simulación y del registro del traslado.
 *
 * @param {object} form  Destino y opciones elegidas (ver useTrasladoMatricula)
 * @param {number} matriculaId
 */
export function construirPayload(form, matriculaId) {
  return {
    matricula_id: matriculaId,
    sede_id: Number(form.sede_id),
    curso_id: Number(form.curso_id),
    ciclo_id: Number(form.ciclo_id),
    programacion_id: form.programacion_id ? Number(form.programacion_id) : null,
    lp_precio_producto_id: form.lp_precio_producto_id ? Number(form.lp_precio_producto_id) : null,
    ...(form.fecha ? { fecha: form.fecha } : {}),
    cuotas: form.acordar_plan && form.cuotas.length
      ? form.cuotas.map((c) => ({ valor: Number(c.valor), fecha_vencimiento: c.fecha_vencimiento }))
      : null,
    condonar_costo: !!form.condonar_costo,
    recalcular_descuentos: !!form.recalcular_descuentos
  }
}

/**
 * Situación de la nivelación de un traslado, para mostrarla en listados y detalle.
 *
 * @returns {{ texto: string, clase: string }}
 */
export function estadoNivelacion(traslado) {
  if (!traslado?.nivelacion?.aplica) return { texto: 'No aplica', clase: 'bg-slate-100 text-slate-600' }
  if (traslado.nivelacion_pendiente) return { texto: 'Pendiente', clase: 'bg-amber-100 text-amber-800' }
  if (traslado.nivelacion_resuelta_at) return { texto: 'Resuelta', clase: 'bg-green-100 text-green-800' }
  return { texto: 'Sin pendientes', clase: 'bg-green-100 text-green-800' }
}

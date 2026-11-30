/**
 * Presentación del historial de cambios de los datos de una matrícula (`registro_cambios`):
 * una fila por campo modificado, con el valor anterior, el nuevo, quién y cuándo.
 */

const CAMPOS_LABEL = {
  nombre:                'Nombre',
  nombres:               'Nombres',
  name:                  'Nombre',
  primer_nombre:         'Primer nombre',
  segundo_nombre:        'Segundo nombre',
  primer_apellido:       'Primer apellido',
  segundo_apellido:      'Segundo apellido',
  documento:             'Documento',
  email:                 'Correo',
  direccion:             'Dirección',
  telefono:              'Teléfono',
  celular:               'Celular',
  monto:                 'Monto',
  valor_cuota:           'Valor de la cuota',
  fecha_matricula:       'Fecha de matrícula',
  fecha_inicio:          'Fecha de inicio',
  fecha_nacimiento:      'Fecha de nacimiento',
  observaciones:         'Observaciones',
  status:                'Estado',
  comercial_id:          'Asesor comercial',
  matriculado_por_id:    'Registrado por',
  nombre_contacto:       'Nombre del contacto de emergencia',
  telefono_contacto:     'Teléfono del contacto de emergencia',
  correo_contacto:       'Correo del contacto de emergencia',
  acudiente_tipo_identificacion:     'Tipo de documento del acudiente',
  acudiente_documento:               'Documento del acudiente',
  acudiente_departamento_expedicion: 'Departamento de expedición del acudiente',
  acudiente_ciudad_expedicion:       'Ciudad de expedición del acudiente',
  acudiente_parentesco:              'Parentesco del acudiente',
  acudiente_direccion:               'Dirección del acudiente',
}

/** Etiqueta legible de un campo auditado (`acudiente_documento` → «Documento del acudiente»). */
export function etiquetaCampoCambio(campo) {
  if (!campo) return '—'
  if (CAMPOS_LABEL[campo]) return CAMPOS_LABEL[campo]
  const texto = campo.replace(/_id$/, '').replace(/_/g, ' ')
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

/** Valor de un cambio para mostrarlo: los vacíos se muestran como «(vacío)». */
export function valorCambio(valor) {
  if (valor === null || valor === undefined || valor === '') return '(vacío)'
  return String(valor)
}

/** Campos presentes en una página del historial, sin repetir y ordenados, para el filtro. */
export function camposDelHistorial(cambios = []) {
  return [...new Set(cambios.map((c) => c.campo))]
    .sort((a, b) => etiquetaCampoCambio(a).localeCompare(etiquetaCampoCambio(b), 'es', { sensitivity: 'base' }))
}

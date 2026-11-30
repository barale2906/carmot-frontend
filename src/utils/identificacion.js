/** Tipos de documento de identidad que acepta el backend (`Matricula::TIPOS_IDENTIFICACION`). */
export const TIPOS_IDENTIFICACION = Object.freeze([
  { value: 'CC', label: 'Cédula de ciudadanía' },
  { value: 'CE', label: 'Cédula de extranjería' },
  { value: 'TI', label: 'Tarjeta de identidad' },
  { value: 'RC', label: 'Registro civil' },
  { value: 'PA', label: 'Pasaporte' },
  { value: 'OT', label: 'Otro' },
])

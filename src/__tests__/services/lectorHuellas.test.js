import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  registrarLectorHuellas,
  lectorHuellasDisponible,
  nombreLectorHuellas,
  capturarHuella,
} from '@/services/lectorHuellas.js'

const lector = (extra = {}) => ({
  nombre: 'SecuGen Hamster Pro 20',
  formato: 'ISO_19794_2',
  capturar: vi.fn().mockResolvedValue({ codigo: 'QUJD' }),
  ...extra,
})

beforeEach(() => registrarLectorHuellas(null))

describe('lectorHuellas', () => {
  it('sin lector registrado no hay captura y nunca se simula', async () => {
    expect(lectorHuellasDisponible()).toBe(false)
    expect(nombreLectorHuellas()).toBe('')
    await expect(capturarHuella({ dedo: 'indice_derecho' })).rejects.toThrow('No hay un lector')
  })

  it('exige que el adaptador declare nombre, formato y capturar()', () => {
    expect(() => registrarLectorHuellas({ nombre: 'X' })).toThrow()
    expect(() => registrarLectorHuellas({ nombre: 'X', formato: 'ISO_19794_2', capturar: 'no' })).toThrow()
  })

  it('captura con el lector registrado y devuelve la plantilla con su dispositivo', async () => {
    const adaptador = lector()
    registrarLectorHuellas(adaptador)

    const huella = await capturarHuella({ dedo: 'pulgar_izquierdo' })

    expect(adaptador.capturar).toHaveBeenCalledWith({ dedo: 'pulgar_izquierdo' })
    expect(huella).toEqual({
      codigo: 'QUJD',
      formato: 'ISO_19794_2',
      dedo: 'pulgar_izquierdo',
      dispositivo: 'SecuGen Hamster Pro 20',
    })
    expect(lectorHuellasDisponible()).toBe(true)
    expect(nombreLectorHuellas()).toBe('SecuGen Hamster Pro 20')
  })

  it('el formato que entrega el lector prevalece sobre el del adaptador', async () => {
    registrarLectorHuellas(lector({ capturar: vi.fn().mockResolvedValue({ codigo: 'QUJD', formato: 'ANSI_378' }) }))

    expect((await capturarHuella({ dedo: 'indice_derecho' })).formato).toBe('ANSI_378')
  })

  it('falla si el lector no entrega la plantilla', async () => {
    registrarLectorHuellas(lector({ capturar: vi.fn().mockResolvedValue({}) }))

    await expect(capturarHuella({ dedo: 'indice_derecho' })).rejects.toThrow('no entregó la huella')
  })

  it('registrar null desconecta el lector', () => {
    registrarLectorHuellas(lector())
    registrarLectorHuellas(null)

    expect(lectorHuellasDisponible()).toBe(false)
  })
})

import { describe, it, expect, vi } from 'vitest'
import { ref, nextTick } from 'vue'
import { useNavegacionResultados } from '@/composables/useNavegacionResultados.js'

const tecla = (key) => ({ key, preventDefault: vi.fn() })

function crear(items = ['a', 'b', 'c']) {
  const resultados = ref(items)
  const elegir = vi.fn()
  return { resultados, elegir, ...useNavegacionResultados(resultados, elegir) }
}

describe('useNavegacionResultados', () => {
  it('resalta el primer resultado y Enter lo elige', () => {
    const { elegir, alPresionarTecla } = crear()
    const enter = tecla('Enter')

    alPresionarTecla(enter)

    expect(elegir).toHaveBeenCalledWith('a')
    expect(enter.preventDefault).toHaveBeenCalled()
  })

  it('↓ y ↑ recorren la lista de forma circular', () => {
    const { indiceActivo, alPresionarTecla } = crear()

    alPresionarTecla(tecla('ArrowDown'))
    expect(indiceActivo.value).toBe(1)
    alPresionarTecla(tecla('ArrowDown'))
    alPresionarTecla(tecla('ArrowDown'))
    expect(indiceActivo.value).toBe(0)
    alPresionarTecla(tecla('ArrowUp'))
    expect(indiceActivo.value).toBe(2)
  })

  it('Enter elige el resultado resaltado', () => {
    const { elegir, alPresionarTecla } = crear()

    alPresionarTecla(tecla('ArrowDown'))
    alPresionarTecla(tecla('Enter'))

    expect(elegir).toHaveBeenCalledWith('b')
  })

  it('reinicia el resaltado cuando cambian los resultados', async () => {
    const { resultados, indiceActivo, alPresionarTecla } = crear()
    alPresionarTecla(tecla('ArrowDown'))

    resultados.value = ['x', 'y']
    await nextTick()

    expect(indiceActivo.value).toBe(0)
  })

  it('no hace nada ni bloquea las teclas sin resultados', () => {
    const { elegir, alPresionarTecla } = crear([])
    const enter = tecla('Enter')

    alPresionarTecla(enter)

    expect(elegir).not.toHaveBeenCalled()
    expect(enter.preventDefault).not.toHaveBeenCalled()
  })

  it('ignora otras teclas', () => {
    const { elegir, indiceActivo, alPresionarTecla } = crear()

    alPresionarTecla(tecla('a'))

    expect(elegir).not.toHaveBeenCalled()
    expect(indiceActivo.value).toBe(0)
  })
})

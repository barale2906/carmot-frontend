import { ref, watch, nextTick } from 'vue'

/**
 * Navegación por teclado de una lista de resultados bajo un campo de búsqueda: ↑/↓ mueven el
 * resaltado (circular) y Enter elige el resaltado. El primer resultado queda resaltado cada vez
 * que cambia la lista, de modo que escribir y pulsar Enter basta para elegir el primero.
 *
 * Uso: `@keydown="alPresionarTecla"` en el input; en cada fila `:id="idOpcion(i)"`,
 * `i === indiceActivo` para el estilo y `@mousemove="indiceActivo = i"` para el mouse.
 *
 * @param {import('vue').Ref<Array>} resultados  Resultados visibles (se reinicia el resaltado al cambiar)
 * @param {(item: *) => void}        elegir      Se llama con el resultado resaltado al pulsar Enter
 * @returns {{ indiceActivo: import('vue').Ref<number>, idLista: string, idOpcion: (i: number) => string,
 *            alPresionarTecla: (evento: KeyboardEvent) => void }}
 */
export function useNavegacionResultados(resultados, elegir) {
  const idLista      = `resultados-${Math.random().toString(36).slice(2, 9)}`
  const indiceActivo = ref(0)

  const idOpcion = (indice) => `${idLista}-${indice}`

  watch(resultados, () => { indiceActivo.value = 0 })

  function mover(paso) {
    const total = resultados.value.length
    indiceActivo.value = (indiceActivo.value + paso + total) % total
    nextTick(() => document.getElementById(idOpcion(indiceActivo.value))?.scrollIntoView?.({ block: 'nearest' }))
  }

  function alPresionarTecla(evento) {
    if (!resultados.value.length) return
    if (evento.key === 'ArrowDown') {
      evento.preventDefault()
      mover(1)
    } else if (evento.key === 'ArrowUp') {
      evento.preventDefault()
      mover(-1)
    } else if (evento.key === 'Enter') {
      evento.preventDefault()
      elegir(resultados.value[indiceActivo.value])
    }
  }

  return { indiceActivo, idLista, idOpcion, alPresionarTecla }
}

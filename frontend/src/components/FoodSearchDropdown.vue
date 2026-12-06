<template>
  <div class="food-search-wrapper" ref="wrapperRef">
    <div class="food-search-row" :class="{ 'has-slot': Boolean($slots['after-input']) }">
      <div class="food-search-input-box">
        <input
          ref="referenceRef"
          type="text"
          :id="inputId"
          class="form-control"
          :class="{ 'has-clear': Boolean(foodSearch.termo.value) }"
          autocomplete="off"
          enterkeyhint="search"
          :placeholder="placeholder || 'Digite para buscar um alimento'"
          :value="foodSearch.termo.value"
          @input="e => foodSearch.buscar(e.target.value)"
          @focus="foodSearch.buscar(foodSearch.termo.value, true)"
          @keydown="onKeydown"
        >
        <button
          v-if="foodSearch.termo.value"
          type="button"
          class="food-search-clear"
          aria-label="Limpar busca"
          @click="limparBusca"
        >&times;</button>
      </div>
      <slot name="after-input" />
    </div>

    <Teleport :to="teleportTarget">
      <div
        v-show="foodSearch.painelAberto.value"
        ref="floatingRef"
        class="food-search-panel food-search-panel--floating"
        :style="floatingStyles"
      >
        <div v-if="!foodSearch.resultados.value.length" class="food-search-empty">
          Nenhum alimento encontrado.
        </div>
        <div
          v-for="(alimento, i) in foodSearch.resultados.value"
          :key="alimento.id"
          class="food-search-option"
          :class="{ 'is-focused': i === foodSearch.focusedIndex.value }"
          @mousedown.prevent="emit('selecionar', alimento)"
        >
          <div class="food-search-option-top">
            <span class="food-search-option-name" v-html="highlightText(alimento.nome, foodSearch.termo.value)"></span>
            <span :class="alimento.personalizado ? 'food-origin-badge personal' : 'food-origin-badge taco'">
              {{ alimento.personalizado ? 'Personal' : 'TACO' }}
            </span>
          </div>
          <span class="food-search-option-macros">
            C {{ fmt(alimento.carboidratos) }}g · P {{ fmt(alimento.proteinas) }}g · G {{ fmt(alimento.gorduras) }}g · {{ fmt(alimento.calorias) }} kcal/100g
          </span>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick, inject, onMounted, onUnmounted } from 'vue'
import { useFloating, offset, flip, size, autoUpdate } from '@floating-ui/vue'
import { animate } from 'motion'

const props = defineProps({
  foodSearch:  { type: Object, required: true },
  inputId:     { type: String, default: '' },
  placeholder: { type: String, default: '' },
})

const emit = defineEmits(['selecionar'])

const dialogTarget = inject('overlayTeleportTarget', null)
const teleportTarget = computed(() => dialogTarget?.value || 'body')

const wrapperRef   = ref(null)
const referenceRef = ref(null)
const floatingRef  = ref(null)

const { floatingStyles } = useFloating(referenceRef, floatingRef, {
  placement: 'bottom-start',
  strategy: computed(() => (dialogTarget?.value ? 'fixed' : 'absolute')),
  whileElementsMounted: autoUpdate,
  transform: false, // use top/left instead of CSS transform — avoids conflict with Motion y animation
  middleware: [
    offset(4),
    flip({ fallbackPlacements: ['top-start'] }),
    size({
      apply({ rects, elements }) {
        elements.floating.style.width = rects.reference.width + 'px'
      }
    })
  ]
})

watch(() => props.foodSearch.painelAberto.value, async (aberto) => {
  if (!aberto) return
  await nextTick() // wait for v-show to remove display:none before animating
  const el = floatingRef.value
  if (!el) return
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    el.style.opacity = '1'
    el.style.transform = ''
    return
  }
  animate(el, { opacity: [0, 1], y: [-6, 0] }, { duration: 0.18 })
})

function limparBusca() {
  props.foodSearch.limpar()
  referenceRef.value?.focus()
}

function focusInput() {
  referenceRef.value?.focus()
}

defineExpose({ focusInput })

// Fechar ao clicar fora — mousedown (não click) para rodar antes de handlers
// de click externos que reabrem o painel (ex.: chips de categoria).
// Verifica wrapper E painel flutuante, pois o painel está em body via Teleport.
function onDocMousedown(e) {
  if (!props.foodSearch.painelAberto.value) return
  if (wrapperRef.value?.contains(e.target)) return
  if (floatingRef.value?.contains(e.target)) return
  props.foodSearch.fecharPainel()
}

onMounted(()  => document.addEventListener('mousedown', onDocMousedown))
onUnmounted(() => document.removeEventListener('mousedown', onDocMousedown))

function onKeydown(e) {
  const fs = props.foodSearch
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    fs.moverFoco(1)
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    fs.moverFoco(-1)
  } else if (e.key === 'Enter') {
    if (fs.selecionarFocado()) {
      e.preventDefault()
      emit('selecionar', fs.alimentoSelecionado.value)
    }
  } else if (e.key === 'Escape') {
    fs.fecharPainel()
  }
}

function fmt(v) { return String(Math.round(Number(v) || 0)) }

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function stripAccents(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR')
}

function highlightText(text, termo) {
  const nome = String(text ?? '')
  const q = stripAccents(String(termo ?? '').trim())
  if (!q) return escapeHtml(nome)

  let norm = ''
  const map = []
  for (let i = 0; i < nome.length; i++) {
    const piece = stripAccents(nome[i])
    for (let j = 0; j < piece.length; j++) {
      norm += piece[j]
      map.push(i)
    }
  }

  const idx = norm.indexOf(q)
  if (idx === -1) return escapeHtml(nome)
  const start = map[idx]
  let end = map[idx + q.length - 1] + 1
  while (end < nome.length && /[\u0300-\u036f]/.test(nome[end])) end++

  return escapeHtml(nome.slice(0, start))
    + '<mark>' + escapeHtml(nome.slice(start, end)) + '</mark>'
    + escapeHtml(nome.slice(end))
}
</script>

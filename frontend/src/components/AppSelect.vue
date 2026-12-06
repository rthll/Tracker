<template>
  <div class="app-select" :class="{ 'is-open': open, 'is-disabled': disabled }" ref="containerRef">
    <button
      :id="triggerId || undefined"
      ref="triggerRef"
      type="button"
      class="app-select-trigger"
      :disabled="disabled"
      @click="toggleOpen"
      @keydown="onKeydown"
      :aria-expanded="open"
      :aria-haspopup="'listbox'"
      :aria-label="ariaLabel || undefined"
    >
      <span class="app-select-value">{{ selectedLabel || placeholder }}</span>
      <svg class="app-select-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <polyline points="6 9 12 15 18 9"/>
      </svg>
    </button>

    <Teleport :to="teleportTarget">
      <div
        v-show="open"
        ref="dropdownRef"
        class="app-select-dropdown"
        role="listbox"
        :style="floatingStyles"
      >
        <div
          v-for="(opt, i) in options"
          :key="opt.value"
          class="app-select-option"
          :class="{ 'is-selected': opt.value === modelValue, 'is-focused': i === focusedIndex }"
          role="option"
          :aria-selected="opt.value === modelValue"
          @mousedown.prevent="select(opt)"
          @mousemove="focusedIndex = i"
        >{{ opt.label }}</div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick, inject, onMounted, onUnmounted } from 'vue'
import { useFloating, offset, flip, size, autoUpdate } from '@floating-ui/vue'
import { animate } from 'motion'

const props = defineProps({
  modelValue:  String,
  options:     { type: Array,   default: () => [] },
  disabled:    { type: Boolean, default: false },
  placeholder: { type: String,  default: 'Selecione...' },
  triggerId:   { type: String,  default: '' },
  ariaLabel:   { type: String,  default: '' },
})

const dialogTarget = inject('overlayTeleportTarget', null)
const teleportTarget = computed(() => dialogTarget?.value || 'body')
const useFixedStrategy = computed(() => Boolean(dialogTarget?.value))

const emit = defineEmits(['update:modelValue'])

const open         = ref(false)
const focusedIndex = ref(-1)
const containerRef = ref(null)
const triggerRef   = ref(null)
const dropdownRef  = ref(null)

const { floatingStyles, update } = useFloating(triggerRef, dropdownRef, {
  placement: 'bottom-start',
  strategy: computed(() => (useFixedStrategy.value ? 'fixed' : 'absolute')),
  transform: false, // use top/left instead of CSS transform — avoids conflict with Motion y animation
  middleware: [
    offset(4),
    flip({ fallbackPlacements: ['top-start'] }),
    size({
      apply({ rects, elements }) {
        elements.floating.style.minWidth = rects.reference.width + 'px'
      }
    }),
  ],
})

let cleanupAutoUpdate = null
let activeAnim = null
let animSeq = 0
let isClosing = false

function stopAutoUpdate() {
  if (cleanupAutoUpdate) {
    cleanupAutoUpdate()
    cleanupAutoUpdate = null
  }
}

const selectedLabel = computed(() => {
  const opt = props.options.find(o => o.value === props.modelValue)
  return opt ? opt.label : ''
})

async function runOpenAnimation() {
  const seq = ++animSeq
  isClosing = false
  activeAnim?.cancel()
  await nextTick() // wait for v-show to remove display:none before animating
  if (seq !== animSeq || !open.value) return
  const el = dropdownRef.value
  const refEl = triggerRef.value
  if (!el || !refEl) return
  stopAutoUpdate()
  cleanupAutoUpdate = autoUpdate(refEl, el, update)
  const idx = props.options.findIndex(o => o.value === props.modelValue)
  focusedIndex.value = idx >= 0 ? idx : 0
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    el.style.opacity = '1'
    el.style.transform = ''
    return
  }
  activeAnim = animate(el, { opacity: [0, 1], y: [-6, 0] }, { duration: 0.18 })
}

watch(open, (val) => {
  if (!val) {
    isClosing = false
    stopAutoUpdate()
    return
  }
  runOpenAnimation()
})

function toggleOpen() {
  if (props.disabled) return
  if (open.value && !isClosing) {
    closeDropdown()
  } else if (open.value && isClosing) {
    runOpenAnimation()
  } else {
    open.value = true
  }
}

function closeDropdown() {
  if (!open.value || isClosing) return
  const seq = ++animSeq
  isClosing = true
  activeAnim?.cancel()
  const el = dropdownRef.value
  if (!el || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    isClosing = false
    open.value = false
    return
  }
  activeAnim = animate(el, { opacity: [1, 0], y: [0, -4] }, { duration: 0.12 })
  activeAnim.then(() => {
    if (seq === animSeq) {
      isClosing = false
      open.value = false
    }
  }).catch(() => {})
}

function select(opt) {
  emit('update:modelValue', opt.value)
  closeDropdown()
}

function onKeydown(e) {
  if (!open.value) {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
      e.preventDefault(); open.value = true
    }
    return
  }
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    focusedIndex.value = Math.min(props.options.length - 1, focusedIndex.value + 1)
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    focusedIndex.value = Math.max(0, focusedIndex.value - 1)
  } else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    if (focusedIndex.value >= 0 && props.options[focusedIndex.value]) select(props.options[focusedIndex.value])
  } else if (e.key === 'Escape') {
    e.preventDefault(); closeDropdown()
  }
}

function onDocClick(e) {
  if (!open.value) return
  const inTrigger  = containerRef.value?.contains(e.target)
  const inDropdown = dropdownRef.value?.contains(e.target)
  if (!inTrigger && !inDropdown) closeDropdown()
}

onMounted(()  => document.addEventListener('mousedown', onDocClick))
onUnmounted(() => {
  document.removeEventListener('mousedown', onDocClick)
  stopAutoUpdate()
  activeAnim?.cancel()
})
</script>

<template>
  <dialog
    ref="dialogRef"
    class="app-dialog app-dialog--compact"
    closedby="any"
    aria-labelledby="appDialogTitle"
    :aria-describedby="estado?.mensagem ? 'appDialogDesc' : undefined"
    @close="onNativeClose"
    @pointerdown="onPointerDown"
    @pointerup="onPointerUp"
  >
    <template v-if="estado">
      <div class="app-dialog-header">
        <h2 id="appDialogTitle">{{ estado.titulo }}</h2>
        <button type="button" class="conta-modal-close" aria-label="Fechar" @click="cancelar">&times;</button>
      </div>

      <p v-if="estado.mensagem" id="appDialogDesc" class="app-dialog-message">{{ estado.mensagem }}</p>

      <form v-if="estado.modo === 'prompt'" class="app-dialog-form" @submit.prevent="confirmarPrompt">
        <div class="field-group">
          <label for="appDialogInput" class="form-label">{{ estado.label }}</label>
          <input
            ref="inputRef"
            id="appDialogInput"
            v-model="promptValor"
            type="text"
            class="form-control"
            :placeholder="estado.placeholder"
            autocomplete="off"
          >
        </div>
        <div class="app-dialog-actions">
          <button type="button" class="btn btn-outline-secondary" @click="cancelar">{{ estado.cancelarLabel }}</button>
          <button type="submit" class="btn btn-primary" :disabled="!promptValor.trim()">{{ estado.confirmarLabel }}</button>
        </div>
      </form>

      <div v-else class="app-dialog-actions">
        <button
          ref="cancelBtnRef"
          type="button"
          class="btn btn-outline-secondary"
          :autofocus="estado.destrutivo || undefined"
          @click="cancelar"
        >{{ estado.cancelarLabel }}</button>
        <button
          ref="confirmBtnRef"
          type="button"
          class="btn"
          :class="estado.destrutivo ? 'btn-danger' : 'btn-primary'"
          :autofocus="!estado.destrutivo || undefined"
          @click="confirmar"
        >{{ estado.confirmarLabel }}</button>
      </div>
    </template>
  </dialog>
</template>

<script setup>
import { ref, computed, watch, nextTick, onUnmounted } from 'vue'
import { useUIStore } from '../stores/ui.js'

const uiStore       = useUIStore()
const dialogRef     = ref(null)
const inputRef      = ref(null)
const cancelBtnRef  = ref(null)
const confirmBtnRef = ref(null)
const promptValor   = ref('')

const estado = computed(() => uiStore.dialogEstado)
let pressedOutside = false
let resolvedExplicitly = false

function isOutside(e, dialog) {
  const r = dialog.getBoundingClientRect()
  return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
}

function onPointerDown(e) {
  const dialog = dialogRef.value
  if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return
  pressedOutside = isOutside(e, dialog)
}

function onPointerUp(e) {
  const dialog = dialogRef.value
  if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return
  if (pressedOutside && isOutside(e, dialog)) cancelar()
  pressedOutside = false
}

watch(estado, async (val) => {
  const dialog = dialogRef.value
  if (!dialog) return
  if (val) {
    resolvedExplicitly = false
    promptValor.value = val.modo === 'prompt' ? String(val.valorInicial || '') : ''
    if (!dialog.open) dialog.showModal()
    await nextTick()
    if (val.modo === 'prompt') {
      inputRef.value?.focus()
      inputRef.value?.select()
    } else if (val.destrutivo) {
      cancelBtnRef.value?.focus()
    } else {
      confirmBtnRef.value?.focus()
    }
  } else if (dialog.open) {
    dialog.close()
  }
})

function fecharComValor(valor) {
  resolvedExplicitly = true
  if (dialogRef.value?.open) dialogRef.value.close()
  uiStore.resolverDialog(valor)
}

function cancelar() {
  fecharComValor(estado.value?.modo === 'prompt' ? null : false)
}

function confirmar() {
  fecharComValor(true)
}

function confirmarPrompt() {
  const limpo = promptValor.value.trim()
  if (!limpo) return
  fecharComValor(limpo)
}

function onNativeClose() {
  if (dialogRef.value) dialogRef.value.returnValue = ''
  if (!resolvedExplicitly && uiStore.dialogEstado) {
    uiStore.resolverDialog(uiStore.dialogEstado.modo === 'prompt' ? null : false)
  }
}

onUnmounted(() => {
  if (dialogRef.value?.open) dialogRef.value.close()
})
</script>

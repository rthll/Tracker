<template>
  <dialog
    ref="dialogRef"
    class="app-dialog quick-add-sheet"
    closedby="any"
    aria-labelledby="quickAddSheetTitle"
    @close="onNativeClose"
    @pointerdown="onPointerDown"
    @pointerup="onPointerUp"
  >
    <div class="sheet-handle-bar" aria-hidden="true"><span></span></div>
    <div class="sheet-header">
      <div>
        <span class="panel-kicker">Registro rápido</span>
        <h2 id="quickAddSheetTitle">Adicionar alimento</h2>
      </div>
      <button
        type="button"
        class="conta-modal-close"
        aria-label="Fechar painel de registro"
        @click="fechar"
      >&times;</button>
    </div>

    <div class="sheet-body">
      <QuickAddForm
        v-if="uiStore.quickAddAberto"
        ref="formRef"
        input-id="buscaAlimentoSheet"
        :initial-refeicao-id="uiStore.quickAddRefeicao"
        :consume-preselect="true"
        @adicionado="fechar"
      />
    </div>
  </dialog>
</template>

<script setup>
import { ref, watch, nextTick, provide, onUnmounted } from 'vue'
import { useUIStore } from '../stores/ui.js'
import QuickAddForm from './QuickAddForm.vue'

const uiStore   = useUIStore()
const dialogRef = ref(null)
const formRef   = ref(null)

// Mantém dropdowns de AppSelect e FoodSearchDropdown dentro da Top Layer do <dialog>
provide('overlayTeleportTarget', dialogRef)

let pressedOutside = false

function isOutsideDialog(e, dialog) {
  const r = dialog.getBoundingClientRect()
  return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
}

// Fallback de light-dismiss para navegadores sem suporte a <dialog closedby="any"> (ex.: Safari)
function onPointerDown(e) {
  const dialog = dialogRef.value
  if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return
  pressedOutside = isOutsideDialog(e, dialog)
}

function onPointerUp(e) {
  const dialog = dialogRef.value
  if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return
  if (pressedOutside && isOutsideDialog(e, dialog)) fechar()
  pressedOutside = false
}

watch(() => uiStore.quickAddAberto, async (aberto) => {
  const dialog = dialogRef.value
  if (!dialog) return
  if (aberto) {
    if (!dialog.open) dialog.showModal()
    await nextTick()
    formRef.value?.prepararAbertura()
  } else if (dialog.open) {
    dialog.close()
  }
})

function onNativeClose() {
  if (dialogRef.value) dialogRef.value.returnValue = ''
  if (uiStore.quickAddAberto) uiStore.fecharQuickAdd()
}

function fechar() {
  uiStore.fecharQuickAdd()
}

onUnmounted(() => {
  if (dialogRef.value?.open) dialogRef.value.close()
})
</script>

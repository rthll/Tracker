<template>
  <div class="app-toast-container" role="region" aria-label="Notificações" aria-live="polite" aria-atomic="false">
    <transition-group name="toast" tag="div" class="app-toast-stack">
      <div
        v-for="t in uiStore.toasts"
        :key="t.id"
        :class="`app-toast app-toast-${t.tipo}`"
        :role="t.tipo === 'error' ? 'alert' : 'status'"
        @mouseenter="uiStore.pausarToast(t.id)"
        @mouseleave="uiStore.retomarToast(t.id)"
        @focusin="uiStore.pausarToast(t.id)"
        @focusout="uiStore.retomarToast(t.id)"
      >
        <span class="app-toast-msg">{{ t.mensagem }}</span>
        <button
          v-if="t.acaoLabel && t.onAcao"
          type="button"
          class="app-toast-action"
          @click="executarAcao(t)"
        >{{ t.acaoLabel }}</button>
        <button
          type="button"
          class="app-toast-close"
          aria-label="Fechar notificação"
          @click="uiStore.fecharToast(t.id)"
        >&times;</button>
      </div>
    </transition-group>
  </div>
</template>

<script setup>
import { useUIStore } from '../stores/ui.js'
const uiStore = useUIStore()

function executarAcao(toast) {
  try { toast.onAcao() } finally { uiStore.fecharToast(toast.id) }
}
</script>

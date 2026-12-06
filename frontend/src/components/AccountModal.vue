<template>
  <dialog
    ref="dialogRef"
    class="app-dialog conta-dialog"
    id="contaModalOverlay"
    closedby="any"
    aria-labelledby="contaModalTitulo"
    @close="onNativeClose"
    @pointerdown="onPointerDown"
    @pointerup="onPointerUp"
  >
    <div class="conta-modal-header">
      <div>
        <span class="panel-kicker">Perfil</span>
        <h2 id="contaModalTitulo">Minha conta</h2>
      </div>
      <button class="conta-modal-close" id="btnFecharConta" type="button" aria-label="Fechar" @click="fechar">&times;</button>
    </div>

    <div class="conta-info-block">
      <span class="conta-info-label">E-mail</span>
      <span class="conta-info-value" id="contaEmailExibido">{{ userEmail }}</span>
    </div>

    <div class="conta-session-actions">
      <button class="btn btn-outline-secondary w-100" type="button" @click="sair">Sair da conta</button>
    </div>

    <div class="conta-danger-zone">
      <p class="conta-danger-title">Zona de perigo</p>
      <p class="conta-danger-desc">A exclusão de conta é permanente e não pode ser desfeita. Todos os seus dados de refeições, metas, alimentos personalizados e histórico serão removidos.</p>

      <div id="contaConfirmacaoExclusao" v-if="confirmandoExclusao">
        <p class="conta-danger-confirm">Você tem certeza absoluta? Esta ação é irreversível.</p>
        <div class="field-group">
          <label for="contaSenhaConfirmacao" class="form-label">Confirme sua senha para continuar</label>
          <input
            ref="senhaInputRef"
            type="password"
            id="contaSenhaConfirmacao"
            v-model="senhaConfirmacao"
            class="form-control"
            autocomplete="current-password"
            placeholder="Sua senha"
            @keydown.enter="confirmarExclusao"
          >
        </div>
        <p class="conta-status" :class="contaStatusClass" role="alert">{{ contaStatus }}</p>
        <div class="conta-confirm-actions">
          <button class="btn btn-outline-secondary" id="btnCancelarExclusao" type="button" autofocus @click="cancelarConfirmacao">Voltar</button>
          <button class="btn btn-danger" id="btnConfirmarExcluirConta" type="button" :disabled="excluindo" @click="confirmarExclusao">Sim, excluir minha conta</button>
        </div>
      </div>

      <button v-else class="btn btn-outline-danger" id="btnExcluirConta" type="button" @click="abrirConfirmacao">Excluir conta</button>
    </div>
  </dialog>
</template>

<script setup>
import { ref, computed, watch, nextTick, onUnmounted } from 'vue'
import { useUIStore } from '../stores/ui.js'
import { useAuthStore } from '../stores/auth.js'
import { useTrackerStore } from '../stores/tracker.js'
import { api } from '../composables/api.js'

const uiStore      = useUIStore()
const authStore    = useAuthStore()
const trackerStore = useTrackerStore()

const dialogRef           = ref(null)
const senhaInputRef       = ref(null)
const confirmandoExclusao = ref(false)
const contaStatus         = ref('')
const contaStatusTipo     = ref('')
const excluindo           = ref(false)
const senhaConfirmacao    = ref('')

const userEmail        = computed(() => authStore.user?.email || '—')
const contaStatusClass = computed(() => contaStatusTipo.value ? `is-${contaStatusTipo.value}` : '')

let pressedOutside = false
function isOutside(e, dialog) {
  const r = dialog.getBoundingClientRect()
  return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
}
function onPointerDown(e) {
  const d = dialogRef.value
  if (!d || 'closedBy' in HTMLDialogElement.prototype) return
  pressedOutside = isOutside(e, d)
}
function onPointerUp(e) {
  const d = dialogRef.value
  if (!d || 'closedBy' in HTMLDialogElement.prototype) return
  if (pressedOutside && isOutside(e, d)) fechar()
  pressedOutside = false
}

watch(() => uiStore.contaModalAberta, (aberto) => {
  const d = dialogRef.value
  if (!d) return
  if (aberto) {
    if (!d.open) d.showModal()
  } else {
    cancelarConfirmacao()
    if (d.open) d.close()
  }
})

function onNativeClose() {
  if (dialogRef.value) dialogRef.value.returnValue = ''
  if (uiStore.contaModalAberta) {
    uiStore.contaModalAberta = false
    cancelarConfirmacao()
  }
}

function fechar() {
  uiStore.contaModalAberta = false
  cancelarConfirmacao()
}

function abrirConfirmacao() {
  confirmandoExclusao.value = true
  nextTick(() => senhaInputRef.value?.focus())
}

function cancelarConfirmacao() {
  confirmandoExclusao.value = false
  senhaConfirmacao.value = ''
  contaStatus.value = ''
  contaStatusTipo.value = ''
}

async function sair() {
  fechar()
  await window.TrackerAuth.logout()
}

async function confirmarExclusao() {
  if (!senhaConfirmacao.value) {
    contaStatus.value = 'Informe sua senha para confirmar a exclusão.'
    contaStatusTipo.value = 'error'
    return
  }
  excluindo.value = true
  contaStatusTipo.value = ''
  try {
    contaStatus.value = 'Confirmando identidade...'
    await window.TrackerAuth.login(userEmail.value, senhaConfirmacao.value)
  } catch (err) {
    const mapa = {
      'auth/wrong-password':         'Senha incorreta.',
      'auth/invalid-credential':     'Senha incorreta.',
      'auth/too-many-requests':      'Muitas tentativas. Aguarde alguns minutos.',
      'auth/network-request-failed': 'Erro de conexão. Verifique sua internet.',
      'auth/user-disabled':          'Esta conta foi desativada.',
    }
    contaStatus.value = mapa[err?.code] || 'Não foi possível confirmar sua identidade.'
    contaStatusTipo.value = 'error'
    excluindo.value = false
    return
  }
  try {
    contaStatus.value = 'Excluindo conta...'
    const uid = authStore.uid
    await api.deleteAccount()
    if (uid) trackerStore.limparStorageUsuario(uid)
    await window.TrackerAuth.logout()
    fechar()
  } catch (err) {
    contaStatus.value = err?.message || 'Erro ao excluir conta.'
    contaStatusTipo.value = 'error'
  } finally {
    excluindo.value = false
  }
}

onUnmounted(() => {
  if (dialogRef.value?.open) dialogRef.value.close()
})
</script>

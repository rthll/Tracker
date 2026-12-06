<template>
  <Teleport to="body">
  <div class="conta-modal-overlay" id="contaModalOverlay" :hidden="!uiStore.contaModalAberta" @click.self="fechar">
    <div class="conta-modal" role="dialog" aria-modal="true" aria-labelledby="contaModalTitulo" tabindex="-1">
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

      <div class="conta-danger-zone">
        <p class="conta-danger-title">Zona de perigo</p>
        <p class="conta-danger-desc">A exclusão de conta é permanente e não pode ser desfeita. Todos os seus dados de refeições, metas, alimentos personalizados e histórico serão removidos.</p>

        <div id="contaConfirmacaoExclusao" :hidden="!confirmandoExclusao">
          <p class="conta-danger-confirm">Você tem certeza absoluta? Esta ação é irreversível.</p>
          <div class="field-group">
            <label for="contaSenhaConfirmacao" class="form-label">Confirme sua senha para continuar</label>
            <input type="password" id="contaSenhaConfirmacao" v-model="senhaConfirmacao" class="form-control" autocomplete="current-password" placeholder="Sua senha" @keydown.enter="confirmarExclusao">
          </div>
          <p class="conta-status" :class="contaStatusClass">{{ contaStatus }}</p>
          <div class="conta-confirm-actions">
            <button class="btn btn-danger" id="btnConfirmarExcluirConta" type="button" :disabled="excluindo" @click="confirmarExclusao">Sim, excluir minha conta</button>
            <button class="btn btn-link" id="btnCancelarExclusao" type="button" @click="cancelarConfirmacao">Cancelar</button>
          </div>
        </div>

        <button class="btn btn-outline-danger" id="btnExcluirConta" type="button" :hidden="confirmandoExclusao" @click="confirmandoExclusao = true">Excluir conta</button>
      </div>
    </div>
  </div>
  </Teleport>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useUIStore } from '../stores/ui.js'
import { useAuthStore } from '../stores/auth.js'
import { useTrackerStore } from '../stores/tracker.js'
import { api } from '../composables/api.js'

const uiStore      = useUIStore()
const authStore    = useAuthStore()
const trackerStore = useTrackerStore()

const confirmandoExclusao = ref(false)
const contaStatus         = ref('')
const contaStatusTipo     = ref('')
const excluindo           = ref(false)
const senhaConfirmacao    = ref('')

const userEmail   = computed(() => authStore.user?.email || '—')
const contaStatusClass = computed(() => contaStatusTipo.value ? `is-${contaStatusTipo.value}` : '')

function fechar() {
  uiStore.contaModalAberta = false
  cancelarConfirmacao()
}

function cancelarConfirmacao() {
  confirmandoExclusao.value = false
  senhaConfirmacao.value = ''
  contaStatus.value = ''
  contaStatusTipo.value = ''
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
    // Reautentica para renovar o auth_time do token — o backend exige login recente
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

function onKeydown(e) {
  if (e.key === 'Escape' && uiStore.contaModalAberta) fechar()
}

onMounted(() => document.addEventListener('keydown', onKeydown))
onUnmounted(() => document.removeEventListener('keydown', onKeydown))
</script>

<template>
  <section class="auth-card" id="authGate">
    <div class="auth-copy">
      <span class="panel-kicker">Acesso</span>
      <h1>Tracker de Macronutrientes</h1>
      <p>Entre com sua conta para salvar refeições, metas, histórico e alimentos personalizados na nuvem.</p>
    </div>

    <div class="auth-form">
      <!-- Abas claras: Entrar vs Criar conta -->
      <div class="auth-tabs" role="tablist" aria-label="Tipo de acesso">
        <button
          type="button"
          role="tab"
          class="auth-tab"
          :class="{ 'is-active': modo === 'login' }"
          :aria-selected="modo === 'login'"
          @click="trocarModo('login')"
        >Entrar</button>
        <button
          type="button"
          role="tab"
          class="auth-tab"
          :class="{ 'is-active': modo === 'signup' }"
          :aria-selected="modo === 'signup'"
          @click="trocarModo('signup')"
        >Criar conta</button>
      </div>

      <form class="auth-form" @submit.prevent="onSubmit">
        <div class="field-group">
          <label for="authEmail" class="form-label">E-mail</label>
          <input
            type="email"
            id="authEmail"
            v-model="email"
            class="form-control"
            autocomplete="email"
            placeholder="seu@email.com"
            required
            @input="onEmailInput"
          >
        </div>

        <div class="field-group">
          <label for="authPassword" class="form-label">Senha</label>
          <div class="password-field-wrap">
            <input
              :type="mostrarSenha ? 'text' : 'password'"
              id="authPassword"
              v-model="password"
              class="form-control password-input"
              :autocomplete="modo === 'login' ? 'current-password' : 'new-password'"
              placeholder="Mínimo de 6 caracteres"
              :aria-describedby="modo === 'signup' ? 'authPasswordRule' : undefined"
              required
            >
            <button
              type="button"
              class="password-toggle-btn"
              :aria-label="mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'"
              :aria-pressed="mostrarSenha"
              @click="mostrarSenha = !mostrarSenha"
            >
              <svg v-if="!mostrarSenha" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
              <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
            </button>
          </div>
          <p v-if="modo === 'signup'" id="authPasswordRule" class="field-hint auth-pwd-rule" :class="{ 'is-valid': password.length >= 6 }">
            {{ password.length >= 6 ? '✓' : '•' }} Mínimo de 6 caracteres
          </p>
        </div>

        <Transition name="auth-code">
          <div v-if="modo === 'signup' && cadastroCodigoSolicitado" class="field-group" id="authSignupCodeGroup">
            <label for="authSignupCode" class="form-label">Código de cadastro</label>
            <input
              type="text"
              id="authSignupCode"
              v-model="signupCode"
              class="form-control"
              autocomplete="one-time-code"
              inputmode="numeric"
              maxlength="6"
              placeholder="6 dígitos"
            >
            <p class="field-hint">Informe o código de 6 dígitos recebido por e-mail.</p>
            <button class="btn btn-link auth-link-action" type="button" :disabled="loadingReenviar" @click="reenviarCodigoCadastro">
              Não recebi o código — reenviar
            </button>
          </div>
        </Transition>

        <p v-if="status" class="auth-status" :class="statusClass" :role="statusTipo === 'error' ? 'alert' : 'status'">{{ status }}</p>

        <div class="auth-actions auth-actions--single">
          <button
            v-if="modo === 'login'"
            class="btn btn-primary w-100"
            id="btnLogin"
            type="submit"
            :disabled="ocupado"
          >{{ loadingLogin ? 'Entrando...' : 'Entrar' }}</button>
          <button
            v-else
            class="btn btn-primary w-100"
            id="btnRegister"
            type="submit"
            :disabled="ocupado"
          >{{ loadingRegister ? 'Processando...' : (cadastroCodigoSolicitado ? 'Confirmar cadastro' : 'Enviar código de cadastro') }}</button>

          <div class="auth-secondary-links">
            <button v-if="modo === 'login'" class="btn btn-link auth-link-action" id="btnResetPassword" type="button" :disabled="ocupado" @click="resetarSenhaUsuario">
              Esqueci minha senha
            </button>
            <button v-if="uiStore.podeInstalarApp" class="btn btn-link auth-link-action" type="button" @click="uiStore.instalarApp()">
              Instalar aplicativo
            </button>
          </div>
        </div>
      </form>
    </div>
  </section>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { api } from '../composables/api.js'
import { useAuthStore } from '../stores/auth.js'
import { useUIStore } from '../stores/ui.js'

const authStore = useAuthStore()
const uiStore   = useUIStore()

const modo         = ref('login') // 'login' | 'signup'
const email        = ref('')
const password     = ref('')
const mostrarSenha = ref(false)
const signupCode   = ref('')
const status       = ref(authStore.isReady ? '' : 'Verificando sessão...')
const statusTipo   = ref('')

watch(() => authStore.isReady, (ready) => {
  if (ready && status.value === 'Verificando sessão...') setStatus('')
})

const loadingLogin             = ref(false)
const loadingRegister          = ref(false)
const loadingReset             = ref(false)
const loadingReenviar          = ref(false)
const cadastroCodigoSolicitado = ref(false)
const cadastroPendenteEmail    = ref('')

const ocupado = computed(() => loadingLogin.value || loadingRegister.value || loadingReset.value)
const statusClass = computed(() => (statusTipo.value ? `is-${statusTipo.value}` : ''))

function setStatus(msg, tipo = '') {
  status.value = msg || ''
  statusTipo.value = tipo
  uiStore.setAuthStatus(msg, tipo)
}

function trocarModo(novoModo) {
  if (modo.value === novoModo) return
  modo.value = novoModo
  setStatus('')
}

function onEmailInput() {
  if (cadastroCodigoSolicitado.value && cadastroPendenteEmail.value
      && email.value.trim().toLowerCase() !== cadastroPendenteEmail.value) {
    resetarEtapaCodigo()
  }
}

function resetarEtapaCodigo() {
  cadastroCodigoSolicitado.value = false
  cadastroPendenteEmail.value = ''
  signupCode.value = ''
  setStatus('')
}

function onSubmit() {
  if (modo.value === 'login') {
    loginUsuario()
  } else if (cadastroCodigoSolicitado.value) {
    confirmarCadastroUsuario()
  } else {
    cadastrarUsuario()
  }
}

async function loginUsuario() {
  if (!email.value || !password.value) { setStatus('Informe e-mail e senha.', 'error'); return }
  loadingLogin.value = true
  try {
    setStatus('Entrando...')
    await window.TrackerAuth.login(email.value, password.value)
  } catch (err) {
    setStatus(formatarErro(err), 'error')
  } finally {
    loadingLogin.value = false
  }
}

async function cadastrarUsuario() {
  if (!email.value || password.value.length < 6) {
    setStatus('Informe e-mail e senha com pelo menos 6 caracteres.', 'error')
    return
  }
  loadingRegister.value = true
  try {
    setStatus('Enviando código de cadastro...')
    const resultado = await api.requestSignupCode(email.value)
    cadastroPendenteEmail.value = email.value.trim().toLowerCase()
    cadastroCodigoSolicitado.value = true
    const dev = resultado.devCode ? ` Código em desenvolvimento: ${resultado.devCode}` : ''
    setStatus(`Código enviado para ${email.value}. Ele expira em ${resultado.expiresInMinutes} minutos.${dev}`, 'success')
  } catch (err) {
    setStatus(formatarErro(err), 'error')
  } finally {
    loadingRegister.value = false
  }
}

async function confirmarCadastroUsuario() {
  const code = signupCode.value.trim()
  if (!email.value || password.value.length < 6) { setStatus('Informe e-mail e senha com pelo menos 6 caracteres.', 'error'); return }
  if (!/^\d{6}$/.test(code)) { setStatus('Informe o código de 6 dígitos recebido por e-mail.', 'error'); return }
  if (cadastroPendenteEmail.value && cadastroPendenteEmail.value !== email.value.trim().toLowerCase()) {
    setStatus('Solicite um novo código para este e-mail.', 'error')
    return
  }
  loadingRegister.value = true
  try {
    setStatus('Confirmando cadastro...')
    await api.completeSignup(email.value, password.value, code)
    setStatus('Cadastro confirmado. Entrando...', 'success')
    await window.TrackerAuth.login(email.value, password.value)
    resetarEtapaCodigo()
  } catch (err) {
    setStatus(formatarErro(err), 'error')
  } finally {
    loadingRegister.value = false
  }
}

async function resetarSenhaUsuario() {
  if (!email.value) { setStatus('Informe seu e-mail para receber a redefinição de senha.', 'error'); return }
  loadingReset.value = true
  try {
    setStatus('Enviando e-mail de redefinição...')
    await window.TrackerAuth.resetPassword(email.value)
    setStatus('E-mail de redefinição enviado. Verifique sua caixa de entrada.', 'success')
  } catch (err) {
    setStatus(formatarErro(err), 'error')
  } finally {
    loadingReset.value = false
  }
}

async function reenviarCodigoCadastro() {
  if (!email.value || password.value.length < 6) { setStatus('Informe e-mail e senha antes de reenviar o código.'); return }
  loadingReenviar.value = true
  try {
    setStatus('Reenviando código...')
    const resultado = await api.requestSignupCode(email.value)
    cadastroPendenteEmail.value = email.value.trim().toLowerCase()
    signupCode.value = ''
    const dev = resultado.devCode ? ` Código em desenvolvimento: ${resultado.devCode}` : ''
    setStatus(`Novo código enviado para ${email.value}. Ele expira em ${resultado.expiresInMinutes} minutos.${dev}`, 'success')
  } catch (err) {
    setStatus(formatarErro(err), 'error')
  } finally {
    loadingReenviar.value = false
  }
}

function formatarErro(err) {
  const mapa = {
    'auth/invalid-credential':       'E-mail ou senha incorretos.',
    'auth/user-not-found':           'Não há conta com este e-mail.',
    'auth/wrong-password':           'Senha incorreta.',
    'auth/email-already-in-use':     'Este e-mail já possui uma conta.',
    'auth/weak-password':            'A senha deve ter pelo menos 6 caracteres.',
    'auth/too-many-requests':        'Muitas tentativas. Aguarde alguns minutos.',
    'auth/network-request-failed':   'Erro de conexão. Verifique sua internet.',
    'auth/user-disabled':            'Esta conta foi desativada.',
    'auth/invalid-email':            'Endereço de e-mail inválido.',
  }
  return mapa[err?.code] || err?.message || 'Erro inesperado. Tente novamente.'
}

defineExpose({ setStatus })
</script>

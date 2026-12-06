<template>
  <div class="page-shell">
    <div class="ambient-shape ambient-shape-left" aria-hidden="true"></div>
    <div class="ambient-shape ambient-shape-right" aria-hidden="true"></div>

    <!-- Loading session -->
    <div v-if="!authStore.isReady" class="auth-loading" role="status" aria-live="polite">
      Verificando sessão…
    </div>

    <!-- Auth gate -->
    <AuthModal v-else-if="!authStore.isLoggedIn" />

    <!-- App shell -->
    <section class="app-card" v-show="authStore.isReady && authStore.isLoggedIn" id="appShell">
      <AppHeader />
      <AppBottomNav />

      <Transition name="page" mode="out-in">
        <div class="page-view is-active" :key="paginaAtual">
          <component :is="pageComponents[paginaAtual]" />
        </div>
      </Transition>

      <AccountModal />
    </section>

    <AppToast />

    <template v-if="authStore.isLoggedIn">
      <ChatWidget />
      <ChatPanel />
    </template>
  </div>
</template>

<script setup>
import { computed, watch, onMounted, onUnmounted } from 'vue'
import { useAuthStore }   from './stores/auth.js'
import { useUIStore }     from './stores/ui.js'
import AuthModal     from './components/AuthModal.vue'
import AppHeader     from './components/AppHeader.vue'
import AppBottomNav  from './components/AppBottomNav.vue'
import AccountModal  from './components/AccountModal.vue'
import AppToast      from './components/AppToast.vue'
import ChatWidget    from './components/ChatWidget.vue'
import ChatPanel     from './components/ChatPanel.vue'
import PageDashboard   from './pages/PageDashboard.vue'
import PageRefeicoes   from './pages/PageRefeicoes.vue'
import PageAlimentos   from './pages/PageAlimentos.vue'
import PageMetas       from './pages/PageMetas.vue'
import PageRelatorios  from './pages/PageRelatorios.vue'
import PageCalculadora from './pages/PageCalculadora.vue'

const authStore = useAuthStore()
const uiStore   = useUIStore()

const paginaAtual = computed(() => uiStore.paginaAtual)
const paginasValidas = ['dashboard', 'refeicoes', 'alimentos', 'metas', 'relatorios', 'calculadora']

const pageComponents = {
  dashboard:   PageDashboard,
  refeicoes:   PageRefeicoes,
  alimentos:   PageAlimentos,
  metas:       PageMetas,
  relatorios:  PageRelatorios,
  calculadora: PageCalculadora,
}

function sincronizarPaginaComHash() {
  const hash = window.location.hash.replace('#', '')
  if (paginasValidas.includes(hash) && uiStore.paginaAtual !== hash) {
    uiStore.paginaAtual = hash
  } else if (!hash && uiStore.paginaAtual !== 'dashboard') {
    uiStore.paginaAtual = 'dashboard'
  }
}

function processarAtalhoUrl() {
  const params = new URLSearchParams(window.location.search)
  if (params.get('acao') !== 'adicionar') return false
  uiStore.focusBuscaPendente = true
  uiStore.navegarPara('dashboard')
  params.delete('acao')
  const qs = params.toString()
  const cleanUrl = window.location.pathname + (qs ? `?${qs}` : '') + window.location.hash
  window.history.replaceState(null, '', cleanUrl)
  return true
}

function onHashChange() {
  if (authStore.isLoggedIn) sincronizarPaginaComHash()
}

onMounted(() => window.addEventListener('hashchange', onHashChange))
onUnmounted(() => window.removeEventListener('hashchange', onHashChange))

// Detect shortcut or page from URL hash on load/login
watch(() => authStore.isLoggedIn, (loggedIn) => {
  if (!loggedIn) return
  if (!processarAtalhoUrl()) {
    sincronizarPaginaComHash()
  }
}, { immediate: true })
</script>

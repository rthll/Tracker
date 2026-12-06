<template>
  <div class="page-shell">
    <div class="ambient-shape ambient-shape-left" aria-hidden="true"></div>
    <div class="ambient-shape ambient-shape-right" aria-hidden="true"></div>

    <!-- Skeleton de carregamento de sessão -->
    <div v-if="!authStore.isReady" class="app-card skeleton-shell" role="status" aria-label="Verificando sessão">
      <div class="skeleton-bar skeleton-bar--title"></div>
      <div class="skeleton-grid">
        <div class="skeleton-card"></div>
        <div class="skeleton-card"></div>
        <div class="skeleton-card"></div>
        <div class="skeleton-card"></div>
      </div>
      <div class="skeleton-panel"></div>
    </div>

    <!-- Auth gate -->
    <main v-else-if="!authStore.isLoggedIn">
      <AuthModal />
    </main>

    <!-- App shell (inert quando o drawer de chat está aberto) -->
    <section
      class="app-card"
      v-show="authStore.isReady && authStore.isLoggedIn"
      :inert="chatStore.panelAberto || undefined"
      id="appShell"
    >
      <a href="#mainContent" class="skip-link">Ir para o conteúdo principal</a>
      <AppHeader />
      <AppBottomNav />

      <main id="mainContent" tabindex="-1">
        <Transition name="page" mode="out-in">
          <div class="page-view is-active" :key="paginaAtual">
            <component :is="pageComponents[paginaAtual]" />
          </div>
        </Transition>
      </main>
    </section>

    <template v-if="authStore.isLoggedIn">
      <AccountModal />
      <QuickAddSheet />
      <AppDialog />
      <ChatWidget />
      <ChatPanel />
    </template>

    <AppToast />
  </div>
</template>

<script setup>
import { computed, watch, onMounted, onUnmounted } from 'vue'
import { useAuthStore }  from './stores/auth.js'
import { useUIStore }    from './stores/ui.js'
import { useChatStore }  from './stores/chat.js'
import AuthModal       from './components/AuthModal.vue'
import AppHeader       from './components/AppHeader.vue'
import AppBottomNav    from './components/AppBottomNav.vue'
import AccountModal    from './components/AccountModal.vue'
import QuickAddSheet   from './components/QuickAddSheet.vue'
import AppDialog       from './components/AppDialog.vue'
import AppToast        from './components/AppToast.vue'
import ChatWidget      from './components/ChatWidget.vue'
import ChatPanel       from './components/ChatPanel.vue'
import PageDashboard   from './pages/PageDashboard.vue'
import PageRefeicoes   from './pages/PageRefeicoes.vue'
import PageAlimentos   from './pages/PageAlimentos.vue'
import PageMetas       from './pages/PageMetas.vue'
import PageRelatorios  from './pages/PageRelatorios.vue'
import PageCalculadora from './pages/PageCalculadora.vue'

const authStore = useAuthStore()
const uiStore   = useUIStore()
const chatStore = useChatStore()

const paginaAtual = computed(() => uiStore.paginaAtual)
const paginasValidas = ['dashboard', 'refeicoes', 'alimentos', 'metas', 'relatorios', 'calculadora']

const pageTitles = {
  dashboard:   'Dashboard',
  refeicoes:   'Refeições',
  alimentos:   'Alimentos',
  metas:       'Metas',
  relatorios:  'Relatórios',
  calculadora: 'Calculadora TMB',
}

const pageComponents = {
  dashboard:   PageDashboard,
  refeicoes:   PageRefeicoes,
  alimentos:   PageAlimentos,
  metas:       PageMetas,
  relatorios:  PageRelatorios,
  calculadora: PageCalculadora,
}

watch(
  [() => authStore.isLoggedIn, () => uiStore.paginaAtual],
  ([loggedIn, pagina]) => {
    if (!loggedIn) {
      document.title = 'Entrar | Tracker de Macronutrientes'
      return
    }
    const label = pageTitles[pagina] || 'Dashboard'
    document.title = `${label} | Tracker de Macronutrientes`
  },
  { immediate: true }
)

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

watch(() => authStore.isLoggedIn, (loggedIn) => {
  if (!loggedIn) return
  if (!processarAtalhoUrl()) {
    sincronizarPaginaComHash()
  }
}, { immediate: true })
</script>

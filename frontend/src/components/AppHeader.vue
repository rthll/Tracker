<template>
  <header class="app-topbar">
    <div class="brand-block">
      <span class="eyebrow">Tracker nutricional</span>
      <h1>Macronutrientes</h1>
    </div>

    <nav class="app-nav" aria-label="Navegação principal">
      <button v-for="p in paginas" :key="p.id"
        class="app-nav-button"
        :class="{ 'is-active': uiStore.paginaAtual === p.id }"
        :aria-current="uiStore.paginaAtual === p.id ? 'page' : undefined"
        type="button"
        @click="navegar(p.id)">{{ p.label }}</button>
    </nav>

    <div class="date-panel date-panel-compact">
      <p class="date-panel-label">Dia selecionado</p>
      <p class="date-panel-value" id="resumoData">{{ dataFormatada }}</p>
      <label for="dataSelecionada" class="form-label date-panel-input-label">Selecionar data</label>
      <div class="date-nav-row">
        <button class="btn-date-nav" id="btnDataAnterior" type="button" aria-label="Dia anterior" @click="mudarData(-1)">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>
        </button>
        <div class="date-input-wrap">
          <span class="date-pill-mobile" aria-hidden="true">{{ dataFormatadaMobile }}</span>
          <input
            type="date"
            id="dataSelecionada"
            class="form-control"
            :value="trackerStore.dataAtual"
            :max="hoje"
            aria-label="Selecionar data"
            aria-describedby="resumoData"
            @change="onDateChange"
          >
        </div>
        <button class="btn-date-nav" id="btnDataProximo" type="button" :disabled="isHoje" aria-label="Próximo dia" @click="mudarData(1)">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>
        </button>
      </div>
    </div>

    <div class="user-panel">
      <!-- Assistente IA no header mobile (evita pilha de 2 FABs no canto direito) -->
      <button
        class="btn-icon-header btn-chat-header-mobile"
        type="button"
        aria-label="Abrir assistente de IA"
        title="Assistente IA"
        @click="chatStore.abrirPanel()"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="3" y="8" width="18" height="13" rx="2"/>
          <path d="M8 8V6a4 4 0 0 1 8 0v2"/>
          <line x1="12" y1="2" x2="12" y2="4"/>
          <circle cx="9" cy="15" r="1.5" fill="currentColor" stroke="none"/>
          <circle cx="15" cy="15" r="1.5" fill="currentColor" stroke="none"/>
          <path d="M9 19h6"/>
        </svg>
      </button>

      <button
        v-if="uiStore.podeInstalarApp"
        class="btn-install-pwa"
        type="button"
        aria-label="Instalar aplicativo"
        title="Instalar app"
        @click="uiStore.instalarApp()"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        <span>Instalar</span>
      </button>

      <button class="btn-theme-toggle" type="button" :aria-label="uiStore.isDarkMode ? 'Alternar para modo claro' : 'Alternar para modo escuro'" @click="uiStore.toggleTema()">
        <svg v-if="!uiStore.isDarkMode" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
        <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
      </button>

      <button class="btn btn-link user-account-btn" id="btnConta" type="button" aria-label="Minha conta" @click="uiStore.contaModalAberta = true">
        <svg class="user-account-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
        <span id="usuarioLogado">{{ nomeUsuario }}</span>
      </button>

      <button class="btn btn-outline-secondary btn-logout-desktop" id="btnLogout" type="button" @click="sair">Sair</button>
    </div>
  </header>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useUIStore }      from '../stores/ui.js'
import { useAuthStore }    from '../stores/auth.js'
import { useTrackerStore } from '../stores/tracker.js'
import { useChatStore }    from '../stores/chat.js'
import { dataLocalISO, isDataISOValida, somarDias } from '../composables/datas.js'

const uiStore      = useUIStore()
const authStore    = useAuthStore()
const trackerStore = useTrackerStore()
const chatStore    = useChatStore()

const paginas = [
  { id: 'dashboard',   label: 'Dashboard' },
  { id: 'refeicoes',   label: 'Refeições' },
  { id: 'alimentos',   label: 'Alimentos' },
  { id: 'metas',       label: 'Metas' },
  { id: 'relatorios',  label: 'Relatórios' },
  { id: 'calculadora', label: 'Calculadora' },
]

const hoje = ref(dataLocalISO())
let hojeTimer = null

function atualizarHoje() {
  const atual = dataLocalISO()
  if (atual !== hoje.value) hoje.value = atual
}

function onVisibilityChange() {
  if (document.visibilityState === 'visible') atualizarHoje()
}

onMounted(() => {
  hojeTimer = setInterval(atualizarHoje, 60_000)
  document.addEventListener('visibilitychange', onVisibilityChange)
})

onUnmounted(() => {
  if (hojeTimer) clearInterval(hojeTimer)
  document.removeEventListener('visibilitychange', onVisibilityChange)
})

const isHoje = computed(() => !trackerStore.dataAtual || trackerStore.dataAtual >= hoje.value)

const nomeUsuario = computed(() => {
  const u = authStore.user
  if (!u) return 'Usuário'
  return u.displayName || u.email?.split('@')[0] || 'Usuário'
})

const dataFormatada = computed(() => {
  const data = trackerStore.dataAtual
  if (!data) return 'Hoje'
  const hj = hoje.value
  const ontem = somarDias(hj, -1)
  if (data === hj) return 'Hoje'
  if (data === ontem) return 'Ontem'
  const [ano, mes, dia] = data.split('-').map(Number)
  return new Date(ano, mes - 1, dia).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })
})

const dataFormatadaMobile = computed(() => {
  const data = isDataISOValida(trackerStore.dataAtual) ? trackerStore.dataAtual : hoje.value
  const [ano, mes, dia] = data.split('-').map(Number)
  const ddmm = `${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}`
  if (data === hoje.value) return `Hoje · ${ddmm}`
  if (data === somarDias(hoje.value, -1)) return `Ontem · ${ddmm}`
  return new Date(ano, mes - 1, dia).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })
})

function navegar(pagina) {
  uiStore.navegarPara(pagina)
}

function mudarData(delta) {
  const base = isDataISOValida(trackerStore.dataAtual) ? trackerStore.dataAtual : hoje.value
  const novaData = somarDias(base, delta)
  if (delta > 0 && novaData > hoje.value) return
  trackerStore.dataAtual = novaData
}

function onDateChange(event) {
  const novaData = event.target.value
  if (!isDataISOValida(novaData)) {
    trackerStore.dataAtual = hoje.value
    event.target.value = hoje.value
    return
  }
  if (novaData > hoje.value) {
    trackerStore.dataAtual = hoje.value
    event.target.value = hoje.value
    uiStore.mostrarToast('Não é possível selecionar uma data futura.', 'error')
    return
  }
  trackerStore.dataAtual = novaData
}

async function sair() {
  await window.TrackerAuth.logout()
}
</script>

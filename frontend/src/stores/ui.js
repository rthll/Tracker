import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

const PAGINAS_VALIDAS = ['dashboard', 'refeicoes', 'alimentos', 'metas', 'relatorios', 'calculadora']
const THEME_KEY = 'tracker:theme'

export const useUIStore = defineStore('ui', () => {
  const paginaAtual        = ref('dashboard')
  const toasts             = ref([])
  const contaModalAberta   = ref(false)
  const authStatus         = ref('')
  const authStatusTipo     = ref('')
  const preselectedFoodId  = ref(null)
  const focusBuscaPendente = ref(false)

  // ── Quick-Add Bottom Sheet (mobile / acesso rápido de qualquer página) ──────
  const quickAddAberto    = ref(false)
  const quickAddRefeicao  = ref('')

  function abrirQuickAdd({ refeicaoId = '', alimentoId = null } = {}) {
    if (refeicaoId) quickAddRefeicao.value = refeicaoId
    if (alimentoId) preselectedFoodId.value = alimentoId
    quickAddAberto.value = true
  }

  function fecharQuickAdd() {
    quickAddAberto.value = false
    quickAddRefeicao.value = ''
  }

  // ── Diálogo nativo de confirmação / prompt (substitui confirm()/prompt()) ───
  const dialogEstado = ref(null)
  let dialogResolver = null

  function abrirConfirmacao({
    titulo,
    mensagem = '',
    confirmarLabel = 'Confirmar',
    cancelarLabel = 'Voltar',
    destrutivo = false,
  }) {
    if (dialogResolver) dialogResolver(false)
    return new Promise((resolve) => {
      dialogResolver = resolve
      dialogEstado.value = {
        modo: 'confirm',
        titulo,
        mensagem,
        confirmarLabel,
        cancelarLabel,
        destrutivo,
      }
    })
  }

  function abrirPrompt({
    titulo,
    mensagem = '',
    label = 'Nome',
    placeholder = '',
    valorInicial = '',
    confirmarLabel = 'Salvar',
    cancelarLabel = 'Cancelar',
  }) {
    if (dialogResolver) dialogResolver(null)
    return new Promise((resolve) => {
      dialogResolver = resolve
      dialogEstado.value = {
        modo: 'prompt',
        titulo,
        mensagem,
        label,
        placeholder,
        valorInicial,
        confirmarLabel,
        cancelarLabel,
      }
    })
  }

  function resolverDialog(valor) {
    const fn = dialogResolver
    dialogResolver = null
    dialogEstado.value = null
    if (fn) fn(valor)
  }

  // ── PWA install ──────────────────────────────────────────────────────────────
  const pwaInstallPrompt = ref(null)
  const isAppInstalled   = ref(false)
  const isIOS            = ref(false)

  const podeInstalarApp = computed(() =>
    !isAppInstalled.value && (pwaInstallPrompt.value !== null || isIOS.value)
  )

  async function instalarApp() {
    const promptEvent = pwaInstallPrompt.value
    if (promptEvent) {
      pwaInstallPrompt.value = null
      try {
        await promptEvent.prompt()
        const { outcome } = await promptEvent.userChoice
        if (outcome === 'accepted') {
          isAppInstalled.value = true
          mostrarToast('Aplicativo instalado!', 'success')
        }
      } catch (err) {
        console.warn('[pwa] Falha ao abrir prompt de instalação:', err)
      }
      return
    }
    if (isIOS.value) {
      mostrarToast('No iPhone/iPad, toque em Compartilhar e depois em "Adicionar à Tela de Início".', 'info', 7000)
    }
  }

  // ── Theme (com listener em tempo real de prefers-color-scheme no modo auto) ─
  const temaAtual = ref((() => {
    try { return localStorage.getItem(THEME_KEY) || 'auto' } catch { return 'auto' }
  })())

  const colorSchemeMedia = typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : null
  const systemPrefersDark = ref(Boolean(colorSchemeMedia?.matches))

  if (colorSchemeMedia?.addEventListener) {
    colorSchemeMedia.addEventListener('change', (e) => {
      systemPrefersDark.value = e.matches
      if (temaAtual.value === 'auto') {
        document.documentElement.classList.toggle('dark', e.matches)
      }
    })
  }

  const isDarkMode = computed(() => {
    if (temaAtual.value === 'dark') return true
    if (temaAtual.value === 'light') return false
    return systemPrefersDark.value
  })

  function toggleTema() {
    const goingDark = !isDarkMode.value
    temaAtual.value = goingDark ? 'dark' : 'light'
    try { localStorage.setItem(THEME_KEY, temaAtual.value) } catch {}
    document.documentElement.classList.add('theme-transitioning')
    document.documentElement.classList.toggle('dark', goingDark)
    setTimeout(() => document.documentElement.classList.remove('theme-transitioning'), 300)
  }

  function navegarPara(pagina) {
    if (!PAGINAS_VALIDAS.includes(pagina)) return
    paginaAtual.value = pagina
    if (typeof window !== 'undefined' && window.location)
      window.location.hash = pagina
  }

  // ── Toasts com fechar, pausa no foco/hover e ação opcional ("Desfazer") ─────
  const toastTimers = new Map()

  function agendarFechamentoToast(id, duracao) {
    if (toastTimers.has(id)) clearTimeout(toastTimers.get(id))
    const timer = setTimeout(() => fecharToast(id), duracao)
    toastTimers.set(id, timer)
  }

  function fecharToast(id) {
    if (toastTimers.has(id)) {
      clearTimeout(toastTimers.get(id))
      toastTimers.delete(id)
    }
    toasts.value = toasts.value.filter(t => t.id !== id)
  }

  function pausarToast(id) {
    if (toastTimers.has(id)) {
      clearTimeout(toastTimers.get(id))
      toastTimers.delete(id)
    }
  }

  function retomarToast(id) {
    const item = toasts.value.find(t => t.id === id)
    if (item) agendarFechamentoToast(id, Math.min(item.duracao || 3500, 3000))
  }

  function mostrarToast(mensagem, tipo = 'info', opcoes = 3500) {
    const cfg = typeof opcoes === 'object' && opcoes !== null
      ? opcoes
      : { duracao: Number(opcoes) || 3500 }
    const duracao = cfg.duracao || (cfg.acaoLabel ? 6000 : 3500)
    const id = Date.now() + Math.random()
    toasts.value.push({
      id,
      mensagem,
      tipo,
      duracao,
      acaoLabel: cfg.acaoLabel || '',
      onAcao: typeof cfg.onAcao === 'function' ? cfg.onAcao : null,
    })
    agendarFechamentoToast(id, duracao)
    return id
  }

  function setAuthStatus(mensagem, tipo = '') {
    authStatus.value = mensagem || ''
    authStatusTipo.value = tipo
  }

  return {
    paginaAtual, toasts, contaModalAberta, authStatus, authStatusTipo,
    preselectedFoodId, focusBuscaPendente,
    quickAddAberto, quickAddRefeicao, abrirQuickAdd, fecharQuickAdd,
    dialogEstado, abrirConfirmacao, abrirPrompt, resolverDialog,
    pwaInstallPrompt, isAppInstalled, isIOS, podeInstalarApp, instalarApp,
    navegarPara, mostrarToast, fecharToast, pausarToast, retomarToast,
    setAuthStatus, temaAtual, isDarkMode, toggleTema,
  }
})

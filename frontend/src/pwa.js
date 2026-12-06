import './stores/pinia.js'
import { useUIStore } from './stores/ui.js'

const uiStore = useUIStore()

// ── Detecção de plataforma e modo instalado ──────────────────────────────────
function detectStandalone() {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    window.navigator.standalone === true
  )
}

function detectIOS() {
  const ua = navigator.userAgent || ''
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  )
}

uiStore.isAppInstalled = detectStandalone()
uiStore.isIOS = detectIOS()

const standaloneMedia = window.matchMedia?.('(display-mode: standalone)')
if (standaloneMedia?.addEventListener) {
  standaloneMedia.addEventListener('change', (e) => {
    uiStore.isAppInstalled = e.matches || window.navigator.standalone === true
  })
}

// ── Captura do prompt nativo de instalação (Chrome/Edge/Android) ─────────────
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  uiStore.pwaInstallPrompt = event
})

window.addEventListener('appinstalled', () => {
  uiStore.pwaInstallPrompt = null
  uiStore.isAppInstalled = true
})

// ── Registro do Service Worker ───────────────────────────────────────────────
function registrarServiceWorker() {
  navigator.serviceWorker.register('/sw.js', { scope: '/' })
    .then((registration) => {
      registration.addEventListener('updatefound', () => {
        const incoming = registration.installing
        if (!incoming) return
        incoming.addEventListener('statechange', () => {
          if (incoming.state === 'installed' && navigator.serviceWorker.controller) {
            uiStore.mostrarToast('Atualização disponível. Recarregue para aplicar.', 'info')
          }
        })
      })
    })
    .catch((err) => {
      console.warn('[pwa] Falha ao registrar Service Worker:', err)
    })
}

if ('serviceWorker' in navigator) {
  if (document.readyState === 'complete') {
    registrarServiceWorker()
  } else {
    window.addEventListener('load', registrarServiceWorker, { once: true })
  }
}

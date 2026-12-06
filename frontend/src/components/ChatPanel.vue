<template>
  <Teleport to="body">
    <Transition name="chat-overlay">
      <div v-if="chatStore.panelAberto" class="chat-panel-overlay" @click="fechar" />
    </Transition>

    <Transition name="chat-panel-slide">
      <div
        v-if="chatStore.panelAberto"
        ref="panelEl"
        class="chat-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Assistente de IA"
        tabindex="-1"
      >
        <!-- Header -->
        <div class="chat-panel-header">
          <button
            v-if="isMobile && mobileView === 'chat'"
            type="button"
            class="chat-header-back"
            @click="mobileView = 'list'"
            aria-label="Ver conversas"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" width="16" height="16" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>
            Conversas
          </button>
          <span v-else class="chat-header-title">Assistente IA</span>
          <button type="button" class="chat-header-close" @click="fechar" aria-label="Fechar assistente">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>

        <!-- Body -->
        <div class="chat-panel-body">
          <!-- Sidebar: conversations list -->
          <aside class="chat-panel-sidebar" aria-label="Conversas" :class="{ 'is-mobile-hidden': isMobile && mobileView === 'chat' }">
            <button type="button" class="btn btn-outline-secondary btn-sm w-100" @click="novaConversa" :disabled="loadingNew">
              {{ loadingNew ? '...' : '+ Nova conversa' }}
            </button>
            <ul class="chat-conv-list" role="list">
              <li v-if="chatStore.loadingConversations" class="chat-conv-state">Carregando...</li>
              <li v-else-if="chatStore.conversations.length === 0" class="chat-conv-state">Nenhuma conversa</li>
              <li
                v-for="conv in chatStore.conversations"
                :key="conv.id"
                class="chat-conv-row"
              >
                <button
                  type="button"
                  class="chat-conv-item"
                  :class="{ 'is-active': conv.id === chatStore.activeId }"
                  :aria-current="conv.id === chatStore.activeId ? 'true' : undefined"
                  @click="selecionarConversa(conv.id)"
                >{{ conv.title }}</button>
              </li>
            </ul>
          </aside>

          <!-- Main chat area (div, não <main>, para manter um único landmark <main> na página) -->
          <div class="chat-panel-main" :class="{ 'is-mobile-hidden': isMobile && mobileView === 'list' }">
            <div v-if="!chatStore.activeId" class="chat-empty-state">
              <p>Selecione uma conversa ou crie uma nova.</p>
            </div>
            <template v-else>
              <div class="chat-messages" ref="messagesEl">
                <div v-if="!chatStore.messages.length && !chatStore.loading" class="chat-suggestions">
                  <p class="chat-suggestions-title">Como posso ajudar hoje?</p>
                  <button
                    v-for="sug in sugestoesIniciais"
                    :key="sug"
                    type="button"
                    class="chat-suggestion-chip"
                    @click="enviarSugestao(sug)"
                  >{{ sug }}</button>
                </div>

                <div
                  v-for="msg in chatStore.messages"
                  :key="msg.id"
                  class="chat-message"
                  :class="msg.role === 'user' ? 'is-user' : 'is-assistant'"
                >
                  <div
                    class="chat-bubble"
                    v-html="msg.role === 'assistant' ? renderMarkdown(msg.content) : escapeHtml(msg.content)"
                  />
                </div>
                <div v-if="chatStore.loading" class="chat-message is-assistant">
                  <div class="chat-bubble" aria-label="Assistente digitando">
                    <span class="chat-typing-indicator" aria-hidden="true">
                      <span /><span /><span />
                    </span>
                  </div>
                </div>
              </div>

              <div class="chat-input-row">
                <textarea
                  ref="inputEl"
                  v-model="inputText"
                  class="chat-input"
                  aria-label="Digite sua mensagem"
                  placeholder="Digite sua mensagem..."
                  rows="1"
                  maxlength="4000"
                  @keydown="onKeydown"
                  @input="autoResize"
                />
                <button
                  type="button"
                  class="chat-send-btn"
                  @click="enviar"
                  :disabled="chatStore.loading || !inputText.trim()"
                  aria-label="Enviar mensagem"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" width="17" height="17" aria-hidden="true"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
                </button>
              </div>
            </template>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { ref, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { useChatStore } from '../stores/chat.js'

const chatStore = useChatStore()

const sugestoesIniciais = [
  'Sugira um lanche rápido com ~300 kcal e boa proteína',
  'Quais alimentos da TACO são ricos em proteína e baixos em gordura?',
  'Como dividir minhas proteínas ao longo do dia?',
]

const panelEl    = ref(null)
const messagesEl = ref(null)
const inputEl    = ref(null)
const inputText  = ref('')
const loadingNew = ref(false)
const isMobile   = ref(window.innerWidth <= 767)
const mobileView = ref('chat') // no mobile abre direto na conversa ativa
let previousFocus = null

function onResize() { isMobile.value = window.innerWidth <= 767 }
function onDocKeydown(e) {
  if (e.key === 'Escape' && chatStore.panelAberto) {
    e.preventDefault()
    fechar()
  }
}

onMounted(() => {
  window.addEventListener('resize', onResize)
  document.addEventListener('keydown', onDocKeydown)
})
onUnmounted(() => {
  window.removeEventListener('resize', onResize)
  document.removeEventListener('keydown', onDocKeydown)
})

function fechar() {
  chatStore.panelAberto = false
}

watch(() => chatStore.panelAberto, async (open) => {
  if (open) {
    previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    if (isMobile.value) mobileView.value = 'chat'
    await nextTick()
    if (inputEl.value && (!isMobile.value || mobileView.value === 'chat')) {
      inputEl.value.focus()
    } else {
      panelEl.value?.focus()
    }
  } else if (previousFocus) {
    const target = previousFocus
    previousFocus = null
    nextTick(() => target.focus?.())
  }
})

async function scrollToBottom() {
  await nextTick()
  if (messagesEl.value) messagesEl.value.scrollTop = messagesEl.value.scrollHeight
}
watch(() => chatStore.messages.length, scrollToBottom)
watch(() => chatStore.loading, scrollToBottom)

async function selecionarConversa(id) {
  await chatStore.selecionarConversa(id)
  mobileView.value = 'chat'
  nextTick(() => inputEl.value?.focus())
}

async function novaConversa() {
  loadingNew.value = true
  try {
    const conv = await chatStore.criarConversa()
    if (conv) {
      mobileView.value = 'chat'
      nextTick(() => inputEl.value?.focus())
    }
  } finally {
    loadingNew.value = false
  }
}

async function enviarSugestao(texto) {
  if (chatStore.loading) return
  await chatStore.enviarMensagem(texto)
}

async function enviar() {
  const text = inputText.value.trim()
  if (!text || chatStore.loading) return
  inputText.value = ''
  if (inputEl.value) inputEl.value.style.height = 'auto'
  await chatStore.enviarMensagem(text)
}

function onKeydown(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    enviar()
  }
}

function autoResize(e) {
  const el = e.target
  el.style.height = 'auto'
  el.style.height = Math.min(el.scrollHeight, 120) + 'px'
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br>')
}

function escapeInline(text) {
  let t = String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
  // Preserva código inline antes de processar negrito/itálico
  const codes = []
  t = t.replace(/`([^`]+)`/g, (_, code) => {
    codes.push(`<code class="chat-code">${code}</code>`)
    return `\x00C${codes.length - 1}\x00`
  })
  t = t.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  t = t.replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '<em>$1</em>')
  t = t.replace(/\x00C(\d+)\x00/g, (_, i) => codes[Number(i)])
  return t
}

function renderMarkdown(raw) {
  const lines = String(raw).split('\n')
  const out = []
  let listTag = null

  function fecharLista() {
    if (listTag) { out.push(`</${listTag}>`); listTag = null }
  }

  for (const line of lines) {
    const ulMatch = line.match(/^[\-\*•] (.+)$/)
    const olMatch = line.match(/^\d+\. (.+)$/)
    if (ulMatch) {
      if (listTag !== 'ul') { fecharLista(); out.push('<ul class="chat-md-list">'); listTag = 'ul' }
      out.push(`<li>${escapeInline(ulMatch[1])}</li>`)
    } else if (olMatch) {
      if (listTag !== 'ol') { fecharLista(); out.push('<ol class="chat-md-list chat-md-list--ol">'); listTag = 'ol' }
      out.push(`<li>${escapeInline(olMatch[1])}</li>`)
    } else {
      fecharLista()
      out.push(line === '' ? '<br>' : escapeInline(line) + '<br>')
    }
  }
  fecharLista()

  return out.join('')
}
</script>

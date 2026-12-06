import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { api } from '../composables/api.js'
import { useUIStore } from './ui.js'

export const useChatStore = defineStore('chat', () => {
  const panelAberto          = ref(false)
  const conversations        = ref([])
  const activeId             = ref(null)
  const messages             = ref([])
  const pendingIds           = ref([])
  const loadingConversations = ref(false)

  let sessionSeq = 0
  let loadSeq    = 0

  const loading = computed(() =>
    Boolean(activeId.value && pendingIds.value.includes(activeId.value))
  )

  function resetar() {
    sessionSeq++
    loadSeq++
    panelAberto.value          = false
    conversations.value        = []
    activeId.value             = null
    messages.value             = []
    pendingIds.value           = []
    loadingConversations.value = false
  }

  async function carregarConversas() {
    const seq = sessionSeq
    loadingConversations.value = true
    try {
      const list = await api.getChatConversations()
      if (seq !== sessionSeq) return false
      conversations.value = list
      return true
    } catch (err) {
      console.warn('[chat] carregarConversas:', err)
      if (seq === sessionSeq) {
        useUIStore().mostrarToast('Não foi possível carregar as conversas.', 'error')
      }
      return false
    } finally {
      if (seq === sessionSeq) loadingConversations.value = false
    }
  }

  async function criarConversa() {
    const seq = sessionSeq
    try {
      const conv = await api.createChatConversation()
      if (seq !== sessionSeq) return null
      conversations.value.unshift(conv)
      await _carregarMensagens(conv.id)
      return conv
    } catch (err) {
      console.warn('[chat] criarConversa:', err)
      if (seq === sessionSeq) {
        useUIStore().mostrarToast('Não foi possível criar uma nova conversa.', 'error')
      }
      return null
    }
  }

  async function selecionarConversa(id) {
    if (activeId.value === id) return
    await _carregarMensagens(id)
  }

  async function _carregarMensagens(id) {
    const seq = sessionSeq
    const req = ++loadSeq
    activeId.value = id
    messages.value = []
    try {
      const list = await api.getChatMessages(id)
      if (seq !== sessionSeq || req !== loadSeq) return
      messages.value = list
    } catch (err) {
      console.warn('[chat] carregarMensagens:', err)
      if (seq === sessionSeq && req === loadSeq) {
        useUIStore().mostrarToast('Não foi possível carregar as mensagens.', 'error')
      }
    }
  }

  async function enviarMensagem(content) {
    const targetId = activeId.value
    const text = String(content || '').trim()
    if (!targetId || !text || pendingIds.value.includes(targetId)) return

    const seq = sessionSeq
    messages.value.push({
      id: `tmp-u-${Date.now()}`,
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
    })
    pendingIds.value = [...pendingIds.value, targetId]
    try {
      const response = await api.sendChatMessage(targetId, text)
      if (seq !== sessionSeq) return
      if (activeId.value === targetId) {
        messages.value.push(response)
      }
      _atualizarConversa(targetId, response.createdAt, text)
    } catch (err) {
      console.warn('[chat] enviarMensagem:', err)
      if (seq === sessionSeq && activeId.value === targetId) {
        messages.value.push({
          id: `tmp-e-${Date.now()}`,
          role: 'assistant',
          content: err?.message || 'Erro ao obter resposta. Tente novamente.',
          createdAt: new Date().toISOString(),
        })
      }
    } finally {
      if (seq === sessionSeq) {
        pendingIds.value = pendingIds.value.filter(id => id !== targetId)
      }
    }
  }

  function _atualizarConversa(id, updatedAt, firstContent) {
    const idx = conversations.value.findIndex(c => c.id === id)
    if (idx < 0) return
    const conv = { ...conversations.value[idx], updatedAt }
    if (conv.title === 'Nova conversa') {
      conv.title = firstContent.slice(0, 50) + (firstContent.length > 50 ? '…' : '')
    }
    conversations.value.splice(idx, 1)
    conversations.value.unshift(conv)
  }

  async function abrirPanel() {
    panelAberto.value = true
    if (conversations.value.length === 0) {
      const ok = await carregarConversas()
      if (!ok) return
    }
    if (conversations.value.length === 0) {
      await criarConversa()
    } else if (!activeId.value) {
      await _carregarMensagens(conversations.value[0].id)
    }
  }

  return {
    panelAberto,
    conversations,
    activeId,
    messages,
    loading,
    loadingConversations,
    resetar,
    abrirPanel,
    carregarConversas,
    criarConversa,
    selecionarConversa,
    enviarMensagem,
  }
})

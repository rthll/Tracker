<template>
  <div class="page-heading">
    <div>
      <span class="panel-kicker">Alimentos</span>
      <h2>Cadastro e biblioteca</h2>
    </div>
    <p>Cadastre os valores por 100g e use os alimentos no registro rápido.</p>
  </div>

  <section class="content-grid single-page-grid">
    <article class="panel" ref="formPanelRef">
      <div class="panel-heading">
        <div>
          <span class="panel-kicker">{{ editandoId ? 'Edição' : 'Cadastro' }}</span>
          <h2>{{ editandoId ? 'Editar alimento' : 'Cadastrar alimento' }}</h2>
        </div>
      </div>
      <div class="form-grid">
        <div class="field-group span-12">
          <label for="alimentoNome" class="form-label">Nome do alimento</label>
          <input id="alimentoNome" ref="nomeInputRef" type="text" v-model="form.nome" class="form-control" placeholder="Ex.: Frango grelhado">
        </div>
        <div class="field-group span-6 span-md-3">
          <label for="alimentoCarbs" class="form-label">Carboidratos (g)</label>
          <input id="alimentoCarbs" type="number" v-model="form.carboidratos" class="form-control" placeholder="0" min="0" step="0.01" inputmode="decimal">
        </div>
        <div class="field-group span-6 span-md-3">
          <label for="alimentoProt" class="form-label">Proteínas (g)</label>
          <input id="alimentoProt" type="number" v-model="form.proteinas" class="form-control" placeholder="0" min="0" step="0.01" inputmode="decimal">
        </div>
        <div class="field-group span-6 span-md-3">
          <label for="alimentoGord" class="form-label">Gorduras (g)</label>
          <input id="alimentoGord" type="number" v-model="form.gorduras" class="form-control" placeholder="0" min="0" step="0.01" inputmode="decimal">
        </div>
        <div class="field-group span-6 span-md-3">
          <label for="alimentoFibra" class="form-label">Fibras (g) <small class="label-opt">opcional</small></label>
          <input id="alimentoFibra" type="number" v-model="form.fibra" class="form-control" placeholder="0" min="0" step="0.01" inputmode="decimal">
        </div>
        <div class="field-group span-12">
          <label for="alimentoKcal" class="form-label">Calorias (kcal / 100g)</label>
          <div class="kcal-auto-row">
            <input id="alimentoKcal" type="number" v-model="form.calorias" class="form-control" :placeholder="kcalEstimadas > 0 ? `Sugestão: ${kcalEstimadas}` : '0'" min="0" step="0.01" inputmode="decimal">
            <button
              v-if="kcalEstimadas > 0 && mostrarSugestaoKcal"
              type="button"
              class="btn btn-outline-secondary btn-compact"
              @click="form.calorias = String(kcalEstimadas)"
            >Usar {{ kcalEstimadas }} kcal</button>
          </div>
          <p v-if="kcalEstimadas > 0" class="field-hint">Estimativa pelos macros (4·C + 4·P + 9·G): <strong>{{ kcalEstimadas }} kcal</strong>.</p>
        </div>
        <div class="field-group span-12 food-form-actions form-actions-bounded">
          <button class="btn btn-primary" @click="salvarAlimento" type="button">
            {{ editandoId ? 'Salvar alterações' : 'Cadastrar alimento' }}
          </button>
          <button v-if="editandoId" class="btn btn-outline-secondary" @click="cancelarEdicao" type="button">
            Cancelar edição
          </button>
        </div>
      </div>
    </article>

    <article class="panel">
      <div class="quick-block-heading">
        <h3>Alimentos personalizados</h3>
        <span><strong>{{ alimentosPersonalizados.length }}</strong> cadastrados</span>
      </div>
      <p class="field-hint food-base-hint">
        Base TACO carregada: <strong>{{ alimentosTaco.length }}</strong> alimentos disponíveis no registro rápido.
      </p>

      <div v-if="alimentosPersonalizados.length > 0" class="field-group food-filter-group">
        <label for="filtroAlimentosPers" class="visually-hidden">Filtrar alimentos personalizados</label>
        <input
          id="filtroAlimentosPers"
          type="search"
          v-model="filtro"
          class="form-control"
          placeholder="Filtrar seus alimentos..."
          enterkeyhint="search"
        >
      </div>

      <div class="chip-list food-library">
        <span v-if="!alimentosPersonalizados.length" class="chip-empty">Nenhum alimento personalizado cadastrado.</span>
        <span v-else-if="!alimentosFiltrados.length" class="chip-empty">Nenhum alimento corresponde ao filtro.</span>
        <template v-else>
          <div
            v-for="alimento in alimentosFiltrados"
            :key="alimento.id"
            class="food-chip food-chip-custom"
            :class="{ 'is-editing': alimento.id === editandoId }">
            <button
              type="button"
              class="food-chip-main"
              @click="selecionarAlimento(alimento.id)">
              <span class="food-chip-name">{{ alimento.nome }}</span>
              <span class="food-chip-macros">
                C {{ fmt(alimento.carboidratos) }}g · P {{ fmt(alimento.proteinas) }}g · G {{ fmt(alimento.gorduras) }}g · {{ fmt(alimento.calorias) }} kcal/100g
              </span>
            </button>
            <div class="food-chip-actions">
              <button
                type="button"
                class="editar-registro"
                :aria-label="`Editar ${alimento.nome}`"
                @click="iniciarEdicao(alimento)">Editar</button>
              <button
                type="button"
                class="remover"
                :aria-label="`Remover ${alimento.nome}`"
                @click="removerAlimento(alimento)">&times;</button>
            </div>
          </div>
        </template>
      </div>
    </article>
  </section>
</template>

<script setup>
import { ref, computed, nextTick } from 'vue'
import { useFoodStore } from '../stores/food.js'
import { useTrackerStore } from '../stores/tracker.js'
import { useUIStore } from '../stores/ui.js'

const foodStore    = useFoodStore()
const trackerStore = useTrackerStore()
const uiStore      = useUIStore()

const formPanelRef = ref(null)
const nomeInputRef = ref(null)
const filtro       = ref('')

const alimentosPersonalizados = computed(() =>
  [...foodStore.alimentosPersonalizados].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
)

const alimentosFiltrados = computed(() => {
  const q = foodStore.normText(filtro.value)
  if (!q) return alimentosPersonalizados.value
  return alimentosPersonalizados.value.filter(a => foodStore.normText(a.nome).includes(q))
})

const alimentosTaco = computed(() => foodStore.alimentosTaco)

const formVazio = () => ({ nome: '', carboidratos: '', proteinas: '', gorduras: '', fibra: '', calorias: '' })
const form       = ref(formVazio())
const editandoId = ref(null)

function parseCampo(v) {
  if (v === '' || v === null || v === undefined) return 0
  return Number(String(v).replace(',', '.'))
}

const kcalEstimadas = computed(() => {
  const c = parseCampo(form.value.carboidratos)
  const p = parseCampo(form.value.proteinas)
  const g = parseCampo(form.value.gorduras)
  if (![c, p, g].every(n => Number.isFinite(n) && n >= 0)) return 0
  return Math.round(c * 4 + p * 4 + g * 9)
})

const mostrarSugestaoKcal = computed(() => {
  if (form.value.calorias === '' || form.value.calorias === null) return true
  const atual = parseCampo(form.value.calorias)
  return !Number.isFinite(atual) || Math.round(atual) !== kcalEstimadas.value
})

function fmt(v) { return String(Math.round(Number(v) || 0)) }

function limparForm() {
  form.value = formVazio()
  editandoId.value = null
}

function salvarAlimento() {
  const { nome, carboidratos, proteinas, gorduras, fibra, calorias } = form.value
  if (!nome.trim()) {
    uiStore.mostrarToast('Informe o nome do alimento.', 'error')
    return
  }
  const c = parseCampo(carboidratos)
  const p = parseCampo(proteinas)
  const g = parseCampo(gorduras)
  const f = parseCampo(fibra)
  const kcalBruto = calorias === '' || calorias === null || calorias === undefined
    ? kcalEstimadas.value
    : parseCampo(calorias)

  if ([c, p, g, f, kcalBruto].some(v => !Number.isFinite(v) || v < 0)) {
    uiStore.mostrarToast('Informe valores nutricionais maiores ou iguais a zero.', 'error')
    return
  }

  const dados = { nome: nome.trim(), carboidratos: c, proteinas: p, gorduras: g, fibra: f, calorias: kcalBruto }
  if (editandoId.value) {
    trackerStore.atualizarAlimento(editandoId.value, dados)
    uiStore.mostrarToast('Alimento atualizado com sucesso.', 'success')
  } else {
    trackerStore.adicionarAlimento(dados)
    uiStore.mostrarToast('Alimento cadastrado com sucesso.', 'success')
  }
  limparForm()
}

function iniciarEdicao(alimento) {
  editandoId.value = alimento.id
  form.value = {
    nome:         alimento.nome,
    carboidratos: alimento.carboidratos ? String(alimento.carboidratos) : '0',
    proteinas:    alimento.proteinas    ? String(alimento.proteinas)    : '0',
    gorduras:     alimento.gorduras     ? String(alimento.gorduras)     : '0',
    fibra:        alimento.fibra        ? String(alimento.fibra)        : '',
    calorias:     alimento.calorias     ? String(alimento.calorias)     : '0',
  }
  nextTick(() => {
    formPanelRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    nomeInputRef.value?.focus()
  })
}

function cancelarEdicao() {
  limparForm()
}

async function removerAlimento(alimento) {
  const ok = await uiStore.abrirConfirmacao({
    titulo: `Remover "${alimento.nome}"?`,
    mensagem: 'Registros antigos em suas refeições serão preservados.',
    confirmarLabel: 'Sim, remover',
    cancelarLabel: 'Voltar',
    destrutivo: true,
  })
  if (!ok) return
  trackerStore.removerAlimento(alimento.id)
  if (editandoId.value === alimento.id) limparForm()
  uiStore.mostrarToast('Alimento removido.', 'success')
}

function selecionarAlimento(id) {
  const isMobile = window.matchMedia?.('(max-width: 767px)').matches
  if (isMobile) {
    uiStore.abrirQuickAdd({ alimentoId: id })
    return
  }
  uiStore.preselectedFoodId = id
  uiStore.navegarPara('dashboard')
}
</script>

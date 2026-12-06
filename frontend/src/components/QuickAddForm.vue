<template>
  <div class="form-grid quick-add-grid">
    <div class="field-group span-12">
      <label :for="inputId" class="form-label">Buscar alimento</label>
      <FoodSearchDropdown
        ref="searchDropdownRef"
        :food-search="foodSearch"
        :input-id="inputId"
        @selecionar="selecionarAlimento"
      >
        <template #after-input>
          <button
            class="favorite-toggle"
            type="button"
            aria-label="Favoritar alimento selecionado"
            :aria-pressed="isFavorito"
            title="Favoritar alimento"
            :class="{ 'is-favorito': isFavorito }"
            @click="alternarFavorito"
          >{{ isFavorito ? '&#9733;' : '&#9734;' }}</button>
        </template>
      </FoodSearchDropdown>

      <div class="food-category-shortcuts">
        <button
          v-for="cat in foodSearch.categorias"
          :key="cat.id"
          type="button"
          class="food-category-chip"
          @click="foodSearch.buscarPorCategoria(cat.id)"
        >{{ cat.label }}</button>
      </div>

      <p class="field-hint">
        {{ alimentoSelecionado
          ? `${alimentoSelecionado.nome} — C ${fmt(alimentoSelecionado.carboidratos)}g · P ${fmt(alimentoSelecionado.proteinas)}g · G ${fmt(alimentoSelecionado.gorduras)}g · ${fmt(alimentoSelecionado.calorias)} kcal/100g`
          : 'Selecione um alimento para adicionar à refeição.' }}
      </p>
    </div>

    <div class="field-group span-12 span-md-6">
      <label :for="selectId" class="form-label">Refeição</label>
      <AppSelect
        v-model="refeicaoSelecionada"
        :trigger-id="selectId"
        :options="tiposRefeicao.map(t => ({ value: t.id, label: t.nome }))"
      />
    </div>

    <div class="field-group span-12 span-md-6">
      <label :for="qtdId" class="form-label">Quantidade (g)</label>
      <input
        type="number"
        :id="qtdId"
        ref="qtdRef"
        v-model="quantidadeTexto"
        class="form-control"
        placeholder="Ex.: 150"
        min="0.01"
        step="0.01"
        inputmode="decimal"
        enterkeyhint="done"
        @keydown.enter.prevent="adicionarRefeicao"
      >
      <div class="qty-quick-chips" role="group" aria-label="Porções rápidas">
        <button
          v-for="g in porcoesRapidas"
          :key="g"
          type="button"
          class="qty-chip"
          :class="{ 'is-active': quantidadeNum === g }"
          @click="quantidadeTexto = String(g)"
        >{{ g }}g</button>
      </div>
    </div>

    <!-- Pré-visualização ao vivo dos macros calculados -->
    <div v-if="previewMacros" class="field-group span-12">
      <div class="quick-add-preview" aria-live="polite">
        <span class="quick-add-preview-title">Nesta porção ({{ fmt(quantidadeNum) }}g)</span>
        <div class="quick-add-preview-values">
          <span class="rmacro rmacro-c">C {{ fmt(previewMacros.carboidratos) }}g</span>
          <span class="rmacro rmacro-p">P {{ fmt(previewMacros.proteinas) }}g</span>
          <span class="rmacro rmacro-g">G {{ fmt(previewMacros.gorduras) }}g</span>
          <span class="rmacro rmacro-cal">{{ fmt(previewMacros.calorias) }} kcal</span>
        </div>
      </div>
    </div>

    <div class="field-group span-12 align-end">
      <button class="btn btn-accent w-100" type="button" @click="adicionarRefeicao">Adicionar à refeição</button>
    </div>

    <div class="field-group span-12 shortcuts-grid">
      <div class="quick-block">
        <div class="quick-block-heading"><h3>Favoritos</h3></div>
        <div class="chip-list chip-list--scroll-mobile">
          <span v-if="!alimentosFavoritos.length" class="chip-empty">Nenhum favorito.</span>
          <button
            v-for="alimento in alimentosFavoritos"
            :key="alimento.id"
            type="button"
            class="food-chip"
            @click="selecionarAlimento(alimento)"
          >
            <span class="food-chip-name">{{ alimento.nome }}</span>
            <span class="food-chip-macros">{{ fmt(alimento.calorias) }} kcal/100g</span>
          </button>
        </div>
      </div>
      <div class="quick-block">
        <div class="quick-block-heading"><h3>Recentes</h3></div>
        <div class="chip-list chip-list--scroll-mobile">
          <span v-if="!alimentosHistorico.length" class="chip-empty">Nenhum registro recente.</span>
          <button
            v-for="alimento in alimentosHistorico"
            :key="alimento.id"
            type="button"
            class="food-chip"
            @click="selecionarAlimento(alimento)"
          >
            <span class="food-chip-name">{{ alimento.nome }}</span>
            <span class="food-chip-macros">{{ fmt(alimento.calorias) }} kcal/100g</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted } from 'vue'
import { useTrackerStore } from '../stores/tracker.js'
import { useFoodStore } from '../stores/food.js'
import { useUIStore } from '../stores/ui.js'
import { useFoodSearch } from '../composables/useFoodSearch.js'
import AppSelect from './AppSelect.vue'
import FoodSearchDropdown from './FoodSearchDropdown.vue'

const props = defineProps({
  inputId:           { type: String, default: 'buscaAlimento' },
  initialRefeicaoId: { type: String, default: '' },
  consumePreselect:  { type: Boolean, default: true },
})

const emit = defineEmits(['adicionado'])

const trackerStore = useTrackerStore()
const foodStore    = useFoodStore()
const uiStore      = useUIStore()
const foodSearch   = useFoodSearch()

const porcoesRapidas = [50, 100, 150, 200]
const selectId = computed(() => `${props.inputId}-refeicao`)
const qtdId    = computed(() => `${props.inputId}-qtd`)

const refeicaoSelecionada = ref('')
const quantidadeTexto     = ref('')
const searchDropdownRef   = ref(null)
const qtdRef              = ref(null)

const tiposRefeicao      = computed(() => trackerStore.tiposRefeicao)
const alimentosFavoritos = computed(() => foodStore.alimentosFavoritos)
const alimentosHistorico = computed(() => foodStore.alimentosHistorico)
const alimentoSelecionado = computed(() => foodSearch.alimentoSelecionado.value)

const quantidadeNum = computed(() => {
  const n = Number.parseFloat(String(quantidadeTexto.value).replace(',', '.'))
  return Number.isFinite(n) && n > 0 ? n : 0
})

const previewMacros = computed(() => {
  if (!alimentoSelecionado.value || quantidadeNum.value <= 0) return null
  const f = quantidadeNum.value / 100
  return {
    carboidratos: alimentoSelecionado.value.carboidratos * f,
    proteinas:    alimentoSelecionado.value.proteinas    * f,
    gorduras:     alimentoSelecionado.value.gorduras     * f,
    calorias:     alimentoSelecionado.value.calorias     * f,
  }
})

const isFavorito = computed(() => {
  const id = foodSearch.alimentoSelecionadoId.value
  return id ? foodStore.favoritos.includes(id) : false
})

function sugerirRefeicaoPorHorario(tipos) {
  if (!tipos.length) return ''
  const h = new Date().getHours()
  const preferida = h < 10 ? 'cafe' : h < 15 ? 'almoco' : (h >= 18 && h < 22) ? 'jantar' : 'lanches'
  return tipos.some(t => t.id === preferida) ? preferida : tipos[0].id
}

watch(() => props.initialRefeicaoId, (id) => {
  if (id && tiposRefeicao.value.some(t => t.id === id)) {
    refeicaoSelecionada.value = id
  }
}, { immediate: true })

watch(tiposRefeicao, (tipos) => {
  if (!tipos.length) {
    refeicaoSelecionada.value = ''
  } else if (props.initialRefeicaoId && tipos.some(t => t.id === props.initialRefeicaoId)) {
    refeicaoSelecionada.value = props.initialRefeicaoId
  } else if (!tipos.some(t => t.id === refeicaoSelecionada.value)) {
    refeicaoSelecionada.value = sugerirRefeicaoPorHorario(tipos)
  }
}, { immediate: true })

async function aplicarPreselecao(id = uiStore.preselectedFoodId) {
  if (!props.consumePreselect || !id) return
  const alimento = foodStore.getAlimentoPorId(id)
  if (alimento) {
    foodSearch.selecionar(alimento)
    uiStore.preselectedFoodId = null
    await nextTick()
    qtdRef.value?.focus()
  }
}

watch(() => uiStore.preselectedFoodId, (id) => {
  if (id) aplicarPreselecao(id)
})

onMounted(() => {
  aplicarPreselecao()
})

function fmt(v) { return String(Math.round(Number(v) || 0)) }

function selecionarAlimento(alimento) {
  foodSearch.selecionar(alimento)
  nextTick(() => qtdRef.value?.focus())
}

function alternarFavorito() {
  const id = foodSearch.alimentoSelecionadoId.value
  if (!id) {
    uiStore.mostrarToast('Selecione um alimento para favoritar.', 'info')
    return
  }
  trackerStore.alternarFavorito(id)
}

function adicionarRefeicao() {
  const alimento = alimentoSelecionado.value
  if (!alimento) { uiStore.mostrarToast('Selecione um alimento.', 'error'); return }
  if (quantidadeNum.value <= 0) { uiStore.mostrarToast('Informe uma quantidade válida.', 'error'); return }
  if (!refeicaoSelecionada.value) { uiStore.mostrarToast('Selecione uma refeição.', 'error'); return }

  const item = trackerStore.criarItemRefeicao(alimento, quantidadeNum.value)
  const salvo = trackerStore.adicionarRefeicao(trackerStore.dataAtual, refeicaoSelecionada.value, item)
  if (!salvo) {
    uiStore.mostrarToast('Selecione uma data válida antes de adicionar.', 'error')
    return
  }
  trackerStore.registrarHistoricoAlimento(alimento.id)

  const nomeRef = tiposRefeicao.value.find(t => t.id === refeicaoSelecionada.value)?.nome
  uiStore.mostrarToast(
    nomeRef ? `${alimento.nome} adicionado em ${nomeRef}.` : `${alimento.nome} adicionado.`,
    'success'
  )
  foodSearch.limpar()
  quantidadeTexto.value = ''
  emit('adicionado')
}

function focarBusca() {
  nextTick(() => searchDropdownRef.value?.focusInput())
}

function prepararAbertura() {
  if (props.initialRefeicaoId && tiposRefeicao.value.some(t => t.id === props.initialRefeicaoId)) {
    refeicaoSelecionada.value = props.initialRefeicaoId
  } else if (!refeicaoSelecionada.value || !tiposRefeicao.value.some(t => t.id === refeicaoSelecionada.value)) {
    refeicaoSelecionada.value = sugerirRefeicaoPorHorario(tiposRefeicao.value)
  }
  if (uiStore.preselectedFoodId) {
    aplicarPreselecao(uiStore.preselectedFoodId)
  } else {
    focarBusca()
  }
}

defineExpose({ focarBusca, prepararAbertura })
</script>

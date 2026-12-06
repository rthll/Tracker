<template>
  <div class="page-heading page-heading--dashboard">
    <div>
      <span class="panel-kicker">Dashboard</span>
      <h2>Uso diário</h2>
    </div>
    <p>Resumo do dia e registro rápido de alimento em uma refeição.</p>
  </div>

  <!-- Banner de primeiro acesso quando nenhuma meta foi definida -->
  <div v-if="semMetasDefinidas" class="onboarding-cta" role="region" aria-label="Configuração inicial">
    <div class="onboarding-cta-copy">
      <strong>Configure suas metas em 30 segundos</strong>
      <span>Calcule sua TMB ou defina objetivos diários para acompanhar o progresso nos anéis.</span>
    </div>
    <div class="onboarding-cta-actions">
      <button type="button" class="btn btn-primary btn-compact" @click="uiStore.navegarPara('calculadora')">Calcular TMB</button>
      <button type="button" class="btn btn-outline-secondary btn-compact" @click="uiStore.navegarPara('metas')">Definir metas</button>
    </div>
  </div>

  <section class="daily-layout">
    <!-- Desktop: formulário de registro inline na coluna esquerda (no mobile abre via bottom sheet pelo FAB +) -->
    <article v-if="isDesktop" class="panel quick-add-panel">
      <div class="panel-heading">
        <div>
          <span class="panel-kicker">Registro</span>
          <h2>Adicionar alimento</h2>
        </div>
      </div>
      <QuickAddForm
        ref="quickAddFormRef"
        input-id="buscaAlimento"
        :consume-preselect="true"
      />
    </article>

    <!-- Anéis de macro e visão do dia (primeiro elemento no mobile!) -->
    <div class="dashboard-stack">
      <section class="macro-ring-grid" aria-label="Resumo nutricional do dia">
        <article v-for="m in rings" :key="m.chave" class="macro-ring-card" :class="m.cardClasse">
          <div class="macro-ring-wrap">
            <svg class="macro-ring-svg" viewBox="0 0 72 72" aria-hidden="true">
              <circle class="macro-ring-track" cx="36" cy="36" r="28"/>
              <circle class="macro-ring-fill" :class="[m.fillClasse, { 'ring-over': metasDiarias[m.chave] > 0 && animatedTotais[m.chave] > metasDiarias[m.chave] * 1.1 }]"
                cx="36" cy="36" r="28"
                :style="ringAnimReady ? { strokeDashoffset: circunf * (1 - ringPct(animatedTotais[m.chave], metasDiarias[m.chave])) } : {}"/>
            </svg>
            <div class="macro-ring-center"><span>{{ fmt(totais[m.chave]) }}</span><small>{{ m.unidade }}</small></div>
          </div>
          <span class="macro-ring-label">{{ m.nome }}</span>
          <span class="macro-ring-meta"
            :class="{ 'ring-meta--over': metasDiarias[m.chave] > 0 && totais[m.chave] > metasDiarias[m.chave] * 1.1, 'ring-meta--done': metasDiarias[m.chave] > 0 && totais[m.chave] >= metasDiarias[m.chave] }">
            {{ metasDiarias[m.chave] > 0 ? `meta: ${fmt(metasDiarias[m.chave])} ${m.unidade}` : 'sem meta' }}
          </span>
        </article>
      </section>

      <section class="dashboard-panel" aria-label="Progresso nutricional do dia">
        <div class="panel-heading dashboard-heading">
          <div>
            <span class="panel-kicker">Visão do dia</span>
            <h2>Progresso</h2>
          </div>
          <p>{{ statusCalorias }}</p>
        </div>

        <div class="dashboard-grid">
          <article class="dashboard-metric dashboard-metric-main">
            <span class="dashboard-label">Calorias consumidas</span>
            <div class="dashboard-main-value"><span>{{ fmt(totais.calorias) }}</span><small>kcal</small></div>
            <div class="dashboard-meta-row">
              <span>Meta: {{ fmt(metasDiarias.calorias) }} kcal</span>
              <strong>{{ textoCaloriasRestantes }}</strong>
            </div>
          </article>

          <article class="dashboard-metric">
            <span class="dashboard-label">Distribuição dos macros</span>
            <div class="macro-stack" aria-hidden="true">
              <span class="macro-stack-segment macro-carbs" :style="{ width: dist.carboidratos + '%' }"></span>
              <span class="macro-stack-segment macro-protein" :style="{ width: dist.proteinas + '%' }"></span>
              <span class="macro-stack-segment macro-fat" :style="{ width: dist.gorduras + '%' }"></span>
            </div>
            <div class="macro-distribution-list">
              <div><span>Carboidratos</span><strong>{{ fmt(dist.carboidratos) }}%</strong></div>
              <div><span>Proteínas</span><strong>{{ fmt(dist.proteinas) }}%</strong></div>
              <div><span>Gorduras</span><strong>{{ fmt(dist.gorduras) }}%</strong></div>
            </div>
          </article>
        </div>

        <div class="dashboard-chart-panel">
          <div class="dashboard-chart-heading">
            <span class="dashboard-label">Meta x consumido</span>
            <strong>{{ aderenciaTexto }}</strong>
          </div>
          <div class="macro-target-chart">
            <AppMacroBar
              v-for="m in chartItems" :key="m.chave"
              :value="totais[m.chave]"
              :target="metasDiarias[m.chave]"
              :color="m.color"
              :label="m.nome"
              :unit="m.unidade"
              :pct="chartPct(m)"
            />
          </div>
        </div>
      </section>
    </div>
  </section>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { useTrackerStore, calcularAderenciaPercentual } from '../stores/tracker.js'
import { useUIStore } from '../stores/ui.js'
import AppMacroBar from '../components/AppMacroBar.vue'
import QuickAddForm from '../components/QuickAddForm.vue'

const trackerStore = useTrackerStore()
const uiStore      = useUIStore()

const circunf = 175.93
const quickAddFormRef = ref(null)

// Breakpoint desktop (≥768px exibe formulário inline; mobile usa QuickAddSheet pelo FAB +)
const desktopMedia = typeof window !== 'undefined' && window.matchMedia
  ? window.matchMedia('(min-width: 768px)')
  : null
const isDesktop = ref(desktopMedia ? desktopMedia.matches : true)

function onMediaChange(e) {
  isDesktop.value = e.matches
}

const ringAnimReady  = ref(false)
const animatedTotais = ref({ carboidratos: 0, proteinas: 0, gorduras: 0, calorias: 0 })

function atenderFocusBuscaPendente() {
  if (!uiStore.focusBuscaPendente) return
  uiStore.focusBuscaPendente = false
  if (isDesktop.value) {
    quickAddFormRef.value?.focarBusca()
  } else {
    uiStore.abrirQuickAdd()
  }
}

watch(() => uiStore.focusBuscaPendente, (pendente) => {
  if (pendente) atenderFocusBuscaPendente()
})

// Se um alimento foi pré-selecionado no mobile, abre o bottom sheet automaticamente
watch(() => uiStore.preselectedFoodId, (id) => {
  if (id && !isDesktop.value && !uiStore.quickAddAberto) {
    uiStore.abrirQuickAdd({ alimentoId: id })
  }
})

onMounted(() => {
  desktopMedia?.addEventListener?.('change', onMediaChange)
  atenderFocusBuscaPendente()
  if (uiStore.preselectedFoodId && !isDesktop.value && !uiStore.quickAddAberto) {
    uiStore.abrirQuickAdd({ alimentoId: uiStore.preselectedFoodId })
  }
  nextTick(() => {
    animatedTotais.value = { ...totais.value }
    ringAnimReady.value = true
  })
})

onUnmounted(() => {
  desktopMedia?.removeEventListener?.('change', onMediaChange)
})

const metasDiarias = computed(() => trackerStore.metasDiarias)

const semMetasDefinidas = computed(() => {
  const m = metasDiarias.value
  return m.carboidratos <= 0 && m.proteinas <= 0 && m.gorduras <= 0 && m.calorias <= 0
})

const totais = computed(() =>
  trackerStore.getItensDoDia(trackerStore.dataAtual).reduce((acc, item) => {
    acc.carboidratos += Number(item.carboidratos) || 0
    acc.proteinas    += Number(item.proteinas)    || 0
    acc.gorduras     += Number(item.gorduras)     || 0
    acc.calorias     += Number(item.calorias)     || 0
    return acc
  }, { carboidratos: 0, proteinas: 0, gorduras: 0, calorias: 0 })
)

watch(totais, (v) => { animatedTotais.value = { ...v } })

const rings = [
  { chave: 'carboidratos', nome: 'Carboidratos', unidade: 'g',    fillClasse: 'ring-carbs',     cardClasse: '' },
  { chave: 'proteinas',    nome: 'Proteínas',    unidade: 'g',    fillClasse: 'ring-protein',   cardClasse: '' },
  { chave: 'gorduras',     nome: 'Gorduras',     unidade: 'g',    fillClasse: 'ring-fat',       cardClasse: '' },
  { chave: 'calorias',     nome: 'Calorias',     unidade: 'kcal', fillClasse: 'ring-calories',  cardClasse: 'macro-ring-card--calories' },
]

const chartItems = [
  { chave: 'carboidratos', nome: 'Carboidratos', unidade: 'g',    color: '#2563eb' },
  { chave: 'proteinas',    nome: 'Proteínas',    unidade: 'g',    color: 'var(--primary)' },
  { chave: 'gorduras',     nome: 'Gorduras',     unidade: 'g',    color: '#b76617' },
  { chave: 'calorias',     nome: 'Calorias',     unidade: 'kcal', color: 'var(--accent)' },
]

function fmt(v) { return String(Math.round(Number(v) || 0)) }

function ringPct(consumido, meta) {
  if (!meta) return 0
  return Math.min(consumido / meta, 1)
}

const dist = computed(() => {
  const t = totais.value
  const cals = { c: t.carboidratos * 4, p: t.proteinas * 4, g: t.gorduras * 9 }
  const total = cals.c + cals.p + cals.g
  return total > 0
    ? { carboidratos: (cals.c / total) * 100, proteinas: (cals.p / total) * 100, gorduras: (cals.g / total) * 100 }
    : { carboidratos: 0, proteinas: 0, gorduras: 0 }
})

const statusCalorias = computed(() => {
  const c = totais.value.calorias, m = metasDiarias.value.calorias
  if (!m) return c > 0 ? 'Consumo registrado. Defina metas para comparar o desempenho do dia.' : 'Defina metas e registre alimentos para acompanhar o progresso.'
  const r = m - c
  return r >= 0
    ? `Dia dentro da meta calórica: ${fmt((c / m) * 100)}% consumido.`
    : `Meta calórica excedida em ${fmt(Math.abs(r))} kcal.`
})

const textoCaloriasRestantes = computed(() => {
  const c = totais.value.calorias, m = metasDiarias.value.calorias
  if (!m) return 'Meta não definida'
  const r = m - c
  return r >= 0 ? `${fmt(r)} kcal restantes` : `${fmt(Math.abs(r))} kcal acima`
})

const aderenciaTexto = computed(() => {
  const pcts = chartItems
    .filter(m => metasDiarias.value[m.chave] > 0)
    .map(m => calcularAderenciaPercentual((totais.value[m.chave] / metasDiarias.value[m.chave]) * 100))
  if (!pcts.length) return 'Metas não definidas'
  return `${fmt(pcts.reduce((a, b) => a + b, 0) / pcts.length)}% de aderência média`
})

function chartPct(m) {
  const meta = metasDiarias.value[m.chave]
  if (!meta) return 0
  return (totais.value[m.chave] / meta) * 100
}
</script>

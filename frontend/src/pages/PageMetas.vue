<template>
  <div class="page-heading">
    <div>
      <span class="panel-kicker">Metas</span>
      <h2>Calorias e macronutrientes</h2>
    </div>
    <p>Defina os objetivos diários usados nos gráficos e barras de progresso.</p>
  </div>

  <section class="goals-panel" aria-label="Metas diárias">
    <div class="panel-heading goals-heading">
      <div>
        <span class="panel-kicker">Configuração</span>
        <h2>Metas diárias</h2>
      </div>
      <button class="btn btn-primary btn-compact" @click="salvar" type="button">Salvar metas</button>
    </div>

    <div class="goals-form">
      <div class="field-group">
        <label for="metaCarbs" class="form-label">Carboidratos (g)</label>
        <input id="metaCarbs" type="number" v-model="form.carboidratos" class="form-control" placeholder="Ex.: 220" min="0" step="0.01" inputmode="decimal">
      </div>
      <div class="field-group">
        <label for="metaProt" class="form-label">Proteínas (g)</label>
        <input id="metaProt" type="number" v-model="form.proteinas" class="form-control" placeholder="Ex.: 150" min="0" step="0.01" inputmode="decimal">
      </div>
      <div class="field-group">
        <label for="metaGord" class="form-label">Gorduras (g)</label>
        <input id="metaGord" type="number" v-model="form.gorduras" class="form-control" placeholder="Ex.: 65" min="0" step="0.01" inputmode="decimal">
      </div>
      <div class="field-group">
        <label for="metaKcal" class="form-label">Calorias (kcal)</label>
        <input id="metaKcal" type="number" v-model="form.calorias" class="form-control" placeholder="Ex.: 2065" min="0" step="0.01" inputmode="decimal">
      </div>
    </div>

    <div v-if="somaMacrosKcal > 0" class="goals-sync-bar" aria-live="polite">
      <span>
        Soma dos macros (4·C + 4·P + 9·G): <strong>{{ somaMacrosKcal }} kcal</strong>
        <template v-if="diferencaKcal !== 0 && caloriasFormNum > 0">
          ({{ diferencaKcal > 0 ? `+${diferencaKcal}` : diferencaKcal }} kcal em relação à meta calórica)
        </template>
      </span>
      <button
        v-if="diferencaKcal !== 0"
        type="button"
        class="btn-inline-link"
        @click="form.calorias = String(somaMacrosKcal)"
      >Sincronizar kcal</button>
    </div>

    <div class="goal-progress-grid">
      <article v-for="m in macros" :key="m.chave" class="goal-progress-card">
        <AppMacroBar
          :value="totais[m.chave]"
          :target="metas[m.chave]"
          :color="m.color"
          :label="m.nome"
          :unit="m.unidade"
          :pct="pct(totais[m.chave], metas[m.chave])"
        />
        <span class="goal-progress-detail">{{ detalhe(totais[m.chave], metas[m.chave], m.unidade) }}</span>
      </article>
    </div>
  </section>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useTrackerStore } from '../stores/tracker.js'
import { useUIStore } from '../stores/ui.js'
import AppMacroBar from '../components/AppMacroBar.vue'

const trackerStore = useTrackerStore()
const uiStore      = useUIStore()

const form = ref({ carboidratos: '', proteinas: '', gorduras: '', calorias: '' })

function toField(v) {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? String(n) : ''
}

function parseCampo(v) {
  if (v === '' || v === null || v === undefined) return 0
  return Number(String(v).replace(',', '.'))
}

watch(() => trackerStore.metasDiarias, (m) => {
  form.value = {
    carboidratos: toField(m.carboidratos),
    proteinas:    toField(m.proteinas),
    gorduras:     toField(m.gorduras),
    calorias:     toField(m.calorias),
  }
}, { immediate: true })

const metas = computed(() => trackerStore.metasDiarias)

const somaMacrosKcal = computed(() => {
  const c = parseCampo(form.value.carboidratos)
  const p = parseCampo(form.value.proteinas)
  const g = parseCampo(form.value.gorduras)
  if (![c, p, g].every(n => Number.isFinite(n) && n >= 0)) return 0
  return Math.round(c * 4 + p * 4 + g * 9)
})

const caloriasFormNum = computed(() => {
  const n = parseCampo(form.value.calorias)
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0
})

const diferencaKcal = computed(() => somaMacrosKcal.value - caloriasFormNum.value)

const totais = computed(() =>
  trackerStore.getItensDoDia(trackerStore.dataAtual).reduce((acc, item) => {
    acc.carboidratos += Number(item.carboidratos) || 0
    acc.proteinas    += Number(item.proteinas)    || 0
    acc.gorduras     += Number(item.gorduras)     || 0
    acc.calorias     += Number(item.calorias)     || 0
    return acc
  }, { carboidratos: 0, proteinas: 0, gorduras: 0, calorias: 0 })
)

const macros = [
  { chave: 'carboidratos', nome: 'Carboidratos', unidade: 'g',    color: '#2563eb'        },
  { chave: 'proteinas',    nome: 'Proteínas',    unidade: 'g',    color: 'var(--primary)' },
  { chave: 'gorduras',     nome: 'Gorduras',     unidade: 'g',    color: '#b76617'        },
  { chave: 'calorias',     nome: 'Calorias',     unidade: 'kcal', color: 'var(--accent)'  },
]

function fmt(v) { return String(Math.round(Number(v) || 0)) }

function pct(consumido, meta) {
  if (!meta) return 0
  return Math.round((consumido / meta) * 100)
}

function detalhe(consumido, meta, unidade) {
  if (!meta) return 'Meta não definida'
  const restante = meta - consumido
  return restante >= 0
    ? `Faltam ${fmt(restante)} ${unidade}`
    : `Excedeu ${fmt(Math.abs(restante))} ${unidade}`
}

function salvar() {
  const novas = {
    carboidratos: parseCampo(form.value.carboidratos),
    proteinas:    parseCampo(form.value.proteinas),
    gorduras:     parseCampo(form.value.gorduras),
    calorias:     parseCampo(form.value.calorias),
  }
  if (Object.values(novas).some(v => !Number.isFinite(v) || v < 0)) {
    uiStore.mostrarToast('Informe metas maiores ou iguais a zero.', 'error')
    return
  }
  trackerStore.atualizarMetasDiarias(novas)
  uiStore.mostrarToast('Metas salvas com sucesso.', 'success')
}
</script>

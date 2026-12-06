<template>
  <div class="page-heading">
    <div>
      <span class="panel-kicker">Calculadora</span>
      <h2>TMB e gasto diário</h2>
    </div>
    <p>Estime sua taxa metabólica basal (ou gasto total com nível de atividade) e a distribuição de macros.</p>
  </div>

  <section class="bmr-panel" aria-label="Calculadora de taxa metabólica basal">
    <div class="panel-heading bmr-heading">
      <div>
        <span class="panel-kicker">Método</span>
        <h2>{{ nomeEquacao }}</h2>
      </div>
      <span class="bmr-method">{{ fatorNum > 1 ? 'TDEE estimado' : 'TMB estimada' }}</span>
    </div>

    <div class="bmr-grid">
      <div class="bmr-form">
        <div class="field-group bmr-equacao" :class="{ 'is-solo': form.equacao !== 'katch' }">
          <label for="calcEquacao" class="form-label">Equação</label>
          <AppSelect v-model="form.equacao" trigger-id="calcEquacao" @update:model-value="recalcularSeResultado" :options="[
            { value: 'mifflin', label: 'Mifflin-St Jeor' },
            { value: 'katch',   label: 'Katch-McArdle (usa % gordura)' },
          ]" />
        </div>

        <div class="field-group bmr-gordura" v-if="form.equacao === 'katch'">
          <label for="calcGordura" class="form-label">Gordura corporal (%)</label>
          <input id="calcGordura" type="number" v-model="form.gorduraCorporal" class="form-control" placeholder="Ex.: 18" min="1" max="70" step="0.1" inputmode="decimal">
        </div>

        <div class="field-group" v-if="form.equacao !== 'katch'">
          <label for="calcSexo" class="form-label">Sexo</label>
          <AppSelect v-model="form.sexo" trigger-id="calcSexo" placeholder="Selecione" :options="[
            { value: 'masculino', label: 'Masculino' },
            { value: 'feminino',  label: 'Feminino'  },
          ]" />
        </div>

        <div class="field-group">
          <label for="calcPeso" class="form-label">Peso (kg)</label>
          <input id="calcPeso" type="number" v-model="form.peso" class="form-control" placeholder="Ex.: 78" min="1" step="0.01" inputmode="decimal">
        </div>

        <div class="field-group" v-if="form.equacao !== 'katch'">
          <label for="calcAltura" class="form-label">Altura (cm)</label>
          <input id="calcAltura" type="number" v-model="form.altura" class="form-control" placeholder="Ex.: 175" min="1" step="0.1" inputmode="decimal">
        </div>

        <div class="field-group" v-if="form.equacao !== 'katch'">
          <label for="calcIdade" class="form-label">Idade (anos)</label>
          <input id="calcIdade" type="number" v-model="form.idade" class="form-control" placeholder="Ex.: 30" min="1" step="1" inputmode="numeric">
        </div>

        <div class="field-group bmr-objetivo">
          <label for="calcAtividade" class="form-label">Nível de atividade</label>
          <AppSelect v-model="fatorAtividade" trigger-id="calcAtividade" :options="[
            { value: '1',     label: 'Apenas repouso (TMB pura)' },
            { value: '1.2',   label: 'Sedentário (1,2×)' },
            { value: '1.375', label: 'Leve — 1 a 3x/sem (1,375×)' },
            { value: '1.55',  label: 'Moderado — 3 a 5x/sem (1,55×)' },
            { value: '1.725', label: 'Intenso — 6 a 7x/sem (1,725×)' },
            { value: '1.9',   label: 'Muito intenso (1,9×)' },
          ]" />
        </div>

        <div class="field-group bmr-objetivo">
          <label for="calcObjetivo" class="form-label">Objetivo (macros)</label>
          <AppSelect v-model="form.objetivo" trigger-id="calcObjetivo" @update:model-value="recalcularSeResultado" :options="[
            { value: 'manter', label: 'Manter peso'           },
            { value: 'perder', label: 'Perder gordura'        },
            { value: 'ganhar', label: 'Ganhar massa muscular' },
          ]" />
        </div>

        <div class="field-group bmr-actions">
          <button class="btn btn-primary w-100" @click="calcular" type="button">Calcular</button>
        </div>
      </div>

      <article class="bmr-result-card">
        <span class="dashboard-label">{{ fatorNum > 1 ? 'Gasto diário estimado (TDEE)' : 'TMB estimada' }}</span>
        <div class="bmr-result-value"><span>{{ fmt(animatedResultado) }}</span><small>kcal/dia</small></div>
        <p v-if="perfil.resultado > 0">
          <template v-if="fatorNum > 1">TMB de repouso: {{ fmt(perfil.resultado) }} kcal × {{ fatorAtividade.replace('.', ',') }}.</template>
          <template v-else>Estimativa de repouso: {{ fmt(animatedResultado) }} kcal por dia.</template>
        </p>
        <p v-else>Informe os dados para calcular.</p>
        <button class="btn btn-outline-secondary btn-compact" :disabled="caloriasAtivas <= 0" @click="usarTmbMeta" type="button">
          Usar como meta calórica
        </button>
      </article>
    </div>

    <div class="bmr-macros" v-if="perfil.resultado > 0">
      <div class="bmr-macros-header">
        <div>
          <span class="panel-kicker">Estimativa</span>
          <h3>Distribuição de macronutrientes</h3>
        </div>
        <p class="bmr-macros-note">
          Proteínas e gorduras calculadas por g/kg de peso corporal (ISSN); carboidratos completam as calorias {{ fatorNum > 1 ? 'do TDEE' : 'da TMB' }}. Conversão: 4 kcal/g (P e C) e 9 kcal/g (G).
        </p>
      </div>
      <div class="bmr-macros-grid">
        <article class="bmr-macro-card bmr-macro-card-proteinas">
          <span class="bmr-macro-label">Proteínas</span>
          <div class="bmr-macro-value"><span>{{ animatedMacros.proteinas }}</span><small>g/dia</small></div>
          <p class="bmr-macro-pct">{{ fmtGkg(gkg[perfil.objetivo]?.proteinas ?? 1.6) }} g por kg de peso</p>
        </article>
        <article class="bmr-macro-card bmr-macro-card-gorduras">
          <span class="bmr-macro-label">Gorduras</span>
          <div class="bmr-macro-value"><span>{{ animatedMacros.gorduras }}</span><small>g/dia</small></div>
          <p class="bmr-macro-pct">{{ fmtGkg(gkg[perfil.objetivo]?.gorduras ?? 0.8) }} g por kg de peso</p>
        </article>
        <article class="bmr-macro-card bmr-macro-card-carbs">
          <span class="bmr-macro-label">Carboidratos</span>
          <div class="bmr-macro-value"><span>{{ animatedMacros.carboidratos }}</span><small>g/dia</small></div>
          <p class="bmr-macro-pct">Calorias restantes</p>
        </article>
      </div>
      <div class="form-actions-bounded">
        <button class="btn btn-accent w-100" @click="usarMacrosMeta" type="button">Usar calorias e macros como metas</button>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, reactive, computed, watch, onUnmounted } from 'vue'
import { useTrackerStore, OBJETIVOS_MACROS } from '../stores/tracker.js'
import { useUIStore } from '../stores/ui.js'
import AppSelect from '../components/AppSelect.vue'

const trackerStore = useTrackerStore()
const uiStore      = useUIStore()

const gkg = OBJETIVOS_MACROS
const nomesEquacao = { mifflin: 'Mifflin-St Jeor', katch: 'Katch-McArdle' }
const ATIVIDADE_KEY = 'tracker:fatorAtividade'

const fatorAtividade = ref((() => {
  try { return localStorage.getItem(ATIVIDADE_KEY) || '1' } catch { return '1' }
})())

watch(fatorAtividade, (v) => {
  try { localStorage.setItem(ATIVIDADE_KEY, v) } catch {}
})

const fatorNum = computed(() => {
  const n = Number.parseFloat(fatorAtividade.value)
  return Number.isFinite(n) && n >= 1 ? n : 1
})

function fmtGkg(v) { return v.toLocaleString('pt-BR', { minimumFractionDigits: 1 }) }
function toField(v) { const n = Number(v); return Number.isFinite(n) && n > 0 ? String(n) : '' }
function parsePos(v) { const n = Number.parseFloat(String(v || '').replace(',', '.')); return Number.isFinite(n) ? n : 0 }

const perfil = computed(() => trackerStore.tmbPerfil)

const caloriasAtivas = computed(() => {
  if (perfil.value.resultado <= 0) return 0
  return Math.round(perfil.value.resultado * fatorNum.value)
})

const macrosAtivos = computed(() => {
  const p = perfil.value
  if (p.resultado <= 0) return { proteinas: 0, gorduras: 0, carboidratos: 0 }
  if (fatorNum.value === 1) return p.macros
  const cfg = OBJETIVOS_MACROS[p.objetivo] || OBJETIVOS_MACROS.manter
  const proteinas = Math.round(p.peso * cfg.proteinas)
  const gorduras  = Math.round(p.peso * cfg.gorduras)
  const restante  = caloriasAtivas.value - (proteinas * 4) - (gorduras * 9)
  return { proteinas, gorduras, carboidratos: Math.max(0, Math.round(restante / 4)) }
})

// ── Count-up animation (respeita prefers-reduced-motion) ─────────────────────
const animatedResultado = ref(0)
const animatedMacros    = reactive({ proteinas: 0, gorduras: 0, carboidratos: 0 })
let rafId = null

function animateAll(toResultado, toMacros) {
  if (rafId) cancelAnimationFrame(rafId)
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (reduced) {
    animatedResultado.value     = Math.round(toResultado || 0)
    animatedMacros.proteinas    = Math.round(toMacros?.proteinas    || 0)
    animatedMacros.gorduras     = Math.round(toMacros?.gorduras     || 0)
    animatedMacros.carboidratos = Math.round(toMacros?.carboidratos || 0)
    return
  }
  const fromR = animatedResultado.value
  const fromM = { ...animatedMacros }
  const start = performance.now()
  const dur   = 600

  function tick(now) {
    const t     = Math.min((now - start) / dur, 1)
    const eased = 1 - Math.pow(1 - t, 3)
    animatedResultado.value     = Math.round(fromR + (toResultado - fromR) * eased)
    animatedMacros.proteinas    = Math.round(fromM.proteinas    + ((toMacros.proteinas    || 0) - fromM.proteinas)    * eased)
    animatedMacros.gorduras     = Math.round(fromM.gorduras     + ((toMacros.gorduras     || 0) - fromM.gorduras)     * eased)
    animatedMacros.carboidratos = Math.round(fromM.carboidratos + ((toMacros.carboidratos || 0) - fromM.carboidratos) * eased)
    if (t < 1) rafId = requestAnimationFrame(tick)
  }
  rafId = requestAnimationFrame(tick)
}

watch([caloriasAtivas, macrosAtivos], ([res, mac]) => animateAll(res, mac), { immediate: true, deep: true })
onUnmounted(() => { if (rafId) cancelAnimationFrame(rafId) })

// ─────────────────────────────────────────────────────────────────────────────
const form = ref({ sexo: '', peso: '', altura: '', idade: '', objetivo: 'manter', equacao: 'mifflin', gorduraCorporal: '' })

const nomeEquacao = computed(() => nomesEquacao[form.value.equacao] || nomesEquacao.mifflin)

watch(perfil, (p) => {
  form.value = {
    sexo: p.sexo,
    peso: toField(p.peso),
    altura: toField(p.altura),
    idade: toField(p.idade),
    objetivo: p.objetivo,
    equacao: p.equacao || 'mifflin',
    gorduraCorporal: toField(p.gorduraCorporal),
  }
}, { immediate: true })

function fmt(v) { return String(Math.round(Number(v) || 0)) }

function formNumerico() {
  const f = form.value
  return {
    sexo: f.sexo,
    objetivo: f.objetivo,
    equacao: f.equacao,
    peso: parsePos(f.peso),
    altura: parsePos(f.altura),
    idade: parsePos(f.idade),
    gorduraCorporal: parsePos(f.gorduraCorporal),
  }
}

function calcular() {
  const p = formNumerico()
  if (p.equacao === 'katch') {
    if (p.peso <= 0 || p.gorduraCorporal <= 0 || p.gorduraCorporal >= 100) {
      uiStore.mostrarToast('Informe peso e percentual de gordura corporal para usar Katch-McArdle.', 'error')
      return
    }
  } else if (!p.sexo || p.peso <= 0 || p.altura <= 0 || p.idade <= 0) {
    uiStore.mostrarToast('Informe sexo, peso, altura e idade para calcular a TMB.', 'error')
    return
  }
  trackerStore.atualizarTmbPerfil(p)
}

function recalcularSeResultado() {
  if (perfil.value.resultado <= 0) return
  const p = formNumerico()
  if (p.equacao === 'katch' && (p.peso <= 0 || p.gorduraCorporal <= 0 || p.gorduraCorporal >= 100)) return
  if (p.equacao !== 'katch' && (!p.sexo || p.peso <= 0 || p.altura <= 0 || p.idade <= 0)) return
  calcular()
}

function usarTmbMeta() {
  if (caloriasAtivas.value <= 0) return
  trackerStore.atualizarMetasDiarias({ ...trackerStore.metasDiarias, calorias: caloriasAtivas.value })
  uiStore.mostrarToast(
    fatorNum.value > 1 ? 'TDEE definido como meta calórica.' : 'TMB definida como meta calórica.',
    'success'
  )
}

function usarMacrosMeta() {
  const m = macrosAtivos.value
  trackerStore.atualizarMetasDiarias({
    carboidratos: m.carboidratos,
    proteinas: m.proteinas,
    gorduras: m.gorduras,
    calorias: caloriasAtivas.value,
  })
  uiStore.mostrarToast('Calorias e macros definidos como metas.', 'success')
}
</script>

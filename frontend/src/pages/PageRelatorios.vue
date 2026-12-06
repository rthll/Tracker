<template>
  <div class="page-heading">
    <div>
      <span class="panel-kicker">Relatórios</span>
      <h2>Exportação</h2>
    </div>
    <div v-if="relatorio" class="report-export-actions">
      <button class="btn btn-primary btn-compact" @click="exportarPdf" type="button">PDF</button>
      <button class="btn btn-outline-secondary btn-compact" @click="exportarCsv" type="button">CSV</button>
      <button class="btn btn-accent btn-compact" @click="exportarExcel" type="button" :disabled="exportandoExcel">
        {{ exportandoExcel ? 'Gerando…' : 'Excel' }}
      </button>
    </div>
  </div>

  <section class="report-layout">
    <!-- Controls -->
    <article class="panel report-controls">
      <div class="panel-heading">
        <div>
          <span class="panel-kicker">Período</span>
          <h2>Configuração</h2>
        </div>
      </div>
      <div class="report-controls-grid">
        <div class="field-group">
          <span class="form-label" id="relatorioPeriodoLabel">Tipo de relatório</span>
          <div class="period-chips" role="group" aria-labelledby="relatorioPeriodoLabel">
            <button
              v-for="opt in opcoesPeriodo"
              :key="opt.value"
              type="button"
              class="period-chip"
              :class="{ 'is-active': periodo === opt.value }"
              :aria-pressed="periodo === opt.value"
              @click="selecionarPeriodo(opt.value)"
            >{{ opt.label }}</button>
          </div>
        </div>
        <div class="field-group" v-if="periodo !== 'custom'">
          <label for="relatorioDataBase" class="form-label">Data final</label>
          <input type="date" id="relatorioDataBase" v-model="dataBase" class="form-control" @change="gerarRelatorio">
        </div>
        <div class="report-custom-fields" v-if="periodo === 'custom'">
          <div class="field-group">
            <label for="relatorioDataPontual" class="form-label">Adicionar dia</label>
            <div class="report-date-add">
              <input type="date" id="relatorioDataPontual" v-model="datasPontuaisInput" class="form-control">
              <button class="btn btn-outline-secondary btn-compact" type="button" @click="adicionarDataPontual">Adicionar</button>
            </div>
          </div>
          <div class="selected-date-list">
            <span v-if="!datasPontuais.length" class="chip-empty">Nenhuma data selecionada.</span>
            <span
              v-for="d in datasPontuais"
              :key="d"
              class="date-chip"
            >{{ formatarDataBR(d) }} <button type="button" class="date-chip-remove" :aria-label="`Remover data ${formatarDataBR(d)}`" @click="removerDataPontual(d)">&times;</button></span>
          </div>
        </div>
        <button class="btn btn-accent w-100" type="button" @click="gerarRelatorio">Atualizar relatório</button>
      </div>
    </article>

    <!-- Report preview -->
    <article class="panel report-print-area" id="relatorioPreview" aria-live="polite">
      <div v-if="!relatorio" class="report-empty">
        <p>Configure o período e toque em "Atualizar relatório" para visualizar.</p>
      </div>

      <div v-else class="report-document">
        <!-- Header -->
        <div class="report-header">
          <div class="report-title-block">
            <h2>Relatório de Macronutrientes</h2>
            <p>{{ periodoHeaderTexto }} — {{ relatorio.totalDias }} {{ relatorio.totalDias === 1 ? 'dia' : 'dias' }}</p>
          </div>
          <p class="report-generated">Gerado em {{ new Date(relatorio.geradoEm).toLocaleString('pt-BR') }}</p>
        </div>

        <!-- Evolução diária de calorias (gráfico de barras simples) -->
        <div v-if="relatorio.dias.length > 1 && maxCaloriasGrafico > 0" class="report-section">
          <h3 class="report-section-heading">Calorias por dia</h3>
          <div class="report-bars-chart" role="img" :aria-label="`Evolução diária de calorias em ${relatorio.totalDias} dias`">
            <div class="report-bars-plot">
              <div
                v-if="relatorio.metas.calorias > 0"
                class="report-bars-goal-line"
                :style="{ bottom: `${Math.min((relatorio.metas.calorias / maxCaloriasGrafico) * 100, 100)}%` }"
              >
                <span>Meta {{ fmt(relatorio.metas.calorias) }}</span>
              </div>
              <div class="report-bars-track">
                <div
                  v-for="dia in relatorio.dias"
                  :key="dia.data"
                  class="report-bar-fill-wrap"
                  :title="`${formatarDataBR(dia.data)}: ${fmt(dia.totais.calorias)} kcal`"
                >
                  <div
                    class="report-bar-fill"
                    :class="classeBarraDia(dia.totais.calorias)"
                    :style="{ height: `${dia.totais.calorias > 0 ? Math.max((dia.totais.calorias / maxCaloriasGrafico) * 100, 4) : 0}%` }"
                  ></div>
                </div>
              </div>
            </div>
            <div class="report-bars-labels" aria-hidden="true">
              <div v-for="dia in relatorio.dias" :key="dia.data" class="report-bar-label-cell">
                <span class="report-bar-label" v-if="mostrarLabelBarra(dia.data)">{{ dia.data.slice(8, 10) }}/{{ dia.data.slice(5, 7) }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Consistency metrics -->
        <div class="report-section">
          <h3 class="report-section-heading">Consistência</h3>
          <div class="report-metric-grid">
            <div class="report-metric-card">
              <span class="report-metric-label">Dias com registro</span>
              <strong class="report-metric-value">{{ relatorio.metricasConsistencia.diasComRegistro }} / {{ relatorio.totalDias }}</strong>
              <span class="report-metric-pct">{{ fmt(relatorio.metricasConsistencia.percentualDiasComRegistro) }}%</span>
            </div>
            <div class="report-metric-card">
              <span class="report-metric-label">Refeições registradas</span>
              <strong class="report-metric-value">{{ relatorio.metricasConsistencia.refeicoesRegistradas }}</strong>
              <span class="report-metric-pct">Média: {{ fmtD(relatorio.metricasConsistencia.mediaRefeicoesPorDia) }}/dia</span>
            </div>
            <div class="report-metric-card">
              <span class="report-metric-label">Dias com 3+ refeições</span>
              <strong class="report-metric-value">{{ relatorio.metricasConsistencia.diasComTresOuMaisRefeicoes }}</strong>
              <span class="report-metric-pct">{{ fmt(relatorio.metricasConsistencia.percentualDiasComTresOuMaisRefeicoes) }}%</span>
            </div>
            <div class="report-metric-card">
              <span class="report-metric-label">Dias na meta calórica</span>
              <strong class="report-metric-value">{{ relatorio.metricasConsistencia.diasDentroMetaCalorica }}</strong>
              <span class="report-metric-pct">{{ fmt(relatorio.metricasConsistencia.percentualDiasDentroMetaCalorica) }}%</span>
            </div>
            <div class="report-metric-card">
              <span class="report-metric-label">Aderência média aos macros</span>
              <strong class="report-metric-value">{{ fmt(relatorio.metricasConsistencia.aderenciaMediaMacros) }}%</strong>
            </div>
            <div class="report-metric-card">
              <span class="report-metric-label">Total de itens registrados</span>
              <strong class="report-metric-value">{{ relatorio.totalItens }}</strong>
            </div>
          </div>

          <!-- Extremes -->
          <div class="report-extremes" v-if="relatorio.diaMaiorCalorias || relatorio.diaMenorCalorias">
            <div v-if="relatorio.diaMaiorCalorias">
              <span>Maior consumo: </span>
              <strong>{{ formatarDataBR(relatorio.diaMaiorCalorias.data) }}</strong>
              — {{ fmt(relatorio.diaMaiorCalorias.totais.calorias) }} kcal
            </div>
            <div v-if="relatorio.diaMenorCalorias && relatorio.diaMenorCalorias.data !== relatorio.diaMaiorCalorias?.data">
              <span>Menor consumo: </span>
              <strong>{{ formatarDataBR(relatorio.diaMenorCalorias.data) }}</strong>
              — {{ fmt(relatorio.diaMenorCalorias.totais.calorias) }} kcal
            </div>
          </div>
        </div>

        <!-- Macros section -->
        <div class="report-section">
          <h3 class="report-section-heading">Macronutrientes</h3>

          <div class="report-macro-stack" v-if="relatorio.distribuicaoMacros" aria-hidden="true">
            <span class="report-macro-segment macro-carbs" :style="{ width: relatorio.distribuicaoMacros.carboidratos + '%' }" :title="`Carboidratos: ${fmt(relatorio.distribuicaoMacros.carboidratos)}%`"></span>
            <span class="report-macro-segment macro-protein" :style="{ width: relatorio.distribuicaoMacros.proteinas + '%' }" :title="`Proteínas: ${fmt(relatorio.distribuicaoMacros.proteinas)}%`"></span>
            <span class="report-macro-segment macro-fat" :style="{ width: relatorio.distribuicaoMacros.gorduras + '%' }" :title="`Gorduras: ${fmt(relatorio.distribuicaoMacros.gorduras)}%`"></span>
          </div>

          <div class="report-table-wrapper report-table-container" tabindex="0" role="region" aria-label="Tabela de macronutrientes">
            <table class="report-table table report-table--stackable">
              <caption class="visually-hidden">Resumo de macronutrientes no período</caption>
              <thead>
                <tr>
                  <th scope="col">Macro</th>
                  <th scope="col">Total</th>
                  <th scope="col">Média/dia</th>
                  <th scope="col">Meta/dia</th>
                  <th scope="col">Diferença/dia</th>
                  <th scope="col">Aderência</th>
                  <th scope="col">Dias na meta</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="m in relatorio.metricasMacros" :key="m.chave">
                  <th scope="row">{{ m.nome }}</th>
                  <td data-label="Total">{{ fmt(m.consumidoTotal) }} {{ m.unidade }}</td>
                  <td data-label="Média/dia">{{ fmtD(m.mediaConsumida) }} {{ m.unidade }}</td>
                  <td data-label="Meta/dia">{{ m.metaDiaria > 0 ? fmt(m.metaDiaria) + ' ' + m.unidade : '—' }}</td>
                  <td data-label="Diferença/dia">{{ m.metaDiaria > 0 ? (m.diferencaMedia >= 0 ? '+' : '') + fmtD(m.diferencaMedia) + ' ' + m.unidade : '—' }}</td>
                  <td data-label="Aderência">{{ m.metaDiaria > 0 ? fmt(m.percentualMeta) + '%' : '—' }}</td>
                  <td data-label="Dias na meta">{{ m.metaDiaria > 0 ? m.diasDentroMeta + ' de ' + relatorio.totalDias : '—' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Meals section -->
        <div class="report-section">
          <h3 class="report-section-heading">Refeições</h3>
          <div class="report-table-wrapper report-table-container" tabindex="0" role="region" aria-label="Tabela de resumo por refeição">
            <table class="report-table table report-table--stackable">
              <caption class="visually-hidden">Totais por tipo de refeição</caption>
              <thead>
                <tr>
                  <th scope="col">Refeição</th>
                  <th scope="col">Dias com registro</th>
                  <th scope="col">Itens</th>
                  <th scope="col">Calorias</th>
                  <th scope="col">Carbs</th>
                  <th scope="col">Proteínas</th>
                  <th scope="col">Gorduras</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in relatorio.refeicoesResumo" :key="r.id">
                  <th scope="row">{{ r.nome }}</th>
                  <td data-label="Dias">{{ r.diasComRegistro }}</td>
                  <td data-label="Itens">{{ r.totalItens }}</td>
                  <td data-label="Calorias">{{ fmt(r.totais.calorias) }} kcal</td>
                  <td data-label="Carbs">{{ fmt(r.totais.carboidratos) }}g</td>
                  <td data-label="Proteínas">{{ fmt(r.totais.proteinas) }}g</td>
                  <td data-label="Gorduras">{{ fmt(r.totais.gorduras) }}g</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Daily detail -->
        <div class="report-section report-days-section">
          <h3 class="report-section-heading">Detalhe por dia</h3>
          <div class="report-day-list">
            <div v-for="dia in relatorio.dias" :key="dia.data" class="report-day-card">
              <div class="report-day-header">
                <strong>{{ formatarDataBR(dia.data) }}</strong>
                <span>{{ fmt(dia.totais.calorias) }} kcal · C {{ fmt(dia.totais.carboidratos) }}g · P {{ fmt(dia.totais.proteinas) }}g · G {{ fmt(dia.totais.gorduras) }}g</span>
              </div>
              <div v-if="dia.totalItens === 0" class="report-empty-day">Sem registros neste dia.</div>
              <div v-else class="report-meal-detail">
                <div v-for="ref in dia.refeicoes.filter(r => r.totalItens > 0)" :key="ref.id">
                  <strong class="report-meal-subtitle">{{ ref.nome }}</strong>
                  <div class="report-table-wrapper report-table-container" tabindex="0" role="region" :aria-label="`Itens de ${ref.nome} em ${formatarDataBR(dia.data)}`">
                    <table class="report-table report-table--compact table report-table--stackable">
                      <caption class="visually-hidden">Alimentos consumidos em {{ ref.nome }}</caption>
                      <thead>
                        <tr>
                          <th scope="col">Alimento</th>
                          <th scope="col">Qtd (g)</th>
                          <th scope="col">Carbs</th>
                          <th scope="col">Prot</th>
                          <th scope="col">Gord</th>
                          <th scope="col">kcal</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr v-for="(item, i) in ref.itens" :key="item.id || i">
                          <th scope="row">{{ item.nome }}</th>
                          <td data-label="Qtd">{{ fmt(item.quantidade) }}g</td>
                          <td data-label="Carbs">{{ fmt(item.carboidratos) }}g</td>
                          <td data-label="Prot">{{ fmt(item.proteinas) }}g</td>
                          <td data-label="Gord">{{ fmt(item.gorduras) }}g</td>
                          <td data-label="kcal">{{ fmt(item.calorias) }}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </article>
  </section>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useTrackerStore } from '../stores/tracker.js'
import { useUIStore } from '../stores/ui.js'
import { exportarRelatorioCsv, exportarRelatorioXlsx } from '../composables/useRelatorioExport.js'
import { dataLocalISO, somarDias, formatarDataBR } from '../composables/datas.js'

const trackerStore    = useTrackerStore()
const uiStore         = useUIStore()
const exportandoExcel = ref(false)

const opcoesPeriodo = [
  { value: '1',      label: 'Hoje' },
  { value: '7',      label: '7 dias' },
  { value: '30',     label: '30 dias' },
  { value: 'custom', label: 'Específicos' },
]

const periodo            = ref('7')
const dataBase           = ref(dataLocalISO())
const datasPontuais      = ref([])
const datasPontuaisInput = ref(dataLocalISO())
const relatorio          = ref(null)

function fmt(v)  { return String(Math.round(Number(v) || 0)) }
function fmtD(v) { return (Number(v) || 0).toFixed(1) }

const datasRelatorio = computed(() => {
  if (periodo.value === 'custom') return [...datasPontuais.value]
  const dias = Number(periodo.value) || 1
  const datas = []
  const base = dataBase.value || dataLocalISO()
  for (let i = dias - 1; i >= 0; i--) {
    datas.push(somarDias(base, -i))
  }
  return datas
})

const periodoHeaderTexto = computed(() => {
  const datas = relatorio.value?.datas || []
  if (!datas.length) return ''
  const ini = formatarDataBR(datas[0])
  const fim = formatarDataBR(datas[datas.length - 1])
  return ini === fim ? ini : `${ini} até ${fim}`
})

const maxCaloriasGrafico = computed(() => {
  if (!relatorio.value) return 0
  const maxDia = Math.max(0, ...relatorio.value.dias.map(d => d.totais.calorias || 0))
  return Math.max(maxDia, relatorio.value.metas.calorias || 0)
})

function classeBarraDia(kcal) {
  const meta = relatorio.value?.metas?.calorias || 0
  if (!meta || kcal <= 0) return ''
  if (kcal > meta * 1.1) return 'is-over'
  if (kcal >= meta * 0.9) return 'is-ok'
  return ''
}

function mostrarLabelBarra(data) {
  const total = relatorio.value?.dias?.length || 0
  if (total <= 10) return true
  const idx = relatorio.value.dias.findIndex(d => d.data === data)
  return idx === 0 || idx === total - 1 || idx % 5 === 0
}

function selecionarPeriodo(valor) {
  periodo.value = valor
  if (valor !== 'custom') {
    gerarRelatorio()
  }
}

function adicionarDataPontual() {
  const d = datasPontuaisInput.value
  if (d && !datasPontuais.value.includes(d)) {
    datasPontuais.value = [...datasPontuais.value, d].sort()
  }
}

function removerDataPontual(d) {
  datasPontuais.value = datasPontuais.value.filter(x => x !== d)
}

function gerarRelatorio() {
  if (!datasRelatorio.value.length) {
    uiStore.mostrarToast('Adicione pelo menos uma data para gerar o relatório.', 'error')
    return
  }
  relatorio.value = trackerStore.gerarRelatorio(datasRelatorio.value)
}

onMounted(() => {
  gerarRelatorio()
})

function exportarPdf() {
  window.print()
}

function exportarCsv() {
  if (!relatorio.value) return
  try {
    exportarRelatorioCsv(relatorio.value)
    uiStore.mostrarToast('CSV exportado.', 'success')
  } catch (e) {
    console.warn('Falha ao exportar CSV', e)
    uiStore.mostrarToast('Não foi possível exportar o CSV.', 'error')
  }
}

async function exportarExcel() {
  if (!relatorio.value || exportandoExcel.value) return
  exportandoExcel.value = true
  try {
    await exportarRelatorioXlsx(relatorio.value)
    uiStore.mostrarToast('Excel exportado.', 'success')
  } catch (e) {
    console.warn('Falha ao exportar Excel', e)
    uiStore.mostrarToast('Não foi possível exportar o Excel.', 'error')
  } finally {
    exportandoExcel.value = false
  }
}
</script>

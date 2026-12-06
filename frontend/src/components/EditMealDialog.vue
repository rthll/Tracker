<template>
  <dialog
    ref="dialogRef"
    class="app-dialog quick-add-sheet"
    closedby="any"
    aria-labelledby="editMealDialogTitle"
    @close="onNativeClose"
    @pointerdown="onPointerDown"
    @pointerup="onPointerUp"
  >
    <div class="sheet-handle-bar" aria-hidden="true"><span></span></div>
    <div class="sheet-header">
      <div>
        <span class="panel-kicker">Edição</span>
        <h2 id="editMealDialogTitle">Editar registro</h2>
      </div>
      <button type="button" class="conta-modal-close" aria-label="Fechar edição" @click="fechar">&times;</button>
    </div>

    <div class="sheet-body" v-if="aberto">
      <div class="form-grid">
        <div class="field-group span-12">
          <label for="editarBuscaAlimento" class="form-label">Alimento</label>
          <FoodSearchDropdown
            :food-search="editSearch"
            input-id="editarBuscaAlimento"
            @selecionar="editSearch.selecionar"
          />
          <div class="food-category-shortcuts">
            <button
              v-for="cat in editSearch.categorias"
              :key="cat.id"
              type="button"
              class="food-category-chip"
              @click="editSearch.buscarPorCategoria(cat.id)"
            >{{ cat.label }}</button>
          </div>
          <p class="field-hint">
            {{ alimentoAtivo
              ? `${alimentoAtivo.nome} — C ${fmt(alimentoAtivo.carboidratos)}g · P ${fmt(alimentoAtivo.proteinas)}g · G ${fmt(alimentoAtivo.gorduras)}g · ${fmt(alimentoAtivo.calorias)} kcal/100g${alimentoAtivo._removido ? ' (alimento removido da biblioteca)' : ''}`
              : 'Selecione um alimento cadastrado para salvar a edição.' }}
          </p>
        </div>

        <div class="field-group span-12 span-md-6">
          <label for="editarTipoRefeicao" class="form-label">Refeição</label>
          <AppSelect
            v-model="destRef"
            trigger-id="editarTipoRefeicao"
            :options="tiposRefeicao.map(t => ({ value: t.id, label: t.nome }))"
          />
        </div>

        <div class="field-group span-12 span-md-6">
          <label for="editarQuantidade" class="form-label">Quantidade (g)</label>
          <input
            type="number"
            id="editarQuantidade"
            ref="qtdRef"
            v-model="qtdTexto"
            class="form-control"
            placeholder="Ex.: 150"
            min="0.01"
            step="0.01"
            inputmode="decimal"
            enterkeyhint="done"
            @keydown.enter.prevent="salvar"
          >
        </div>

        <div v-if="preview" class="field-group span-12">
          <div class="quick-add-preview" aria-live="polite">
            <span class="quick-add-preview-title">Novo total ({{ fmt(qtdNum) }}g)</span>
            <div class="quick-add-preview-values">
              <span class="rmacro rmacro-c">C {{ fmt(preview.carboidratos) }}g</span>
              <span class="rmacro rmacro-p">P {{ fmt(preview.proteinas) }}g</span>
              <span class="rmacro rmacro-g">G {{ fmt(preview.gorduras) }}g</span>
              <span class="rmacro rmacro-cal">{{ fmt(preview.calorias) }} kcal</span>
            </div>
          </div>
        </div>

        <div class="field-group span-12 edit-actions-row">
          <button class="btn btn-primary" type="button" @click="salvar">Salvar alteração</button>
          <button class="btn btn-outline-secondary" type="button" @click="fechar">Cancelar</button>
        </div>
      </div>
    </div>
  </dialog>
</template>

<script setup>
import { ref, computed, watch, nextTick, provide, onUnmounted } from 'vue'
import { useTrackerStore } from '../stores/tracker.js'
import { useFoodStore } from '../stores/food.js'
import { useUIStore } from '../stores/ui.js'
import { useFoodSearch } from '../composables/useFoodSearch.js'
import AppSelect from './AppSelect.vue'
import FoodSearchDropdown from './FoodSearchDropdown.vue'

const props = defineProps({
  registro: { type: Object, default: null }, // { data, refeicaoId, index, item }
})

const emit = defineEmits(['fechar'])

const trackerStore = useTrackerStore()
const foodStore    = useFoodStore()
const uiStore      = useUIStore()
const editSearch   = useFoodSearch()

const dialogRef        = ref(null)
const qtdRef           = ref(null)
const destRef          = ref('')
const qtdTexto         = ref('')
const alimentoFallback = ref(null)

// Mantém dropdowns internos dentro da Top Layer do <dialog> sem afetar a página pai
provide('overlayTeleportTarget', dialogRef)

const aberto        = computed(() => Boolean(props.registro))
const tiposRefeicao = computed(() => trackerStore.tiposRefeicao)

const qtdNum = computed(() => {
  const n = Number.parseFloat(String(qtdTexto.value).replace(',', '.'))
  return Number.isFinite(n) && n > 0 ? n : 0
})

const alimentoAtivo = computed(() => {
  if (editSearch.alimentoSelecionado.value) return editSearch.alimentoSelecionado.value
  const fb = alimentoFallback.value
  if (fb && foodStore.normText(editSearch.termo.value) === foodStore.normText(fb.nome)) {
    return fb
  }
  return null
})

const preview = computed(() => {
  if (!alimentoAtivo.value || qtdNum.value <= 0) return null
  const f = qtdNum.value / 100
  return {
    carboidratos: alimentoAtivo.value.carboidratos * f,
    proteinas:    alimentoAtivo.value.proteinas    * f,
    gorduras:     alimentoAtivo.value.gorduras     * f,
    calorias:     alimentoAtivo.value.calorias     * f,
  }
})

let pressedOutside = false
function isOutside(e, dialog) {
  const r = dialog.getBoundingClientRect()
  return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
}
function onPointerDown(e) {
  const d = dialogRef.value
  if (!d || 'closedBy' in HTMLDialogElement.prototype) return
  pressedOutside = isOutside(e, d)
}
function onPointerUp(e) {
  const d = dialogRef.value
  if (!d || 'closedBy' in HTMLDialogElement.prototype) return
  if (pressedOutside && isOutside(e, d)) fechar()
  pressedOutside = false
}

watch(() => props.registro, async (reg) => {
  const dialog = dialogRef.value
  if (!dialog) return
  if (!reg) {
    editSearch.limpar()
    alimentoFallback.value = null
    if (dialog.open) dialog.close()
    return
  }

  const { refeicaoId, item } = reg
  destRef.value = refeicaoId
  qtdTexto.value = item.quantidade > 0 ? String(item.quantidade) : ''
  alimentoFallback.value = null

  const encontrado = item.alimentoId ? foodStore.getAlimentoPorId(item.alimentoId) : null
  if (encontrado) {
    editSearch.selecionar(encontrado)
  } else {
    const fator = item.quantidade > 0 ? 100 / item.quantidade : 0
    alimentoFallback.value = {
      id: item.alimentoId || null,
      nome: item.nome,
      carboidratos: (Number(item.carboidratos) || 0) * fator,
      proteinas:    (Number(item.proteinas)    || 0) * fator,
      gorduras:     (Number(item.gorduras)     || 0) * fator,
      calorias:     (Number(item.calorias)     || 0) * fator,
      _removido:    true,
    }
    editSearch.limpar()
    editSearch.termo.value = item.nome
  }

  if (!dialog.open) dialog.showModal()
  await nextTick()
  qtdRef.value?.focus()
  qtdRef.value?.select()
})

function fmt(v) { return String(Math.round(Number(v) || 0)) }

function salvar() {
  const reg = props.registro
  if (!reg) return
  const alimento = alimentoAtivo.value
  if (!alimento) {
    uiStore.mostrarToast('Selecione um alimento antes de salvar.', 'error')
    return
  }
  if (qtdNum.value <= 0) {
    uiStore.mostrarToast('Informe uma quantidade válida.', 'error')
    return
  }

  const listaOrig = trackerStore.getRefeicoesDoDia(reg.data)[reg.refeicaoId] || []
  const idxAtual = reg.item.id
    ? listaOrig.findIndex(i => i.id === reg.item.id)
    : reg.index
  if (idxAtual < 0 || idxAtual >= listaOrig.length) {
    uiStore.mostrarToast('O registro em edição não foi encontrado.', 'error')
    fechar()
    return
  }

  const f = qtdNum.value / 100
  const atualizado = trackerStore.atualizarItemRefeicao(
    reg.data,
    reg.refeicaoId,
    idxAtual,
    destRef.value,
    {
      id:           listaOrig[idxAtual]?.id,
      alimentoId:   alimento.id,
      nome:         alimento.nome,
      quantidade:   qtdNum.value,
      carboidratos: alimento.carboidratos * f,
      proteinas:    alimento.proteinas    * f,
      gorduras:     alimento.gorduras     * f,
      calorias:     alimento.calorias     * f,
    }
  )
  if (!atualizado) {
    uiStore.mostrarToast('Não foi possível atualizar o registro.', 'error')
    return
  }
  if (!alimento._removido && alimento.id) {
    trackerStore.registrarHistoricoAlimento(alimento.id, true)
  }
  uiStore.mostrarToast('Registro atualizado.', 'success')
  fechar()
}

function onNativeClose() {
  if (dialogRef.value) dialogRef.value.returnValue = ''
  if (props.registro) emit('fechar')
}

function fechar() {
  emit('fechar')
}

onUnmounted(() => {
  if (dialogRef.value?.open) dialogRef.value.close()
})
</script>

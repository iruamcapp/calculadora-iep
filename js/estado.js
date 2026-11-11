// Estado do app: aviários, lotes em andamento, histórico, limites e preferências.
// Todas as funções devolvem um novo objeto, sem alterar o recebido.
import { loteVazio, calcularLote } from './calculo.js';
import { LIMITES_PADRAO, classificar, validarLimites } from './classificacao.js';

export const CHAVE = 'iep-app-v1';

/** Identificador único; tem alternativa para celulares antigos sem crypto.randomUUID. */
export const novoId = () => globalThis.crypto?.randomUUID?.()
  ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

function novoAviario(nome) {
  return { id: novoId(), nome };
}

export function estadoInicial() {
  const aviario = novoAviario('Aviário 1');
  return {
    versao: 1,
    aviarios: [aviario],
    lotes: { [aviario.id]: loteVazio() },
    historico: [],
    limites: { ...LIMITES_PADRAO },
    prefs: { aviarioLote: aviario.id, aviarioHistorico: 'todos' },
  };
}

const ehObjeto = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);
const ehTexto = (v) => typeof v === 'string';
const NIVEIS = ['excelente', 'bom', 'medio', 'ruim'];
const CAMPOS_RESULTADO = ['alojadas', 'entregues', 'pesoMedio', 'pesoTotal', 'consumo', 'viabilidade', 'mortalidade', 'ca', 'gmd', 'iep'];

function ehLoteValido(l) {
  return ehObjeto(l)
    && ['numero', 'dataAlojamento', 'alojadas', 'mortasDescartadas', 'pesoDigitos', 'idade'].every((k) => ehTexto(l[k]))
    && ehObjeto(l.racao)
    && (l.racao.modo === 'entregas' || l.racao.modo === 'total')
    && ehTexto(l.racao.sobra) && ehTexto(l.racao.total)
    && Array.isArray(l.racao.entregas)
    && l.racao.entregas.every((e) => ehObjeto(e) && ehTexto(e.id) && ehTexto(e.kg) && ehTexto(e.data));
}

function ehItemHistoricoValido(h) {
  return ehObjeto(h)
    && ehTexto(h.id) && ehTexto(h.aviarioId) && ehTexto(h.finalizadoEm)
    && ehLoteValido(h.lote)
    && ehObjeto(h.resultado) && CAMPOS_RESULTADO.every((k) => Number.isFinite(h.resultado[k]))
    && ehObjeto(h.classificacao) && NIVEIS.includes(h.classificacao.nivel) && ehTexto(h.classificacao.nome);
}

export function ehEstadoValido(obj) {
  return ehObjeto(obj)
    && obj.versao === 1
    && Array.isArray(obj.aviarios) && obj.aviarios.length > 0
    && obj.aviarios.every((a) => ehObjeto(a) && ehTexto(a.id) && ehTexto(a.nome))
    && ehObjeto(obj.lotes) && Object.values(obj.lotes).every(ehLoteValido)
    && Array.isArray(obj.historico) && obj.historico.every(ehItemHistoricoValido)
    && validarLimites(obj.limites) === ''
    && ehObjeto(obj.prefs) && ehTexto(obj.prefs.aviarioLote) && ehTexto(obj.prefs.aviarioHistorico);
}

export function carregar(storage) {
  try {
    const estado = JSON.parse(storage.getItem(CHAVE));
    if (ehEstadoValido(estado)) return estado;
  } catch { /* armazenamento bloqueado ou corrompido */ }
  return estadoInicial();
}

export function salvar(storage, estado) {
  try { storage.setItem(CHAVE, JSON.stringify(estado)); } catch { /* sem espaço ou bloqueado */ }
}

export function adicionarAviario(estado, nome) {
  const aviario = novoAviario(nome);
  return { ...estado, aviarios: [...estado.aviarios, aviario], lotes: { ...estado.lotes, [aviario.id]: loteVazio() } };
}

export function renomearAviario(estado, id, nome) {
  return { ...estado, aviarios: estado.aviarios.map((a) => (a.id === id ? { ...a, nome } : a)) };
}

export function excluirAviario(estado, id) {
  const restantes = estado.aviarios.filter((a) => a.id !== id);
  if (restantes.length === 0) return estadoInicialCom(estado);
  const { [id]: _removido, ...lotes } = estado.lotes;
  const { aviarioLote, aviarioHistorico } = estado.prefs;
  return {
    ...estado,
    aviarios: restantes,
    lotes,
    historico: estado.historico.filter((h) => h.aviarioId !== id),
    prefs: {
      aviarioLote: aviarioLote === id ? restantes[0].id : aviarioLote,
      aviarioHistorico: aviarioHistorico === id ? 'todos' : aviarioHistorico,
    },
  };
}

// Ao excluir o último aviário: recomeça com "Aviário 1", mantendo os limites escolhidos.
function estadoInicialCom(estado) {
  return { ...estadoInicial(), limites: estado.limites };
}

export function atualizarLote(estado, aviarioId, lote) {
  return { ...estado, lotes: { ...estado.lotes, [aviarioId]: lote } };
}

export function finalizarLote(estado, aviarioId, agoraISO) {
  const lote = estado.lotes[aviarioId];
  const resultado = lote && calcularLote(lote);
  if (!resultado) throw new Error('O lote tem campos faltando ou inválidos.');
  const item = {
    id: novoId(),
    aviarioId,
    finalizadoEm: agoraISO,
    lote,
    resultado,
    classificacao: classificar(resultado.iep, estado.limites),
  };
  return { ...estado, historico: [...estado.historico, item], lotes: { ...estado.lotes, [aviarioId]: loteVazio() } };
}

export function excluirDoHistorico(estado, id) {
  return { ...estado, historico: estado.historico.filter((h) => h.id !== id) };
}

export function listarHistorico(estado, filtro) {
  return estado.historico
    .filter((h) => filtro === 'todos' || h.aviarioId === filtro)
    .sort((a, b) => b.finalizadoEm.localeCompare(a.finalizadoEm));
}

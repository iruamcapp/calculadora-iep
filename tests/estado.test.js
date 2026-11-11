import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  estadoInicial, ehEstadoValido, carregar, salvar, adicionarAviario, renomearAviario, excluirAviario,
  atualizarLote, finalizarLote, excluirDoHistorico, listarHistorico,
} from '../js/estado.js';
import { loteVazio } from '../js/calculo.js';
import { LIMITES_PADRAO } from '../js/classificacao.js';
import { ref } from './dados.js';

function storageFalso(inicial = {}) {
  const dados = { ...inicial };
  return { getItem: (k) => (k in dados ? dados[k] : null), setItem: (k, v) => { dados[k] = String(v); }, dados };
}

function congelar(o) {
  if (o && typeof o === 'object') { Object.values(o).forEach(congelar); Object.freeze(o); }
  return o;
}

const semIds = (e) => ({ ...e, aviarios: e.aviarios.map((a) => a.nome), lotes: Object.values(e.lotes), prefs: null });

test('estado inicial tem Aviário 1 e limites padrão', () => {
  const e = estadoInicial();
  assert.deepEqual(e.aviarios.map((a) => a.nome), ['Aviário 1']);
  assert.deepEqual(e.limites, { ...LIMITES_PADRAO });
  assert.deepEqual(e.lotes[e.aviarios[0].id], loteVazio());
  assert.equal(e.prefs.aviarioHistorico, 'todos');
  assert.ok(ehEstadoValido(e));
});

test('carregar volta ao estado inicial se o armazenamento estiver vazio, bloqueado ou corrompido', () => {
  const esperado = semIds(estadoInicial());
  assert.deepEqual(semIds(carregar(storageFalso())), esperado);
  assert.deepEqual(semIds(carregar({ getItem() { throw new Error('bloqueado'); } })), esperado);
  assert.deepEqual(semIds(carregar(storageFalso({ 'iep-app-v1': '{nao é json' }))), esperado);
  assert.deepEqual(semIds(carregar(storageFalso({ 'iep-app-v1': '{"versao":1}' }))), esperado);
});

test('salvar e carregar devolvem o mesmo estado; salvar engole erro', () => {
  const s = storageFalso();
  const e = adicionarAviario(estadoInicial(), 'Aviário 2');
  salvar(s, e);
  assert.deepEqual(carregar(s), e);
  assert.doesNotThrow(() => salvar({ setItem() { throw new Error('cheio'); } }, e));
});

test('finalizar lote grava no histórico e limpa o lote do aviário', () => {
  const e0 = estadoInicial();
  const id = e0.aviarios[0].id;
  const e = finalizarLote(atualizarLote(e0, id, ref), id, '2026-11-11T10:00:00.000Z');
  assert.equal(e.historico.length, 1);
  const item = e.historico[0];
  assert.equal(item.aviarioId, id);
  assert.equal(item.classificacao.nivel, 'bom');
  assert.equal(item.finalizadoEm, '2026-11-11T10:00:00.000Z');
  assert.deepEqual(item.lote, ref);
  assert.ok(Math.abs(item.resultado.iep - 392.28) < 0.01);
  assert.deepEqual(e.lotes[id], loteVazio());

  const mudado = { ...e, limites: { excelente: 380, bom: 350, medio: 300 } };
  assert.equal(listarHistorico(mudado, 'todos')[0].classificacao.nivel, 'bom');
});

test('finalizar lote inválido lança erro', () => {
  const e = estadoInicial();
  assert.throws(() => finalizarLote(e, e.aviarios[0].id, '2026-11-11T10:00:00.000Z'));
});

test('histórico filtra por aviário e ordena do mais novo para o mais antigo', () => {
  let e = adicionarAviario(estadoInicial(), 'Aviário 2');
  const [a1, a2] = e.aviarios.map((a) => a.id);
  e = finalizarLote(atualizarLote(e, a1, ref), a1, '2026-01-01T00:00:00.000Z');
  e = finalizarLote(atualizarLote(e, a2, ref), a2, '2026-02-01T00:00:00.000Z');
  e = finalizarLote(atualizarLote(e, a1, ref), a1, '2026-03-01T00:00:00.000Z');
  assert.deepEqual(listarHistorico(e, a1).map((h) => h.finalizadoEm.slice(0, 7)), ['2026-03', '2026-01']);
  assert.deepEqual(listarHistorico(e, 'todos').map((h) => h.aviarioId), [a1, a2, a1]);

  const id = listarHistorico(e, a2)[0].id;
  assert.equal(listarHistorico(excluirDoHistorico(e, id), a2).length, 0);
});

test('renomear e excluir aviário', () => {
  let e = adicionarAviario(estadoInicial(), 'Aviário 2');
  const [a1, a2] = e.aviarios.map((a) => a.id);
  e = renomearAviario(e, a2, 'Galpão Novo');
  assert.equal(e.aviarios[1].nome, 'Galpão Novo');

  e = finalizarLote(atualizarLote(e, a1, ref), a1, '2026-01-01T00:00:00.000Z');
  e = finalizarLote(atualizarLote(e, a2, ref), a2, '2026-01-02T00:00:00.000Z');
  e = { ...e, prefs: { aviarioLote: a2, aviarioHistorico: a2 } };
  e = excluirAviario(e, a2);
  assert.deepEqual(e.aviarios.map((a) => a.id), [a1]);
  assert.ok(!(a2 in e.lotes));
  assert.ok(e.historico.every((h) => h.aviarioId === a1));
  assert.equal(e.prefs.aviarioLote, a1);
  assert.equal(e.prefs.aviarioHistorico, 'todos');

  e = excluirAviario(e, a1);
  assert.deepEqual(e.aviarios.map((a) => a.nome), ['Aviário 1']);
  assert.equal(e.historico.length, 0);
  assert.ok(e.aviarios[0].id in e.lotes);
});

test('nenhuma função altera o estado recebido', () => {
  const e = congelar(estadoInicial());
  const id = e.aviarios[0].id;
  const comLote = congelar(atualizarLote(e, id, ref));
  assert.doesNotThrow(() => {
    adicionarAviario(e, 'X');
    renomearAviario(e, id, 'Y');
    excluirAviario(e, id);
    const f = congelar(finalizarLote(comLote, id, '2026-01-01T00:00:00.000Z'));
    excluirDoHistorico(f, f.historico[0].id);
    listarHistorico(f, 'todos');
  });
});

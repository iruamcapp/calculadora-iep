import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  estadoInicial, ehEstadoValido, migrarV1, carregar, salvar, adicionarAviario, renomearAviario, excluirAviario,
  salvarLote, acharDuplicado, excluirLote, marcarNaoExiste, listarLotes,
} from '../js/estado.js';
import { rascunhoParaLote } from '../js/lancamento.js';
import { LIMITES_PADRAO } from '../js/classificacao.js';
import { rascunhoExemplo, estadoV1Exemplo } from './dados.js';

function storageFalso(inicial = {}) {
  const dados = { ...inicial };
  return { getItem: (k) => (k in dados ? dados[k] : null), setItem: (k, v) => { dados[k] = String(v); }, dados };
}

function congelar(o) {
  if (o && typeof o === 'object') { Object.values(o).forEach(congelar); Object.freeze(o); }
  return o;
}

const semIds = (e) => ({ ...e, aviarios: e.aviarios.map((a) => a.nome) });

/** Lote válido no aviário e com o número pedidos. */
function lote(aviarioId, numero, { id = `l${aviarioId}-${numero}`, carregamento = '2024-04-10', lancadoEm = '2024-04-20T10:00:00.000Z' } = {}) {
  return rascunhoParaLote({ ...rascunhoExemplo, aviarioId, numero: String(numero), dataCarregamento: carregamento },
    { id, origem: 'manual', lancadoEm });
}

test('estado inicial tem Aviário 1, nenhum lote e limites padrão', () => {
  const e = estadoInicial();
  assert.equal(e.versao, 2);
  assert.deepEqual(e.aviarios.map((a) => a.nome), ['Aviário 1']);
  assert.deepEqual(e.lotes, []);
  assert.deepEqual(e.naoExistem, {});
  assert.deepEqual(e.limites, { ...LIMITES_PADRAO });
  assert.deepEqual(e.prefs, { aviarioLotes: 'todos', aviarioEstat: 'todos', anoEstat: 'todos' });
  assert.ok(ehEstadoValido(e));
});

test('migra v1 sem perder lotes', () => {
  const e = migrarV1(estadoV1Exemplo());
  assert.ok(ehEstadoValido(e));
  assert.deepEqual(e.aviarios.map((a) => a.id), ['a1', 'a2']);
  assert.equal(e.lotes.length, 2);
  const [l1, l2] = e.lotes;
  assert.equal(l1.id, 'h1');
  assert.equal(l1.aviarioId, 'a1');
  assert.equal(l1.numero, 12);
  assert.equal(l2.numero, null);
  assert.equal(l1.origem, 'calculadora-antiga');
  assert.equal(l1.lancadoEm, '2026-01-10T10:00:00.000Z');
  assert.equal(l1.pintos, 20000);
  assert.equal(l1.entregues, 19300);
  assert.equal(l1.pesoMedio, 2.902);
  assert.equal(l1.racaoKg, 95200);
  assert.equal(l1.idade, 42);
  assert.equal(l1.valorRecebido, null);
  assert.equal(l1.dataCarregamento, '');
  assert.deepEqual(e.limites, { excelente: 420, bom: 380, medio: 330 });
  assert.equal(e.prefs.aviarioLotes, 'a2');
});

test('carregar migra v1 guardado', () => {
  const e = carregar(storageFalso({ 'iep-app-v1': JSON.stringify(estadoV1Exemplo()) }));
  assert.equal(e.versao, 2);
  assert.equal(e.lotes.length, 2);
});

test('carregar com lixo volta ao inicial', () => {
  const esperado = semIds(estadoInicial());
  assert.deepEqual(semIds(carregar(storageFalso())), esperado);
  assert.deepEqual(semIds(carregar({ getItem() { throw new Error('bloqueado'); } })), esperado);
  assert.deepEqual(semIds(carregar(storageFalso({ 'iep-app-v1': '{nao é json' }))), esperado);
  assert.deepEqual(semIds(carregar(storageFalso({ 'iep-app-v1': '{"versao":2}' }))), esperado);
});

test('salvar e carregar devolvem o mesmo estado; salvar engole erro', () => {
  const s = storageFalso();
  const e0 = adicionarAviario(estadoInicial(), 'Aviário 2');
  const e = salvarLote(e0, lote(e0.aviarios[0].id, 1));
  salvar(s, e);
  assert.deepEqual(carregar(s), e);
  assert.doesNotThrow(() => salvar({ setItem() { throw new Error('cheio'); } }, e));
});

test('estado com lote estragado não é válido', () => {
  const e = estadoInicial();
  const l = lote(e.aviarios[0].id, 1);
  assert.ok(!ehEstadoValido({ ...e, lotes: [{ ...l, pintos: 'x' }] }));
  assert.ok(!ehEstadoValido({ ...e, lotes: [{ ...l, numero: 0 }] }));
  assert.ok(!ehEstadoValido({ ...e, naoExistem: { a: ['8'] } }));
});

test('salvarLote substitui pelo id', () => {
  const e0 = estadoInicial();
  const a = e0.aviarios[0].id;
  let e = salvarLote(e0, lote(a, 1, { id: 'x' }));
  e = salvarLote(e, { ...lote(a, 1, { id: 'x' }), valorRecebido: 99 });
  assert.equal(e.lotes.length, 1);
  assert.equal(e.lotes[0].valorRecebido, 99);
});

test('acharDuplicado', () => {
  let e = adicionarAviario(estadoInicial(), 'Aviário 2');
  const [a1, a2] = e.aviarios.map((a) => a.id);
  e = salvarLote(e, lote(a1, 5, { id: 'x' }));
  assert.equal(acharDuplicado(e, a1, 5)?.id, 'x');
  assert.equal(acharDuplicado(e, a1, 5, 'x'), undefined);
  assert.equal(acharDuplicado(e, a2, 5), undefined);
  assert.equal(acharDuplicado(e, a1, 6), undefined);
});

test('marcar "não existe" e depois lançar o mesmo número tira a marca', () => {
  const e0 = estadoInicial();
  const a = e0.aviarios[0].id;
  let e = marcarNaoExiste(marcarNaoExiste(marcarNaoExiste(e0, a, 8), a, 3), a, 8);
  assert.deepEqual(e.naoExistem[a], [3, 8]);
  e = salvarLote(e, lote(a, 8));
  assert.deepEqual(e.naoExistem[a], [3]);
});

test('listarLotes filtra e ordena do mais novo', () => {
  let e = adicionarAviario(estadoInicial(), 'Aviário 2');
  const [a1, a2] = e.aviarios.map((a) => a.id);
  e = salvarLote(e, lote(a1, 1, { carregamento: '2024-04-10' }));
  e = salvarLote(e, lote(a1, 3, { carregamento: '2026-01-15' }));
  e = salvarLote(e, lote(a2, 1, { carregamento: '2025-06-01' }));
  e = salvarLote(e, { ...lote(a1, 2), id: 'antigo', dataCarregamento: '', lancadoEm: '2025-01-01T00:00:00.000Z' });
  assert.deepEqual(listarLotes(e, 'todos').map((l) => l.dataCarregamento || l.lancadoEm.slice(0, 10)),
    ['2026-01-15', '2025-06-01', '2025-01-01', '2024-04-10']);
  assert.deepEqual(listarLotes(e, a1).map((l) => l.numero), [3, 2, 1]);
  assert.equal(listarLotes(excluirLote(e, 'antigo'), a1).length, 2);
});

test('excluir aviário leva os lotes e os não-existem', () => {
  let e = adicionarAviario(estadoInicial(), 'Aviário 2');
  const [a1, a2] = e.aviarios.map((a) => a.id);
  e = renomearAviario(e, a2, 'Galpão Novo');
  assert.equal(e.aviarios[1].nome, 'Galpão Novo');
  e = salvarLote(salvarLote(e, lote(a1, 1)), lote(a2, 1));
  e = marcarNaoExiste(e, a2, 4);
  e = { ...e, prefs: { aviarioLotes: a2, aviarioEstat: a2, anoEstat: '2024' } };
  e = excluirAviario(e, a2);
  assert.deepEqual(e.aviarios.map((a) => a.id), [a1]);
  assert.ok(e.lotes.every((l) => l.aviarioId === a1));
  assert.ok(!(a2 in e.naoExistem));
  assert.deepEqual(e.prefs, { aviarioLotes: 'todos', aviarioEstat: 'todos', anoEstat: '2024' });

  e = excluirAviario({ ...e, limites: { excelente: 500, bom: 450, medio: 400 } }, a1);
  assert.deepEqual(e.aviarios.map((a) => a.nome), ['Aviário 1']);
  assert.equal(e.lotes.length, 0);
  assert.deepEqual(e.limites, { excelente: 500, bom: 450, medio: 400 });
});

test('nenhuma função altera o estado recebido', () => {
  const e = congelar(salvarLote(estadoInicial(), lote('q', 1, { id: 'z' })));
  const a = e.aviarios[0].id;
  assert.doesNotThrow(() => {
    adicionarAviario(e, 'X');
    renomearAviario(e, a, 'Y');
    excluirAviario(e, a);
    salvarLote(e, lote(a, 2));
    marcarNaoExiste(e, a, 7);
    excluirLote(e, 'z');
    listarLotes(e, 'todos');
    migrarV1(congelar(estadoV1Exemplo()));
  });
});

test('dados guardados que não dá para ler ficam copiados antes de recomeçar', () => {
  const s = storageFalso({ 'iep-app-v1': '{"versao":1,"estranho":true}' });
  const e = carregar(s);
  assert.equal(e.lotes.length, 0);
  assert.equal(s.dados['iep-app-v1-recuperar'], '{"versao":1,"estranho":true}');
  const vazio = storageFalso();
  carregar(vazio);
  assert.ok(!('iep-app-v1-recuperar' in vazio.dados));
});

test('próximo número do lote vem depois do maior do aviário', async () => {
  const { proximoNumero } = await import('../js/estado.js');
  let e = adicionarAviario(estadoInicial(), 'Aviário 2');
  const [a1, a2] = e.aviarios.map((a) => a.id);
  assert.equal(proximoNumero(e, a1), '');
  e = salvarLote(salvarLote(e, lote(a1, 7)), lote(a1, 3));
  assert.equal(proximoNumero(e, a1), '8');
  assert.equal(proximoNumero(e, a2), '');
});

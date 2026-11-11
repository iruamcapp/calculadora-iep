import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  anoDoLote, filtrar, anosDisponiveis, resumo, porAno, valorDe, serie, ranking, comparar, lotesFaltando, MEDIDAS,
} from '../js/estatisticas.js';
import { lotesExemplo, loteExemplo } from './dados.js';

const perto = (a, b, tol = 0.001) => assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b}`);
const [l1, l2, l3, l4, l5] = lotesExemplo;

test('ano vem do carregamento', () => {
  assert.equal(anoDoLote(l3), 2026);
  assert.equal(anoDoLote({ ...l1, dataCarregamento: '', lancadoEm: '2023-05-05T00:00:00.000Z' }), 2023);
});

test('filtrar por aviário e ano', () => {
  const outro = loteExemplo(1, { aviarioId: 'a2', carregamento: '2025-03-01' });
  const todos = [...lotesExemplo, outro];
  assert.equal(filtrar(todos, { aviario: 'todos', ano: 'todos' }).length, 6);
  assert.deepEqual(filtrar(todos, { aviario: 'a2', ano: 'todos' }), [outro]);
  assert.deepEqual(filtrar(todos, { aviario: 'a1', ano: '2025' }).map((l) => l.numero), [1, 2]);
  assert.deepEqual(anosDisponiveis(todos), [2025, 2026]);
});

test('resumo ignora lotes sem valor', () => {
  const r = resumo(lotesExemplo);
  assert.equal(r.n, 5);
  assert.equal(r.totalRecebido, 220000);
  assert.equal(r.mediaRecebido, 55000);
  perto(r.iepMedio, 491);
  perto(r.mortalidadeMedia, 3);
  perto(r.caMedia, (1.5 + 1.45 + 1.5 + 1.5 + 180000 / 116400) / 5);
});

test('resumo de lista vazia', () => {
  assert.deepEqual(resumo([]), { n: 0, totalRecebido: 0, mediaRecebido: null, iepMedio: null, caMedia: null, mortalidadeMedia: null });
  assert.equal(resumo([l4]).mediaRecebido, null);
});

test('porAno marca o ano atual', () => {
  const anos = porAno(lotesExemplo, 2026);
  assert.deepEqual(anos.map((a) => [a.ano, a.n, a.mediaRecebido, a.emAndamento]), [[2025, 2, 60000, false], [2026, 3, 50000, true]]);
});

test('valorDe e serie em ordem de carregamento, sem vazios', () => {
  assert.equal(valorDe(l3, 'iep') > 0, true);
  assert.equal(valorDe(l4, 'valor'), null);
  assert.deepEqual(serie([l5, l1, l4, l2], 'valor').map((p) => p.lote.numero), [1, 2, 5]);
  assert.deepEqual(serie([l5, l1, l4, l2], 'iep').map((p) => p.valor), [480, 540, 500, 450]);
});

test('ranking por valor', () => {
  assert.deepEqual(ranking(lotesExemplo, 'valor').map((l) => l.numero), [2, 3, 1, 5]);
  assert.deepEqual(ranking(lotesExemplo, 'iep').map((l) => l.numero), [2, 4, 3, 1, 5]);
});

test('comparar respeita menor é melhor', () => {
  const linha = (a, b, m) => comparar(a, b).find((c) => c.medida === m);
  assert.equal(linha(l1, l2, 'ca').melhorou, true);
  assert.equal(linha(l1, l2, 'valor').melhorou, true);
  assert.equal(linha(l1, l2, 'mortalidade').melhorou, null);
  const maisMortes = loteExemplo(9, { carregamento: '2026-06-01', entregues: '38.000' });
  assert.equal(linha(l1, maisMortes, 'mortalidade').melhorou, false);
  assert.equal(linha(l1, l4, 'valor').melhorou, null);
  perto(linha(l1, l2, 'valor').diferenca, 20000);
  assert.deepEqual(comparar(l1, l2).map((c) => c.medida), Object.keys(MEDIDAS));
});

test('lote faltando', () => {
  const lotes = [1, 2, 4, 7].map((n) => loteExemplo(n, { carregamento: '2025-01-01' }));
  assert.deepEqual(lotesFaltando(lotes, { a1: [5] }, 'a1'), [3, 6]);
  assert.deepEqual(lotesFaltando(lotes, {}, 'a2'), []);
  assert.deepEqual(lotesFaltando([...lotes, { ...lotes[0], id: 's', numero: null }], {}, 'a1'), [3, 5, 6]);
});

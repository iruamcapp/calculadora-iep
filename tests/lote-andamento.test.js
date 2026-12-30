import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../js/andamento.js';
import { juntar } from '../js/backup.js';
import { estadoInicial, ehEstadoValido, salvarLote } from '../js/estado.js';

const perto = (a, b, folga) => assert.ok(Math.abs(a - b) <= folga, `${a} não está perto de ${b} (±${folga})`);
const base = { aviarioId: 'a', dataAlojamento: '2026-10-01', pintos: 20000, linhagem: 'COBB', sexo: 'MISTO' };
const abrir = (extra = {}) => A.iniciarLote(estadoInicial(), { ...base, ...extra });

test('lote começado na metade: total até hoje conta e os dias anteriores não ficam pendentes', () => {
  const e = abrir({ mortesAntes: 300, antesAte: '2026-10-21' });
  const s = A.situacaoAberto(e.aberto, '2026-10-23');
  assert.equal(s.dia, 23);
  assert.equal(s.mortes, 300);
  assert.equal(s.vivas, 19700);
  assert.deepEqual(s.pendentes, ['2026-10-22', '2026-10-23']);
  const depois = A.registrarMortes(e, { '2026-10-21': '4', '2026-10-22': '10' });
  assert.equal(A.totalMortes(depois.aberto), 314);
});

test('pesagens: semana vencida sem peso fica pendente; dia 42 não entra', () => {
  let e = abrir();
  assert.deepEqual(A.pesagensPendentes(e.aberto, 6), []);
  assert.deepEqual(A.pesagensPendentes(e.aberto, 45), [7, 14, 21, 28, 35]);
  e = A.registrarPesos(e, { 7: 190, 14: 560 }, '2026-10-15');
  assert.deepEqual(A.pesagensPendentes(e.aberto, 22), [21]);
  const u = A.ultimoPeso(e.aberto);
  assert.equal(u.semana, 14);
  assert.equal(u.ideal, 570);
  e = A.registrarPesos(e, { 14: 0 }, '2026-10-16');
  assert.equal(A.ultimoPeso(e.aberto).semana, 7);
});

const comPeso = () => {
  let e = abrir({ mortesAntes: 400, antesAte: '2026-10-29', racaoAntes: 40000, sobraInicial: 1000 });
  e = A.registrarPesos(e, { 28: 1783 }, '2026-10-29');
  return A.registrarEntrega(e, { id: 'x', data: '2026-10-29', kg: 18000 });
};

test('conversão = (notas + sobra do começo − silos) / (vivas × peso), sem fator', () => {
  const r = A.estimativas(comPeso().aberto, '2026-10-29', 14000);
  perto(r.consumo, 45000, 1e-9);
  perto(r.ca, 45000 / (1.783 * 19600), 1e-9);
  perto(r.iep, ((98 * 1.783) / (28 * r.ca)) * 100, 1e-9);
});

test('peso de dias atrás é levado até hoje pela curva', () => {
  perto(A.pesoHoje(comPeso().aberto, 31), 2094, 0.01);
});

test('antes do dia 21, sem silos ou sem peso não mostra conversão', () => {
  const a = comPeso().aberto;
  assert.match(A.estimativas(a, '2026-10-20', 14000).motivo, /dia 21/);
  assert.match(A.estimativas(a, '2026-10-29', null).motivo, /silos/);
  assert.match(A.estimativas(abrir().aberto, '2026-10-29', 0).motivo, /peso/);
  assert.equal(A.estimativas(a, '2026-10-29', 999999).ca, null);
});

test('ao fechar, pesos e entregas ficam no lote, como a mortalidade', () => {
  const e = comPeso();
  const anotado = A.anotacoesDoLote(e.aberto);
  assert.equal(anotado.mortes, 400);
  assert.equal(anotado.pesagens[28].g, 1783);
  assert.equal(anotado.entregas[0].kg, 18000);
  const lote = {
    id: 'L', aviarioId: 'a', origem: 'manual', lancadoEm: '2026-11-15T00:00:00Z', numero: 3, dataAlojamento: '2026-10-01', dataCarregamento: '2026-11-12',
    pintos: 20000, entregues: 19400, pesoMedio: 2.9, racaoKg: 90000, idade: 42, valorRecebido: 1, extras: {}, anotado,
  };
  let s = salvarLote(e, lote);
  s = salvarLote(s, { ...lote, anotado: undefined, numero: 4 });
  assert.equal(s.lotes[0].anotado.entregas.length, 1);
  assert.ok(ehEstadoValido({ ...s, aberto: null }));
});

test('backup junta pesagens e entregas do mesmo lote em andamento', () => {
  const meu = comPeso();
  const outro = A.registrarEntrega(A.registrarPesos(abrir(), { 7: 200 }, '2026-10-08'), { id: 'y', data: '2026-10-08', kg: 5000 });
  const { estado } = juntar(meu, { ...outro, aviarios: meu.aviarios });
  assert.deepEqual(Object.keys(estado.aberto.pesagens), ['7', '28']);
  assert.deepEqual(estado.aberto.entregas.map((x) => x.id), ['x', 'y']);
});

test('peso velho não vira conversão, e sobra não informada é avisada', () => {
  let e = abrir({ racaoAntes: 40000, mortesAntes: 0, antesAte: '2026-10-29' });
  e = A.registrarPesos(e, { 7: 200 }, '2026-10-08');
  assert.match(A.estimativas(e.aberto, '2026-10-29', 1000).motivo, /peso mais novo/);
  e = A.registrarPesos(e, { 28: 1783 }, '2026-10-29');
  assert.equal(A.estimativas(e.aberto, '2026-10-29', 1000).semSobra, true);
});

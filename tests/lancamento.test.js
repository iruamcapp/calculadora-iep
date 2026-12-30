import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  rascunhoVazio, diasEntre, idadeSugerida, lerValor, validarRascunho, avisosRascunho,
  rascunhoParaLote, loteParaRascunho, indicadores,
} from '../js/lancamento.js';
import { rascunhoExemplo } from './dados.js';

const meta = { id: 'x1', origem: 'manual', lancadoEm: '2024-04-20T10:00:00.000Z' };
const perto = (a, b, tol = 0.001) => assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b}`);
const camposComErro = (r, tipo) => validarRascunho(r).filter((e) => !tipo || e.tipo === tipo).map((e) => e.campo).sort();

test('diasEntre conta dias', () => {
  assert.equal(diasEntre('2022-08-08', '2022-09-17'), 40);
  assert.ok(Number.isNaN(diasEntre('', '2022-09-17')));
});

test('idadeSugerida vem das datas', () => {
  assert.equal(idadeSugerida(rascunhoExemplo), '40');
  assert.equal(idadeSugerida(rascunhoVazio('a')), '');
});

test('lê valor com R$ e pontos', () => {
  assert.equal(lerValor('R$ 65.432,10'), 65432.1);
  assert.equal(lerValor(' 530 '), 530);
  assert.equal(lerValor('37.500'), 37500);
  assert.ok(Number.isNaN(lerValor('abc')));
});

test('rascunho vazio tem todos os obrigatórios faltando', () => {
  assert.deepEqual(camposComErro(rascunhoVazio('a'), 'vazio'),
    ['dataAlojamento', 'dataCarregamento', 'entregues', 'idade', 'numero', 'pesoDigitos', 'pintos', 'racaoKg', 'valorRecebido']);
});

test('rascunho de exemplo é válido e vira lote', () => {
  assert.deepEqual(validarRascunho(rascunhoExemplo), []);
  const lote = rascunhoParaLote(rascunhoExemplo, meta);
  assert.equal(lote.numero, 1);
  assert.equal(lote.pesoMedio, 3);
  assert.equal(lote.pintos, 40000);
  assert.equal(lote.racaoKg, 174600);
  assert.equal(lote.valorRecebido, 60000.5);
  assert.equal(lote.extras.iepAurora, 495);
  assert.equal(lote.extras.linhagem, 'ROSS');
  assert.equal(lote.extras.caAjustada, null);
  assert.equal(lote.id, 'x1');
  assert.equal(lote.origem, 'manual');
});

test('rascunho inválido não vira lote', () => {
  assert.throws(() => rascunhoParaLote(rascunhoVazio('a'), meta));
});

test('número do lote precisa ser inteiro positivo', () => {
  for (const numero of ['0', '2,5', 'x', '-3']) {
    assert.ok(camposComErro({ ...rascunhoExemplo, numero }).includes('numero'), numero);
  }
});

test('opcional preenchido com texto dá erro', () => {
  assert.deepEqual(camposComErro({ ...rascunhoExemplo, iepAurora: 'abc' }), ['iepAurora']);
});

test('indicadores do lote', () => {
  const i = indicadores(rascunhoParaLote(rascunhoExemplo, meta));
  perto(i.ca, 1.5);
  perto(i.mortalidade, 3);
  perto(i.viabilidade, 97);
  perto(i.gmd, 75);
  perto(i.iepApp, 485);
  assert.equal(i.iep, 495);
  assert.equal(i.iepCalculado, false);
  const sem = indicadores(rascunhoParaLote({ ...rascunhoExemplo, iepAurora: '' }, meta));
  perto(sem.iep, 485);
  assert.equal(sem.iepCalculado, true);
});

test('avisos não bloqueiam', () => {
  const r = { ...rascunhoExemplo, entregues: '41.000' };
  assert.ok(avisosRascunho(r).some((a) => a.includes('entregues é maior')));
  assert.deepEqual(validarRascunho(r), []);
  assert.deepEqual(avisosRascunho(rascunhoExemplo), []);
});

test('avisa carregamento antes do alojamento', () => {
  const r = { ...rascunhoExemplo, dataCarregamento: '2024-02-01' };
  assert.ok(avisosRascunho(r).some((a) => a.includes('carregamento')));
});

test('ida e volta', () => {
  const lote = rascunhoParaLote(rascunhoExemplo, meta);
  assert.deepEqual(rascunhoParaLote(loteParaRascunho(lote), meta), lote);
});

test('prévia aparece só com os números da conta', async () => {
  const { previaRascunho } = await import('../js/lancamento.js');
  const p = previaRascunho({ ...rascunhoExemplo, numero: '', valorRecebido: '', dataAlojamento: '' });
  perto(p.ca, 1.5);
  assert.equal(p.iep, 495);
  assert.equal(previaRascunho({ ...rascunhoExemplo, iepAurora: 'abc' }).iepCalculado, true);
  assert.equal(previaRascunho({ ...rascunhoExemplo, pintos: '' }), null);
});

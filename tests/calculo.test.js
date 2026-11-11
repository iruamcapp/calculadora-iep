import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loteVazio, somaEntregas, racaoConsumida, validarLote, calcularLote } from '../js/calculo.js';
import { ref } from './dados.js';

test('calcula o lote de referência', () => {
  const r = calcularLote(ref);
  assert.equal(r.entregues, 19300);
  assert.equal(r.consumo, 95200);
  assert.ok(Math.abs(r.viabilidade - 96.5) < 1e-9);
  assert.ok(Math.abs(r.mortalidade - 3.5) < 1e-9);
  assert.ok(Math.abs(r.pesoTotal - 56008.6) < 1e-6);
  assert.ok(Math.abs(r.iep - 392.28) < 0.01);
  assert.equal(somaEntregas(ref), 100000);
});

test('modo total usa o valor digitado e ignora a sobra', () => {
  assert.equal(racaoConsumida({ ...ref, racao: { ...ref.racao, modo: 'total', total: '95.200' } }), 95200);
  assert.equal(racaoConsumida({ ...ref, racao: { modo: 'total', total: '1000', sobra: '500', entregas: [] } }), 1000);
});

test('sobra vazia conta como zero', () => {
  assert.equal(racaoConsumida({ ...ref, racao: { ...ref.racao, sobra: '' } }), 100000);
});

test('mortas e descartadas >= alojadas é erro, nunca Infinity', () => {
  const m = { ...ref, mortasDescartadas: '20000' };
  assert.equal(calcularLote(m), null);
  assert.deepEqual(validarLote(m).map((e) => e.campo), ['mortasDescartadas']);
  assert.equal(validarLote(m)[0].mensagem, 'Não pode ser igual ou maior que as aves alojadas.');
});

test('sobra >= entregas é erro', () => {
  const s = { ...ref, racao: { ...ref.racao, sobra: '100000' } };
  assert.equal(calcularLote(s), null);
  assert.equal(validarLote(s)[0].campo, 'sobra');
});

test('lote vazio só tem erros do tipo vazio; zero é inválido', () => {
  const erros = validarLote(loteVazio());
  assert.ok(erros.length > 0);
  assert.ok(erros.every((e) => e.tipo === 'vazio'));
  assert.equal(erros.find((e) => e.campo === 'racao').mensagem, 'Adicione pelo menos uma entrega de ração.');
  const z = validarLote({ ...ref, idade: '0' });
  assert.equal(z[0].tipo, 'invalido');
  assert.equal(z[0].mensagem, 'Digite um número maior que zero.');
});

test('mortas e descartadas aceita zero e rejeita negativo', () => {
  assert.ok(calcularLote({ ...ref, mortasDescartadas: '0' }));
  assert.equal(validarLote({ ...ref, mortasDescartadas: '-1' })[0].campo, 'mortasDescartadas');
});

test('entrega com kg inválido é erro de ração', () => {
  const e = { ...ref, racao: { ...ref.racao, entregas: [{ id: 'x', kg: 'abc', data: '' }] } };
  assert.equal(validarLote(e)[0].campo, 'racao');
});

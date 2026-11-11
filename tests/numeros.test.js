import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerNumero, formatar, mascaraPeso, pesoEmKg } from '../js/numeros.js';

test('lerNumero aceita formato brasileiro e com ponto decimal', () => {
  assert.equal(lerNumero('1.234,5'), 1234.5);
  assert.equal(lerNumero('95.200'), 95200);
  assert.equal(lerNumero('1.234.567'), 1234567);
  assert.equal(lerNumero('1234.5'), 1234.5);
  assert.equal(lerNumero('2,85'), 2.85);
  assert.equal(lerNumero(' 42 '), 42);
  assert.ok(Number.isNaN(lerNumero('')));
  assert.ok(Number.isNaN(lerNumero('abc')));
  assert.ok(Number.isNaN(lerNumero(undefined)));
});

test('formatar usa pt-BR com casas fixas', () => {
  assert.equal(formatar(1234.5, 2), '1.234,50');
  assert.equal(formatar(392.28, 0), '392');
});

test('mascaraPeso coloca a vírgula antes dos 3 últimos dígitos', () => {
  assert.equal(mascaraPeso('2850'), '2,850');
  assert.equal(mascaraPeso('3100'), '3,100');
  assert.equal(mascaraPeso('980'), '0,980');
  assert.equal(mascaraPeso('5'), '0,005');
  assert.equal(mascaraPeso('02,850'), '2,850');
  assert.equal(mascaraPeso('0'), '');
  assert.equal(mascaraPeso(''), '');
});

test('pesoEmKg converte dígitos em kg', () => {
  assert.equal(pesoEmKg('2850'), 2.85);
  assert.ok(Number.isNaN(pesoEmKg('')));
});

test('pontos de milhar aparecem enquanto digita', async () => {
  const { mascaraMilhar } = await import('../js/numeros.js');
  assert.equal(mascaraMilhar('80000', 2), '80.000');
  assert.equal(mascaraMilhar('1400', 0), '1.400');
  assert.equal(mascaraMilhar('1234567', 0), '1.234.567');
  assert.equal(mascaraMilhar('80000,', 2), '80.000,');
  assert.equal(mascaraMilhar('80000,5', 2), '80.000,5');
  assert.equal(mascaraMilhar('80.000,555', 2), '80.000,55');
  assert.equal(mascaraMilhar('8.0000', 2), '80.000');
  assert.equal(mascaraMilhar(',5', 2), '0,5');
  assert.equal(mascaraMilhar('0012', 0), '12');
  assert.equal(mascaraMilhar('12,5', 0), '125');
  assert.equal(mascaraMilhar('R$ abc', 2), '');
  assert.equal(mascaraMilhar('', 2), '');
});

test('cursor fica depois do mesmo dígito', async () => {
  const { posicaoCursor } = await import('../js/numeros.js');
  assert.equal(posicaoCursor('80.000', 3), 4);
  assert.equal(posicaoCursor('80.000', 5), 6);
  assert.equal(posicaoCursor('80.000,5', 6), 7); // conta dígitos e a vírgula
  assert.equal(posicaoCursor('80.000,5', 7), 8);
  assert.equal(posicaoCursor('1.400', 0), 0);
});

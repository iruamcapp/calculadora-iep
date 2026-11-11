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

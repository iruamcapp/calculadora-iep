import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LIMITES_PADRAO, classificar, validarLimites } from '../js/classificacao.js';

test('classifica com limites padrão, limite entra no nível de cima', () => {
  assert.equal(classificar(400, LIMITES_PADRAO).nivel, 'excelente');
  assert.equal(classificar(399.9, LIMITES_PADRAO).nivel, 'bom');
  assert.equal(classificar(300, LIMITES_PADRAO).nome, 'Médio');
  assert.equal(classificar(299, LIMITES_PADRAO).nivel, 'ruim');
});

test('classifica com limites personalizados', () => {
  assert.equal(classificar(410, { excelente: 420, bom: 380, medio: 330 }).nivel, 'bom');
});

test('validarLimites exige ordem e valores positivos', () => {
  assert.equal(validarLimites(LIMITES_PADRAO), '');
  assert.notEqual(validarLimites({ excelente: 350, bom: 350, medio: 300 }), '');
  assert.notEqual(validarLimites({ excelente: 400, bom: 350, medio: 0 }), '');
  assert.notEqual(validarLimites({ excelente: NaN, bom: 350, medio: 300 }), '');
  assert.notEqual(validarLimites(null), '');
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerAcerto } from '../js/acerto.js';
import { acertoLimpo, acertoComErros } from './dados-acerto.js';

const esperado = {
  numero: '12',
  dataAlojamento: '2024-03-01',
  dataCarregamento: '2024-04-10',
  pintos: '40.000',
  entregues: '38.000',
  pesoDigitos: '3100',
  racaoKg: '175.300,00',
  idade: '40,25',
  valorRecebido: '70.123,45',
  iepAurora: '512',
  linhagem: 'ROSS',
  sexo: 'MACHO',
  caAjustada: '1,45',
  mortalidadeAjustada: '1,250',
  condenacaoTotalPct: '0,395',
  condenacaoParcialPct: '7,895',
  pesoBrutoKg: '117.800,00',
  valorPorAve: '1,85',
  precoKgBonif: '4,10',
  trocaCama: '3',
};

test('lê o acerto limpo', () => {
  const r = lerAcerto(acertoLimpo);
  assert.equal(r.ehAcerto, true);
  for (const [k, v] of Object.entries(esperado)) assert.equal(r.campos[k], v, k);
  assert.equal(r.campos.idadeEditada, true);
  assert.deepEqual(r.naoLidos, []);
  assert.deepEqual(r.impressos, { conversao: 1.488, mortalidadePct: 5, mortes: 2000, valorNota: 70123.45, aviario: '02' });
});

test('tolera erros típicos da leitura', () => {
  const r = lerAcerto(acertoComErros);
  assert.equal(r.ehAcerto, true);
  const semPesoBruto = { ...esperado, pesoBrutoKg: '' }; // rótulo embaralhado: fica em branco
  delete semPesoBruto.valorPorAve; delete semPesoBruto.precoKgBonif; delete semPesoBruto.caAjustada; // não estão no texto
  for (const [k, v] of Object.entries(semPesoBruto)) assert.equal(r.campos[k] ?? '', v, k);
  assert.deepEqual(r.naoLidos, []);
  assert.equal(r.impressos.mortalidadePct, 5);
  assert.equal(r.impressos.aviario, '02');
  assert.equal(r.impressos.valorNota, 70123.45);
});

test('valor da nota quando falta o total pagar', () => {
  const r = lerAcerto(acertoLimpo.replace(/\(=\) Total pagar.*\n/, ''));
  assert.equal(r.campos.valorRecebido, '70.123,45');
});

test('campo obrigatório não achado vai para naoLidos', () => {
  const r = lerAcerto(acertoLimpo.replace(/Frangos entregues.*\n/, ''));
  assert.equal(r.campos.entregues ?? '', '');
  assert.deepEqual(r.naoLidos, ['entregues']);
});

test('texto sem rótulos devolve vazio', () => {
  const r = lerAcerto('Lista de compras\nArroz 5 kg\nFeijão 2 kg');
  assert.equal(r.ehAcerto, false);
  assert.ok(r.naoLidos.includes('pintos') && r.naoLidos.includes('valorRecebido'));
});

test('conferência: tudo batendo não marca nada', async () => {
  const { conferirAcerto } = await import('../js/acerto.js');
  const r = lerAcerto(acertoLimpo);
  assert.deepEqual(conferirAcerto(r.campos, r.impressos), []);
});

test('conferência: dígito trocado na ração marca ração, peso e entregues', async () => {
  const { conferirAcerto } = await import('../js/acerto.js');
  const r = lerAcerto(acertoLimpo);
  assert.deepEqual(conferirAcerto({ ...r.campos, racaoKg: '178.300,00' }, r.impressos).sort(), ['entregues', 'pesoDigitos', 'racaoKg']);
});

test('conferência: mortes que não batem marcam pintos e entregues', async () => {
  const { conferirAcerto } = await import('../js/acerto.js');
  const r = lerAcerto(acertoLimpo);
  // entregues lido 36.000 em vez de 38.000: CA também muda, então ração e peso entram junto
  assert.deepEqual(conferirAcerto({ ...r.campos, entregues: '36.000' }, r.impressos).sort(), ['entregues', 'pesoDigitos', 'pintos', 'racaoKg']);
  assert.deepEqual(conferirAcerto({ ...r.campos, pintos: '46.000' }, r.impressos).sort(), ['entregues', 'pintos']);
});

test('conferência: idade longe das datas marca datas e idade', async () => {
  const { conferirAcerto } = await import('../js/acerto.js');
  const r = lerAcerto(acertoLimpo);
  assert.deepEqual(conferirAcerto({ ...r.campos, idade: '48,25' }, r.impressos).sort(), ['dataAlojamento', 'dataCarregamento', 'idade']);
});

test('conferência: valor diferente da nota marca o valor', async () => {
  const { conferirAcerto } = await import('../js/acerto.js');
  const r = lerAcerto(acertoLimpo);
  assert.deepEqual(conferirAcerto({ ...r.campos, valorRecebido: '76.123,45' }, r.impressos), ['valorRecebido']);
});

test('conferência: sem o número impresso, a conta não marca nada', async () => {
  const { conferirAcerto } = await import('../js/acerto.js');
  const r = lerAcerto(acertoLimpo);
  const semImpressos = { conversao: null, mortalidadePct: null, mortes: null, valorNota: null, aviario: null };
  assert.deepEqual(conferirAcerto({ ...r.campos, racaoKg: '178.300,00', valorRecebido: '1,00' }, semImpressos), []);
});

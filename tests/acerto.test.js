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
  assert.deepEqual(r.impressos, { conversao: 1.488, mortalidadePct: 5, mortes: 2000, valorNota: 70123.45, valorPorAveNota: 1.8453, gmd: 77.02, aviario: '02' });
});

test('tolera erros típicos da leitura', () => {
  const r = lerAcerto(acertoComErros);
  assert.equal(r.ehAcerto, true);
  const semPesoBruto = { ...esperado }; // o peso bruto é achado pela linha do índice mesmo com o rótulo embaralhado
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
  // entregues lido 36.000 em vez de 38.000: a conversão e o valor por ave também deixam de bater
  assert.deepEqual(conferirAcerto({ ...r.campos, entregues: '36.000' }, r.impressos).sort(), ['entregues', 'pesoBrutoKg', 'pesoDigitos', 'pintos', 'racaoKg', 'valorRecebido']);
  assert.deepEqual(conferirAcerto({ ...r.campos, pintos: '46.000' }, r.impressos).sort(), ['entregues', 'pintos']);
});

test('conferência: idade longe das datas marca datas e idade', async () => {
  const { conferirAcerto } = await import('../js/acerto.js');
  const r = lerAcerto(acertoLimpo);
  assert.deepEqual(conferirAcerto({ ...r.campos, idade: '48,25' }, r.impressos).sort(), ['dataAlojamento', 'dataCarregamento', 'idade', 'pesoDigitos']);
});

test('conferência: valor diferente da nota marca o valor', async () => {
  const { conferirAcerto } = await import('../js/acerto.js');
  const r = lerAcerto(acertoLimpo);
  assert.deepEqual(conferirAcerto({ ...r.campos, valorRecebido: '76.123,45' }, r.impressos), ['valorRecebido']);
});

test('conferência: sem o número impresso, a conta não marca nada', async () => {
  const { conferirAcerto } = await import('../js/acerto.js');
  const r = lerAcerto(acertoLimpo);
  const semImpressos = { conversao: null, mortalidadePct: null, mortes: null, valorNota: null, valorPorAveNota: null, aviario: null };
  assert.deepEqual(conferirAcerto({ ...r.campos, racaoKg: '178.300,00', valorRecebido: '1,00', valorPorAve: '', iepAurora: '' }, semImpressos), []);
});

const trocar = (de, para) => acertoLimpo.replace(de, para);

test('índice com rótulo lido torto', () => {
  assert.equal(lerAcerto(trocar('Índice eficiência.......: 512', 'fndice eficiâência.......: 512')).campos.iepAurora, '512');
});

test('número lido com letras não vira outro número', () => {
  assert.equal(lerAcerto(trocar('Índice eficiência.......: 512', 'Índice eficiência.......: so6')).campos.iepAurora, '');
});

test('índice e idade fora do comum ficam em branco', () => {
  assert.equal(lerAcerto(trocar('eficiência.......: 512', 'eficiência.......: 5124')).campos.iepAurora, '');
  const r = lerAcerto(trocar('Idade do lote...........: 40,25', 'Idade do lote...........: 4,25'));
  assert.equal(r.campos.idade, '');
  assert.ok(r.naoLidos.includes('idade'));
});

test('idade com rótulo torto', () => {
  assert.equal(lerAcerto(trocar('Idade do lote...........: 40,25', 'Tdade do lote..iliccco 40, 25')).campos.idade, '40,25');
});

test('sexo com a primeira letra perdida', () => {
  assert.equal(lerAcerto(trocar('Sexo....................: MACHO', 'SEXO. iii ao! ISTO')).campos.sexo, 'MISTO');
});

test('linha da nota sem o cabeçalho ainda é achada', () => {
  const r = lerAcerto(trocar('Numero de aves Valor por ave Valor total da nota\n', ''));
  assert.equal(r.impressos.valorNota, 70123.45);
  assert.equal(r.impressos.valorPorAveNota, 1.8453);
});

test('conferência: valor com dígito trocado e sem a nota é pego pelo valor por ave', async () => {
  const { conferirAcerto } = await import('../js/acerto.js');
  const r = lerAcerto(acertoLimpo);
  const semNota = { ...r.impressos, valorNota: null };
  assert.deepEqual(conferirAcerto({ ...r.campos, valorRecebido: '40.123,45' }, semNota), ['valorRecebido']);
  assert.deepEqual(conferirAcerto({ ...r.campos, valorRecebido: '40.123,45' }, { ...semNota, valorPorAveNota: null }), ['valorRecebido']);
});

test('conferência: mortes lidas erradas não marcam se a porcentagem bate', async () => {
  const { conferirAcerto } = await import('../js/acerto.js');
  const r = lerAcerto(acertoLimpo);
  assert.deepEqual(conferirAcerto(r.campos, { ...r.impressos, mortes: 20004 }), []);
});

test('conferência: índice da Aurora longe da conta do app marca o índice', async () => {
  const { conferirAcerto } = await import('../js/acerto.js');
  const r = lerAcerto(acertoLimpo);
  assert.deepEqual(conferirAcerto({ ...r.campos, iepAurora: '412' }, r.impressos), ['iepAurora', 'racaoKg', 'pesoDigitos', 'entregues']);
});

test('conferência: peso que não bate com peso bruto e crescimento diário é marcado', async () => {
  const { conferirAcerto } = await import('../js/acerto.js');
  const r = lerAcerto(acertoLimpo);
  assert.equal(r.impressos.gmd, 77.02);
  const marcados = conferirAcerto({ ...r.campos, pesoDigitos: '2100', iepAurora: '' }, { ...r.impressos, conversao: null });
  assert.ok(marcados.includes('pesoDigitos'), marcados.join());
  assert.ok(marcados.includes('pesoBrutoKg'), marcados.join());
});

test('pontilhado lido como número enorme é ignorado e pega o número certo', () => {
  const r = lerAcerto(trocar('Frangos entregues.........: 38.000', 'Frangos entregues.. 111010008 38.000'));
  assert.equal(r.campos.entregues, '38.000');
  const s = lerAcerto(trocar('Pintos fornecidos.........: 40.000', 'Pintos formecidos 1111008 40.000'));
  assert.equal(s.campos.pintos, '40.000');
});

// ---- Erros vistos nos acertos reais, reproduzidos com números inventados ----
test('condenação sem a quantidade não pega número da coluna da direita', () => {
  const r = lerAcerto(trocar('Condenação total..........: 150 0,395% Crescimento diário (GR).: 77,02', 'Condenação total..........: o 0,000%& Crescimento diário (GR).: 77,02'));
  assert.equal(r.campos.condenacaoTotalPct, '0,000');
  const s = lerAcerto(trocar('Condenação parcial........: 3000 7,895% Conversão alimentar (KG): 1,488', 'Condenação parcial........: 3000 Conversão alimentar (KG): 1,488'));
  assert.equal(s.campos.condenacaoParcialPct, '');
});

test('porcentagem com lixo no fim fica com 3 casas', () => {
  assert.equal(lerAcerto(trocar('150 0,395%', '150 0,395%4')).campos.condenacaoTotalPct, '0,395');
  assert.equal(lerAcerto(trocar('3000 7,895%', '3000 7,8958')).campos.condenacaoParcialPct, '7,895');
});

test('troca de cama é o último número da linha', () => {
  assert.equal(lerAcerto(trocar('Troca cama..............: 3', 'Troca CaMA.. 11. cccecaeecol 3')).campos.trocaCama, '3');
  assert.equal(lerAcerto(trocar('Troca cama..............: 3', 'Troca CBR... s.caíicicia.? 3')).campos.trocaCama, '3');
});

test('idade achada pela linha da data de alojamento quando o rótulo vem torto', () => {
  assert.equal(lerAcerto(trocar('Idade do lote...........: 40,25', 'Tdade do 10T8. vcs? 40,25')).campos.idade, '40,25');
});

test('entregues com vírgula no lugar do ponto de milhar', () => {
  assert.equal(lerAcerto(trocar('Frangos entregues.........: 38.000', 'Frangos entregues.........:º 38,000')).campos.entregues, '38.000');
});

test('linhagem com uma letra a mais e peso com rótulo torto', () => {
  const r = lerAcerto(trocar('000-ROSS', '000-ROSSS').replace('Peso médio vivo.........: 3,100', 'Peso médio vVivo.........: 3,100'));
  assert.equal(r.campos.linhagem, 'ROSS');
  assert.equal(r.campos.pesoDigitos, '3100');
});

test('valor por ave vem da linha da nota quando a própria linha falha', () => {
  const r = lerAcerto(trocar('Valor por ave entregue.......: 1,85', 'Valor por ave entregue.......: 185'));
  assert.equal(r.campos.valorPorAve, '1,85');
  const s = lerAcerto(trocar('Valor por ave entregue.......: 1,85\n', ''));
  assert.equal(s.campos.valorPorAve, '1,85');
});

test('valor recebido sem centavos lidos não é aceito e usa a nota', () => {
  assert.equal(lerAcerto(trocar('(=) Total pagar c/contribuições..: 70.123,45', 'PTI Total pagar e/contribuições..: SI 6S6 6)')).campos.valorRecebido, '70.123,45');
});

test('peso bruto achado pela linha do índice quando o rótulo vem embaralhado', () => {
  assert.equal(lerAcerto(trocar('Peso bruto................: 117.800,00', 'PESO DEUCO: ceu 117.800,00')).campos.pesoBrutoKg, '117.800,00');
});

// ---- Leitura dupla ----
test('juntar leituras: igual fica, branco é completado, diferente é marcado', async () => {
  const { juntarLeituras } = await import('../js/acerto.js');
  const a = lerAcerto(trocar('Peso bruto................: 117.800,00', 'PESO ilegível').replace('Índice eficiência.......: 512', 'Índice eficiência.......: 518'));
  const b = lerAcerto(trocar('Troca cama..............: 3', 'Troca cama..............: *'));
  const j = juntarLeituras(a, b);
  assert.equal(j.campos.pintos, '40.000'); // as duas iguais
  assert.equal(j.campos.trocaCama, '3'); // só a primeira leu
  assert.equal(j.campos.pesoBrutoKg, '117.800,00'); // só a segunda leu
  assert.equal(j.campos.iepAurora, '518'); // diferentes: fica a primeira...
  assert.deepEqual(j.divergentes, ['iepAurora']); // ...e marca
  assert.deepEqual(j.naoLidos, []);
  assert.equal(j.ehAcerto, true);
});

test('juntar leituras: números impressos faltando numa vêm da outra', async () => {
  const { juntarLeituras } = await import('../js/acerto.js');
  const a = lerAcerto(trocar('Numero de aves Valor por ave Valor total da nota\n38.000 1,8453 70.123,45', ''));
  const b = lerAcerto(acertoLimpo);
  const j = juntarLeituras(a, b);
  assert.equal(j.impressos.valorNota, 70123.45);
  assert.equal(juntarLeituras(lerAcerto('nada'), lerAcerto('nada')).ehAcerto, false);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { MODELOS, volume, capacidade, alturaPara, raioEm } from '../js/silo.js';
import * as R from '../js/racao.js';
import { pesoIdeal, consumoDoDia, TABELAS } from '../js/tabelas.js';
import { estadoInicial, ehEstadoValido, separarDefeituosos } from '../js/estado.js';
import { juntar, exportarBackup, lerBackup, NOME_BACKUP } from '../js/backup.js';

const perto = (a, b, folga) => assert.ok(Math.abs(a - b) <= folga, `${a} não está perto de ${b} (±${folga})`);
const dia = (n, h = 12) => new Date(2026, 9, n, h);
const lote = { aviarioId: 'a', dataAlojamento: '2026-10-01', pintos: 20000, linhagem: 'COBB', sexo: 'MISTO', mortes: {} };
const ctx = { aberto: lote, fator: 1 };
const semLote = { aberto: null };

// ---------- Volume ----------
test('6 pés cheio ~29,2 m³ e 4 pés ~10,9 m³', () => {
  perto(capacidade(MODELOS[6]), 29.2, 0.1);
  perto(capacidade(MODELOS[4]), 10.9, 0.1);
});

test('funil e anel batem com a fórmula e com o folheto', () => {
  const m = MODELOS[6];
  perto(volume(m, m.funil), 5.91, 0.02);
  perto(volume(m, m.funil + m.anel) - volume(m, m.funil), Math.PI * 1.42 ** 2 * 0.85, 0.01);
  assert.equal(volume(m, 0), 0);
  assert.equal(raioEm(m, 0), 0.225);
});

test('ração inclinada no corpo vale o mesmo que o nível médio', () => {
  const m = MODELOS[6];
  perto(volume(m, 3, 4), volume(m, 3.5), 0.03);
  assert.equal(volume(m, 3, 4).toFixed(6), volume(m, 4, 3).toFixed(6));
});

test('inclinada no funil fica entre o baixo e o alto, e só um lado vazio não zera', () => {
  const m = MODELOS[4];
  const v = volume(m, 0.2, 1.5);
  assert.ok(v > volume(m, 0.2) && v < volume(m, 1.5));
  assert.ok(volume(m, 0, 1) > 0);
});

test('volume cresce com a altura e alturaPara desfaz o volume', () => {
  const m = MODELOS[6];
  let antes = -1;
  for (let h = 0; h <= 6.6; h += 0.1) { const v = volume(m, h); assert.ok(v >= antes - 1e-9); antes = v; }
  for (const v of [1, 5.9, 12, 27, 29]) perto(volume(m, alturaPara(m, v)), v, 0.01);
  assert.equal(alturaPara(m, 0), 0);
});

// ---------- Tabelas ----------
test('tabelas públicas: peso e consumo por linhagem e sexo', () => {
  assert.equal(pesoIdeal('COBB', 'MISTO', 21), 1116);
  assert.equal(pesoIdeal('ROSS', 'MACHO', 35), 2441);
  assert.equal(pesoIdeal('HUBBARD', 'FEMEA', 28), 1595);
  assert.equal(pesoIdeal('OUTRA', 'MACHO', 21), null);
  assert.equal(pesoIdeal('', '', 7), null);
  for (const t of Object.values(TABELAS)) for (const x of Object.values(t)) assert.equal(x.peso.length, 57);
  assert.equal(consumoDoDia('COBB', 'MISTO', 20), 1320 - 1195);
  assert.ok(consumoDoDia('OUTRA', '', 30) > 100);
});

// ---------- Descida ----------
const cheios = (aberto = 's2') => {
  let s = R.silosIniciais();
  for (const id of ['s1', 's2', 's3']) s = R.registrarLeitura(s, id, 3.5, 3.5, semLote, dia(20, 6));
  return { ...R.abrirSilo(s, aberto, semLote, dia(20, 6)) };
};

test('só o silo aberto desce, e pela conta de aves × consumo da idade', () => {
  const s = cheios();
  const depois = R.estimar(s, ctx, dia(21, 6));
  const comeu = R.kgDo(s, R.acharSilo(s, 's2')) - R.kgDo(depois, R.acharSilo(depois, 's2'));
  const esperado = (20000 * consumoDoDia('COBB', 'MISTO', 19) * 0.75 + 20000 * consumoDoDia('COBB', 'MISTO', 20) * 0.25) / 1000;
  perto(comeu, esperado, 5);
  assert.equal(R.acharSilo(depois, 's3').m3, R.acharSilo(s, 's3').m3);
  assert.equal(R.acharSilo(depois, 's2').real, false);
  assert.equal(R.acharSilo(s, 's2').real, true, 'estimar não muda o que está guardado');
});

test('mortalidade reduz o consumo; sem lote nada desce', () => {
  const s = cheios();
  const kg = (c) => R.kgDo(R.estimar(s, c, dia(21)), R.acharSilo(R.estimar(s, c, dia(21)), 's2'));
  assert.ok(kg({ aberto: { ...lote, mortesAntes: 5000 } }) > kg(ctx));
  assert.equal(R.estimar(s, semLote, dia(25)).lista[1].m3, s.lista[1].m3);
});

test('consolidar em pedaços dá o mesmo que de uma vez', () => {
  const s = cheios();
  const direto = R.consolidar(s, ctx, dia(22));
  const partes = R.consolidar(R.consolidar(s, ctx, dia(21)), ctx, dia(22));
  perto(partes.lista[1].m3, direto.lista[1].m3, 1e-6);
});

test('quando o aberto seca, o próximo marcado conta desde a hora em que secou', () => {
  let s = cheios('s1'); // 4 pés quase cheio seca primeiro
  const tarde = dia(25);
  assert.equal(R.kgDo(R.estimar(s, ctx, tarde), R.acharSilo(R.estimar(s, ctx, tarde), 's1')), 0);
  assert.ok(R.prever(s, ctx, tarde).aberto.secou < tarde);
  s = R.abrirSilo(s, 's2', ctx, tarde);
  const e = R.estimar(s, ctx, tarde);
  assert.ok(e.lista[1].m3 < s.lista[2].m3);
});

test('leitura real ensina o ritmo: comeram 10 % a mais, a descida acelera', () => {
  let s = cheios();
  const previsto = R.consumoEntre(ctx, dia(20, 6), dia(22, 6));
  const m3 = s.lista[1].m3 - (previsto * 1.1) / 700;
  const h = alturaPara(MODELOS[6], m3);
  s = R.registrarLeitura(s, 's2', h, h, ctx, dia(22, 6));
  perto(s.ajuste, 0.6 + 0.4 * 1.1, 0.005);
  assert.equal(s.leituras, 1);
  assert.equal(s.lista[1].real, true);
});

test('leitura absurda não estraga o ritmo', () => {
  let s = cheios();
  s = R.registrarLeitura(s, 's2', 6, 6, ctx, dia(22));
  assert.equal(s.ajuste, 1);
});

// ---------- Chegou ração ----------
test('carga em silo vazio: kg viram altura e nível reto', () => {
  const { silos } = R.chegouRacao(R.silosIniciais(), { itens: [{ siloId: 's2', tipo: 'FR1', kg: 14000 }] }, semLote, dia(2));
  const x = silos.lista[1];
  perto(x.m3, 20, 1e-9);
  assert.equal(x.tipo, 'FR1');
  assert.equal(x.real, false);
});

test('com sobra estimada, soma; dois tipos em dois silos; excesso avisado', () => {
  let s = R.chegouRacao(R.silosIniciais(), { itens: [{ siloId: 's2', tipo: 'FR1', kg: 7000 }] }, semLote, dia(2)).silos;
  const r = R.chegouRacao(s, { itens: [{ siloId: 's2', tipo: 'FR1', kg: 7000 }, { siloId: 's1', tipo: 'FR2', kg: 9000 }] }, semLote, dia(3));
  perto(R.kgDo(r.silos, r.silos.lista[1]), 14000, 1e-6);
  assert.equal(r.silos.lista[0].tipo, 'FR2');
  assert.deepEqual(r.excesso, ['Silo 1']);
  perto(r.silos.lista[0].m3, capacidade(MODELOS[4]), 1e-9);
});

test('nível antes marcado manda na conta, e desfazer volta tudo', () => {
  const s = cheios();
  const { silos } = R.chegouRacao(s, { itens: [{ siloId: 's3', tipo: 'FR2', kg: 3500 }], niveis: { s3: { antes: { h1: 2.365, h2: 2.365 } } } }, semLote, dia(21));
  perto(silos.lista[2].m3, volume(MODELOS[6], 2.365) + 5, 0.01);
  const volta = R.desfazerEntrega(silos, dia(21));
  assert.equal(volta.lista[2].m3, s.lista[2].m3);
  assert.equal(volta.desfazer, null);
});

// ---------- Densidade ----------
const carga = (s, valorReal, antesMarcado = true) => {
  // Silo vazio, 14 t, nível de depois conforme a densidade real da carga.
  const vazio = { ...s, lista: s.lista.map((x) => (x.id === 's2' ? { ...x, m3: antesMarcado ? 0 : 3, real: false } : x)) };
  const base = vazio.lista[1].m3 ? (vazio.lista[1].m3 * vazio.densidade.PRE) / vazio.densidade.FR2 : 0;
  const h = alturaPara(MODELOS[6], base + 14000 / valorReal);
  return R.chegouRacao(vazio, { itens: [{ siloId: 's2', tipo: 'FR2', kg: 14000 }], niveis: { s2: { depois: { h1: h, h2: h } } } }, semLote, dia(5)).silos;
};

test('densidade só muda depois de 3 cargas do mesmo lado, pouco por vez, com desfazer', () => {
  let s = R.silosIniciais();
  s = carga(carga(s, 660), 660);
  assert.equal(s.densidade.FR2, 700);
  s = carga(s, 660);
  assert.equal(s.densidade.FR2, 680);
  assert.deepEqual(s.avisoDensidade, { tipo: 'FR2', de: 700, para: 680 });
  assert.equal(s.densidade.FR1, 700);
  assert.equal(R.desfazerDensidade(s, dia(6)).densidade.FR2, 700);
});

test('cargas de lados opostos não mudam; antes estimado conta pouco', () => {
  let s = R.silosIniciais();
  s = carga(carga(carga(carga(s, 660), 740), 660), 740);
  assert.equal(s.densidade.FR2, 700);
  let p = R.silosIniciais();
  for (let i = 0; i < 4; i++) p = carga(p, 650, false);
  assert.equal(p.densidade.FR2, 700);
  for (let i = 0; i < 6; i++) p = carga(p, 650, false);
  assert.ok(p.densidade.FR2 < 700);
});

test('passo da densidade é limitado a 20 kg/m³', () => {
  let s = R.silosIniciais();
  for (let i = 0; i < 3; i++) s = R.aprender(s, 'FR3', 800, 1);
  assert.equal(s.densidade.FR3, 720);
});

test('teste do balde desconta o recipiente', () => {
  perto(R.densidadeBalde(20, 14.5, 0.9), 680, 1e-9);
  assert.ok(Number.isNaN(R.densidadeBalde(20, 0.5, 0.9)));
});

// ---------- Previsão, faixa e agenda ----------
test('dura X dias usa a ração dos três silos', () => {
  const p = R.prever(cheios(), ctx, dia(20, 6));
  perto(p.diasTotal, p.totalKg / (20000 * 0.125), 1.5);
  assert.ok(p.aberto.inicio < p.aberto.fim);
  assert.equal(R.prever(cheios(), semLote, dia(20)).diasTotal, null);
});

test('texto da faixa: horas, amanhã e dias', () => {
  const agora = dia(20, 6);
  const em = (h) => new Date(agora.getTime() + h * 3600000);
  assert.equal(R.textoFaixa(agora, em(18), em(24)), 'seca entre 18 e 24 h');
  assert.equal(R.textoFaixa(agora, em(27), em(33)), 'seca amanhã de manhã');
  assert.match(R.textoFaixa(agora, em(56), em(70)), /^seca em 2 dias \(\S+ à tarde\)$/);
});

test('agenda: Google Agenda com dia, hora do começo e "conferir silo N"', () => {
  const url = new URL(R.linkAgenda('Silo 2', new Date(2026, 9, 5, 14, 30)));
  assert.equal(url.searchParams.get('text'), 'conferir silo 2');
  assert.equal(url.searchParams.get('dates'), '20261005T143000/20261005T150000');
});

// ---------- Guardar e backup ----------
test('estado com silos é válido; silos estragados vão para o lado sem levar os lotes', () => {
  const e = { ...estadoInicial(), silos: cheios() };
  assert.ok(ehEstadoValido(JSON.parse(JSON.stringify(e))));
  const limpo = separarDefeituosos({ ...e, silos: { lista: [] } });
  assert.ok(ehEstadoValido(limpo));
  assert.ok(limpo.silosComDefeito);
});

test('backup leva os silos, junta pelo mais novo e tem sempre o mesmo nome', () => {
  assert.equal(NOME_BACKUP, 'Porteira backup.txt');
  const e = { ...estadoInicial(), silos: cheios() };
  const lido = lerBackup(exportarBackup(e)).estado;
  assert.equal(juntar(estadoInicial(), lido).estado.silos.lista[1].m3, e.silos.lista[1].m3);
  const meu = { ...e, silos: { ...cheios(), atualizado: '2027-01-01T00:00:00.000Z' } };
  assert.equal(juntar(meu, lido).estado.silos, meu.silos);
});

test('celular novo mexido antes de trazer a cópia ainda recebe os silos dela', () => {
  const copia = { ...estadoInicial(), silos: cheios() };
  const novo = { ...estadoInicial(), silos: { ...R.silosIniciais(), atualizado: '2027-01-01T00:00:00.000Z' } };
  assert.equal(juntar(novo, copia).estado.silos, copia.silos);
});

test('só leitura de verdade marca "lido em"; mexer na densidade tira o desfazer da entrega', () => {
  const s = cheios();
  const lido = s.lista[1].lidoEm;
  assert.equal(R.consolidar(s, ctx, dia(22)).lista[1].lidoEm, lido);
  const { silos } = R.chegouRacao(s, { itens: [{ siloId: 's3', tipo: 'FR1', kg: 100 }] }, ctx, dia(22));
  assert.ok(silos.desfazer);
  assert.equal(R.guardarBalde(silos, { tipo: 'FR1' }, dia(22)).desfazer, null);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { problemasDoPrograma, linhaDoDia, minutosDeEscuro, trechosDeLuz, ehLuzValida } from '../js/luz.js';
import * as R from '../js/racao.js';
import * as A from '../js/andamento.js';
import { estadoInicial, ehEstadoValido, separarDefeituosos } from '../js/estado.js';
import { juntar, exportarBackup, lerBackup } from '../js/backup.js';

const perto = (a, b, folga) => assert.ok(Math.abs(a - b) <= folga, `${a} não está perto de ${b} (±${folga})`);
const dia = (n, h = 0, m = 0) => new Date(2026, 9, n, h, m);
const linha = (de, ate, apaga = '22:00', acende = '04:00', pct = 20) => ({ de, ate, pct, apaga, acende });
const lote = (extra = {}) => ({ aviarioId: 'a', dataAlojamento: '2026-10-01', pintos: 20000, linhagem: 'COBB', sexo: 'MISTO', mortes: {}, ...extra });
const cheio = (quando) => R.abrirSilo(R.registrarLeitura(R.silosIniciais(), 's2', 4, 4, { aberto: null }, quando), 's2', { aberto: null }, quando);
const kgS2 = (s) => R.kgDo(s, R.acharSilo(s, 's2'));

test('horas de escuro, passando ou não da meia-noite', () => {
  assert.equal(minutosDeEscuro(linha(1, 2, '22:00', '04:00')), 360);
  assert.equal(minutosDeEscuro(linha(1, 2, '01:00', '05:30')), 270);
  assert.equal(minutosDeEscuro(linha(1, 2, '', '')), 0);
  assert.equal(minutosDeEscuro(linha(1, 2, '05:00', '05:00')), 0);
  assert.deepEqual(trechosDeLuz(linha(1, 2, '22:00', '04:00')), [[240, 1320]]);
  assert.deepEqual(trechosDeLuz(linha(1, 2, '00:00', '06:00')), [[360, 1440]]);
});

test('aviso de sobreposição, de buraco e de falta até o fim do lote', () => {
  assert.deepEqual(problemasDoPrograma([linha(1, 7), linha(8, null)]), []);
  assert.deepEqual(problemasDoPrograma([]), []);
  assert.match(problemasDoPrograma([linha(1, 10), linha(8, null)])[0], /Duas linhas pegam os dias 8 a 10/);
  assert.match(problemasDoPrograma([linha(1, 7), linha(10, null)])[0], /Falta linha para os dias 8 a 9/);
  assert.match(problemasDoPrograma([linha(3, null)])[0], /os dias 1 a 2/);
  assert.match(problemasDoPrograma([linha(1, 35)])[0], /Falta do dia 36 em diante/);
  assert.match(problemasDoPrograma([linha(1, null), linha(5, 9)])[0], /Duas linhas pegam os dias 5 a 9/);
  // Linha dentro de outra não inventa buraco.
  assert.equal(problemasDoPrograma([linha(1, 20), linha(3, 4), linha(21, null)]).length, 1);
});

test('vale a linha do dia; na sobreposição, a que começa mais tarde; "até o fim" não acaba', () => {
  const p = [linha(1, 10, '23:00', '01:00'), linha(8, null)];
  assert.equal(linhaDoDia(p, 1).apaga, '23:00');
  assert.equal(linhaDoDia(p, 9).apaga, '22:00');
  assert.equal(linhaDoDia(p, 70).apaga, '22:00');
  assert.equal(linhaDoDia([linha(5, 9)], 4), null);
  assert.equal(ehLuzValida([linha(1, null, '22:00', '')]), false);
  assert.equal(ehLuzValida([linha(5, 3)]), false);
});

test('o silo para no escuro, desce mais depressa na luz e o consumo do dia é o mesmo', () => {
  const sem = { aberto: lote() };
  const com = { aberto: lote({ luz: [linha(1, null)] }) };
  // Dia inteiro: igual.
  perto(R.consumoEntre(com, dia(20), dia(21)), R.consumoEntre(sem, dia(20), dia(21)), 0.01);
  // Escuro: nada.
  assert.equal(R.consumoEntre(com, dia(20, 22), dia(21, 4)), 0);
  // Luz: o dia inteiro cabe em 18 h.
  perto(R.consumoEntre(com, dia(20, 4), dia(20, 10)), R.consumoEntre(sem, dia(20), dia(21)) / 3, 0.01);
  const s = cheio(dia(20, 21));
  const as22 = R.estimar(s, com, dia(20, 22));
  const as4 = R.estimar(s, com, dia(21, 4));
  perto(kgS2(as4), kgS2(as22), 0.01);
});

test('o silo nunca "seca" no escuro e a faixa pula o escuro', () => {
  const com = { aberto: lote({ luz: [linha(1, null)] }) };
  const porDia = R.consumoEntre(com, dia(20), dia(21));
  // Ração que dura exatamente até as 22 h: um grama a mais só acaba depois das 4 h.
  const quando = R.acabaEm(com, 1, porDia + 1, dia(20));
  assert.equal(quando.getDate(), 21);
  assert.ok(quando.getHours() >= 4);
});

test('mudar de linha muda o escuro no dia certo do lote (dia 1 = alojamento)', () => {
  const com = { aberto: lote({ luz: [linha(1, 7, '', ''), linha(8, null, '00:00', '06:00')] }) };
  assert.ok(R.consumoEntre(com, dia(7, 0), dia(7, 6)) > 0, 'dia 7 sem escuro');
  assert.equal(R.consumoEntre(com, dia(8, 0), dia(8, 6)), 0, 'dia 8 com escuro');
});

// ---------- Aves carregadas ----------
test('aves carregadas: o silo para de descer e o dia do lote congela', () => {
  const carregado = lote({ carregadoEm: dia(20, 12).toISOString() });
  const s = cheio(dia(20, 0));
  const depois = R.estimar(s, { aberto: carregado }, dia(25, 0));
  const naHora = R.estimar(s, { aberto: lote() }, dia(20, 12));
  perto(kgS2(depois), kgS2(naHora), 0.01);
  const p = R.prever(s, { aberto: carregado }, dia(25, 0));
  assert.equal(p.parado, true);
  assert.equal(p.aberto, null);
  assert.equal(A.situacaoAberto(carregado, '2026-10-25').dia, 20);
  assert.equal(A.situacaoAberto(carregado, '2026-10-25').pendentes.at(-1), '2026-10-20');
});

test('marcar o carregamento com hora passada devolve o que a conta já tinha descontado; desmarcar volta a descer', () => {
  const ctx = { aberto: lote() };
  const s = R.consolidar(cheio(dia(20, 0)), ctx, dia(21, 0));
  const volta = R.devolverDepoisDaCarga(s, ctx, dia(20, 12), dia(21, 0));
  perto(kgS2(volta), kgS2(R.estimar(cheio(dia(20, 0)), ctx, dia(20, 12))), 0.5);
  const lido = R.registrarLeitura(s, 's2', 2, 2, ctx, dia(21, 0));
  assert.equal(R.devolverDepoisDaCarga(lido, ctx, dia(20, 12), dia(21, 0)), lido, 'leitura de verdade não muda');
  assert.ok(kgS2(R.estimar(volta, ctx, dia(22, 0))) < kgS2(volta));
});

test('ao finalizar, a sobra fica parada no silo e o lote seguinte não come dela sozinho', () => {
  const carregado = { aberto: lote({ carregadoEm: dia(20, 3).toISOString() }) };
  const s = cheio(dia(19, 0));
  // Acerto lançado dias depois, com a data de carregamento ao meio-dia: vale a hora marcada.
  const fim = R.fecharConsumo(s, carregado, dia(20, 12), dia(28, 0));
  perto(kgS2(fim), kgS2(R.estimar(s, { aberto: lote() }, dia(20, 3))), 0.5);
  assert.equal(fim.aberto, null);
  const novo = { aberto: lote({ dataAlojamento: '2026-11-05' }) };
  assert.equal(kgS2(R.estimar(fim, novo, new Date(2026, 10, 30))), kgS2(fim));
  assert.equal(R.fecharConsumo(s, carregado, dia(20, 12), dia(28, 0), { soltar: false }).aberto, 's2');
});

test('ração que chega depois do carregamento é do próximo lote', () => {
  let e = A.iniciarLote(estadoInicial(), lote());
  e = A.registrarEntrega(e, { id: '1', data: '2026-10-05', kg: 1000 });
  e = A.marcarCarregamento(e, dia(20, 3).toISOString());
  e = A.registrarEntrega(e, { id: '2', data: '2026-10-25', kg: 5000 });
  assert.equal(A.entreguesKg(e.aberto), 1000);
  assert.equal(A.ehDoProximo(e.aberto, e.aberto.entregas[1]), true);
  assert.equal(A.entreguesKg(A.marcarCarregamento(e, null).aberto), 6000, 'desmarcou: volta a contar');
  assert.equal(A.anotacoesDoLote(e.aberto).carregadoEm, dia(20, 3).toISOString());
  assert.equal(A.marcarCarregamento(e, null).aberto.carregadoEm, undefined);
});

test('mudar a hora do carregamento não inventa ração, e leitura posterior vale', () => {
  const ctx = { aberto: lote() };
  const base = R.consolidar(cheio(dia(20, 0)), { aberto: lote({ carregadoEm: dia(20, 20).toISOString() }) }, dia(21, 10));
  // Já havia marca às 20 h: nada depois dela foi descontado.
  assert.equal(R.devolverDepoisDaCarga(base, ctx, dia(20, 20), dia(21, 11), dia(20, 20)), base);
  assert.equal(R.devolverDepoisDaCarga(base, ctx, dia(20, 22), dia(21, 11), dia(20, 20)), base);
  const lido = R.registrarLeitura(cheio(dia(20, 0)), 's2', 3, 3, ctx, dia(21, 7));
  const mexido = R.consolidar(lido, ctx, dia(21, 10));
  perto(kgS2(R.devolverDepoisDaCarga(mexido, ctx, dia(20, 22), dia(21, 11))), kgS2(lido), 0.5);
});

// ---------- Lembrete ----------
const hm = (d) => `${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
test('lembrete: fora do sono fica no começo da faixa; dentro, vai para as 22 h de antes', () => {
  const h = (d, sono) => hm(R.horaDoLembrete(d, sono));
  assert.equal(h(dia(10, 9, 30)), '10 9:30');
  assert.equal(h(dia(10, 6, 0)), '10 6:00', 'na hora de acordar já não é sono');
  assert.equal(h(dia(10, 23, 30)), '10 23:30');
  assert.equal(h(dia(10, 0, 0)), '9 22:00');
  assert.equal(h(dia(10, 3, 0)), '9 22:00');
  const sono = { inicio: '23:00', fim: '05:00' };
  assert.equal(h(dia(10, 23, 30), sono), '10 22:00');
  assert.equal(h(dia(10, 2, 0), sono), '9 22:00');
  assert.equal(h(dia(10, 2, 0), { inicio: '21:00', fim: '05:00' }), '9 21:00', 'deita antes das 22 h');
  assert.equal(h(dia(10, 2, 0), { inicio: '00:00', fim: '00:00' }), '10 2:00');
});

test('lembrete: a faixa que começa tarde e entra no sono vai para as 22 h', () => {
  const h = (ini, fim) => hm(R.horaDoLembrete(ini, undefined, null, fim));
  assert.equal(h(dia(10, 23, 40), dia(11, 5)), '10 22:00');
  assert.equal(h(dia(10, 20), dia(11, 2)), '10 20:00', 'começa antes das 22 h: fica no começo');
  assert.equal(h(dia(10, 8), dia(10, 14)), '10 8:00');
  assert.equal(h(dia(10, 3), dia(10, 9)), '9 22:00');
});

test('lembrete que já passaria da hora vai para daqui a pouco', () => {
  assert.equal(hm(R.horaDoLembrete(dia(10, 3), undefined, dia(9, 23, 0))), '9 23:10');
});

// ---------- Guardar ----------
test('luz e sono entram no estado e no backup; estragados são descartados sem levar o resto', () => {
  const e = A.iniciarLote({ ...estadoInicial(), luz: [linha(1, null)], sono: { inicio: '23:00', fim: '05:00' } }, lote({ luz: [linha(1, null)] }));
  assert.ok(ehEstadoValido(e));
  const volta = lerBackup(exportarBackup(e)).estado;
  assert.deepEqual(volta.luz, e.luz);
  const novoCelular = juntar(estadoInicial(), volta).estado;
  assert.deepEqual(novoCelular.luz, e.luz);
  assert.deepEqual(novoCelular.sono, e.sono);
  assert.deepEqual(novoCelular.aberto.luz, e.aberto.luz);
  const ruim = separarDefeituosos({ ...e, luz: [{ de: 'x' }], sono: 5, aberto: { ...e.aberto, luz: 'abc', carregadoEm: 'ontem' } });
  assert.ok(ehEstadoValido(ruim));
  assert.equal(ruim.luz, undefined);
  assert.equal(ruim.aberto.pintos, 20000);
  assert.equal(ruim.aberto.luz, undefined);
  assert.equal(ruim.aberto.carregadoEm, undefined);
});

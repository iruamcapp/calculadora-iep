import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  estadoInicial, adicionarAviario, carregar, carregarComAviso, salvar, salvarLote, CHAVE,
} from '../js/estado.js';
import { lerBackup, juntar, resolverConflitos, exportarBackup, diasDesde } from '../js/backup.js';
import { iniciarLote, registrarMortes, situacaoAberto, compararComAcerto, fechaOAberto } from '../js/andamento.js';
import { avisosRascunho, numerosForaDoNormal, indicadores } from '../js/lancamento.js';
import { resumo, ranking, valorDe } from '../js/estatisticas.js';
import { compararComMedia } from '../js/classificacao.js';
import { converterPontoDigitado, mascaraMilhar, lerNumero } from '../js/numeros.js';
import { rascunhoExemplo, lotesExemplo, loteExemplo } from './dados.js';

const storage = (inicial = {}) => {
  const dados = { ...inicial };
  return { dados, getItem: (k) => dados[k] ?? null, setItem: (k, v) => { dados[k] = String(v); } };
};
const comLotes = (lotes) => ({ ...estadoInicial(), aviarios: [{ id: 'a1', nome: 'Aviário 1' }], lotes });

test('salvar diz se deu certo', () => {
  assert.equal(salvar(storage(), estadoInicial()), true);
  assert.equal(salvar({ setItem() { throw new Error('cheio'); } }, estadoInicial()), false);
});

test('lote com defeito fica separado e os outros continuam', () => {
  const s = storage();
  const ruim = { ...lotesExemplo[1], pintos: null };
  s.setItem(CHAVE, JSON.stringify(comLotes([lotesExemplo[0], ruim])));
  const e = carregar(s);
  assert.equal(e.lotes.length, 1);
  assert.deepEqual(e.defeituosos, [ruim]);
  salvar(s, e);
  assert.equal(carregar(s).defeituosos.length, 1);
});

test('dados ilegíveis: avisa e guarda cópia; sem espaço para a cópia, bloqueia a gravação', () => {
  const s = storage({ [CHAVE]: '{quebrado' });
  const r = carregarComAviso(s);
  assert.equal(r.problema, 'ilegivel');
  assert.equal(r.podeGravar, true);
  assert.ok(Object.values(s.dados).includes('{quebrado') && s.dados[`${CHAVE}-recuperar`] === '{quebrado');
  const cheio = { getItem: (k) => (k === CHAVE ? '{quebrado' : null), setItem() { throw new Error('cheio'); } };
  assert.equal(carregarComAviso(cheio).podeGravar, false);
});

test('não escreve por cima de uma cópia de recuperação antiga', () => {
  const s = storage({ [CHAVE]: '{novo', [`${CHAVE}-recuperar`]: '{antigo' });
  carregarComAviso(s);
  assert.equal(s.dados[`${CHAVE}-recuperar`], '{antigo');
  assert.ok(Object.values(s.dados).filter((v) => v === '{novo').length === 2);
});

test('editar lote que veio do acerto mantém a marca', () => {
  const l = { ...lotesExemplo[0], origem: 'acerto', anotado: { mortes: 3 } };
  const e = salvarLote(comLotes([l]), { ...lotesExemplo[0], origem: 'manual' });
  assert.equal(e.lotes[0].origem, 'acerto');
  assert.deepEqual(e.lotes[0].anotado, { mortes: 3 });
});

test('backup junta: igual é ignorado, novo entra, diferente vira pergunta', () => {
  const atual = comLotes([lotesExemplo[0], lotesExemplo[1]]);
  const arquivo = {
    ...comLotes([]),
    aviarios: [{ id: 'outro', nome: 'aviário 1' }],
    lotes: [
      { ...lotesExemplo[0], id: 'z1', aviarioId: 'outro', lancadoEm: '2030-01-01T00:00:00Z' },
      { ...lotesExemplo[1], id: 'z2', aviarioId: 'outro', valorRecebido: 1 },
      { ...lotesExemplo[2], aviarioId: 'outro' },
    ],
  };
  const r = juntar(atual, arquivo);
  assert.equal(r.iguais, 1);
  assert.equal(r.novos, 1);
  assert.equal(r.conflitos.length, 1);
  assert.equal(r.estado.lotes.length, 3);
  assert.ok(r.estado.lotes.every((l) => l.aviarioId === 'a1'));
  assert.equal(resolverConflitos(r.estado, r.conflitos, ['celular']).lotes[1].valorRecebido, atual.lotes[1].valorRecebido);
  const trocado = resolverConflitos(r.estado, r.conflitos, ['arquivo']);
  assert.equal(trocado.lotes.length, 3);
  assert.equal(trocado.lotes[1].valorRecebido, 1);
});

test('backup com lote com defeito: o resto entra e conta o que ficou de fora', () => {
  const texto = exportarBackup(comLotes([lotesExemplo[0], {}]));
  const r = lerBackup(texto);
  assert.equal(r.estado.lotes.length, 1);
  assert.equal(r.deFora, 1);
  assert.throws(() => lerBackup('abc'));
});

test('dias desde o último backup', () => {
  assert.equal(diasDesde(null, new Date(2026, 11, 30)), null);
  assert.equal(diasDesde(new Date(2026, 11, 20, 23).toISOString(), new Date(2026, 11, 30, 1)), 10);
});

test('lote em andamento: mortes por dia e pendentes', () => {
  let e = iniciarLote(comLotes([]), { aviarioId: 'a1', dataAlojamento: '2026-03-01', pintos: 40000 });
  e = registrarMortes(e, { '2026-03-01': '10', '2026-03-03': '0', '2026-03-02': '' });
  const s = situacaoAberto(e.aberto, '2026-03-04');
  assert.equal(s.dia, 4);
  assert.equal(s.mortes, 10);
  assert.deepEqual(s.pendentes, ['2026-03-02', '2026-03-04']);
  assert.equal(s.dias.length, 4);
  e = registrarMortes(e, { '2026-03-01': '' });
  assert.equal(situacaoAberto(e.aberto, '2026-03-04').mortes, 0);
});

test('acerto contra o lote aberto', () => {
  const aberto = { aviarioId: 'a1', dataAlojamento: '2024-03-05', pintos: 39000, mortes: { '2024-03-05': 500 } };
  const avisos = compararComAcerto(aberto, rascunhoExemplo);
  assert.ok(avisos.some((a) => /500/.test(a) && /1\.200/.test(a)));
  assert.ok(avisos.some((a) => /alojamento/i.test(a)));
  assert.ok(avisos.some((a) => /aves/i.test(a)));
  assert.equal(fechaOAberto(aberto, { ...rascunhoExemplo, aviarioId: 'a1' }), true);
  assert.equal(fechaOAberto(aberto, { ...rascunhoExemplo, aviarioId: 'a1', dataCarregamento: '2023-10-01' }), false);
  assert.equal(fechaOAberto(aberto, { ...rascunhoExemplo, aviarioId: 'a2' }), false);
});

test('ponto digitado como decimal vira vírgula', () => {
  assert.equal(mascaraMilhar('64633.75', 2), '64.633,75');
  assert.equal(mascaraMilhar('1.234', 2), '1.234');
  assert.equal(mascaraMilhar('1.23', 2), '123'); // apagando um dígito de 1.234
  assert.equal(converterPontoDigitado('64.633.', 7, 'insertText', '.'), '64.633,');
  assert.equal(converterPontoDigitado('64633.75', 8, 'insertFromPaste', null), '64633,75');
  assert.equal(converterPontoDigitado('64.633', 6, 'insertFromPaste', null), '64.633');
  assert.equal(lerNumero('64633.75'), lerNumero('64.633,75'));
});

test('número muito fora do normal é avisado', () => {
  const r = { ...rascunhoExemplo, valorRecebido: '6.000.050' };
  assert.equal(numerosForaDoNormal(r, lotesExemplo).length, 1);
  assert.equal(numerosForaDoNormal(rascunhoExemplo, lotesExemplo).length, 0);
});

test('ração trocada gera aviso', () => {
  const certo = { ...rascunhoExemplo, iepAurora: '495' };
  assert.deepEqual(avisosRascunho(certo, lotesExemplo), []);
  assert.ok(avisosRascunho({ ...certo, racaoKg: '156.600' }, lotesExemplo).length >= 1);
});

test('IEP oficial é o da Aurora; sem ele não entra em média nem ranking', () => {
  assert.equal(valorDe(lotesExemplo[2], 'iep'), null);
  assert.equal(resumo(lotesExemplo).iepMedio, (480 + 540 + 500 + 450) / 4);
  assert.ok(!ranking(lotesExemplo, 'iep').includes(lotesExemplo[2]));
  assert.equal(indicadores(loteExemplo(9, { carregamento: '2026-01-01', iep: '' })).iepCalculado, true);
});

test('comparação com a média', () => {
  assert.equal(compararComMedia(520, 500).nivel, 'acima');
  assert.equal(compararComMedia(505, 500).nivel, 'na');
  assert.equal(compararComMedia(470, 500).nivel, 'abaixo');
});

test('adicionar aviário segue funcionando com os campos novos', () => {
  const e = adicionarAviario({ ...estadoInicial(), ultimoBackup: '2026-01-01T00:00:00Z' }, 'B');
  const s = storage();
  salvar(s, e);
  assert.equal(carregar(s).ultimoBackup, '2026-01-01T00:00:00Z');
});

test('cópia antiga não reabre lote já finalizado; dias anotados se somam', () => {
  const aberto = { aviarioId: 'a1', dataAlojamento: '2025-01-01', pintos: 100, mortes: { '2025-01-01': 1 } };
  const arquivo = { ...comLotes([]), aberto };
  assert.equal(juntar(comLotes([lotesExemplo[0]]), arquivo).estado.aberto, null);
  const meu = { ...comLotes([]), aberto: { ...aberto, mortes: { '2025-01-02': 2 } } };
  assert.deepEqual(juntar(meu, arquivo).estado.aberto.mortes, { '2025-01-01': 1, '2025-01-02': 2 });
});

test('lote em andamento estragado não esvazia a lista', () => {
  const s = storage({ [CHAVE]: JSON.stringify({ ...comLotes([lotesExemplo[0]]), aberto: { pintos: 'x' } }) });
  assert.equal(carregar(s).lotes.length, 1);
});

test('importar o mesmo backup duas vezes não duplica nada', () => {
  const um = juntar(comLotes([]), comLotes(lotesExemplo));
  const dois = juntar(um.estado, comLotes(lotesExemplo));
  assert.deepEqual([um.novos, dois.novos, dois.iguais, dois.conflitos.length, dois.estado.lotes.length], [5, 0, 5, 0, 5]);
});

test('duas janelas: aplicar a mudança sobre o que está guardado não perde o lote da outra', () => {
  const s = storage();
  salvar(s, comLotes([]));
  const janelaA = salvarLote(carregar(s), lotesExemplo[0]);
  salvar(s, janelaA);
  const janelaB = salvarLote(carregar(s), lotesExemplo[1]); // relê antes de salvar
  salvar(s, janelaB);
  assert.equal(carregar(s).lotes.length, 2);
});

test('muitos lotes (500): guardar, ler, juntar e resumir continuam rápidos', () => {
  const muitos = Array.from({ length: 500 }, (_, i) => ({ ...lotesExemplo[0], id: `m${i}`, numero: i + 1 }));
  const s = storage();
  const inicio = performance.now();
  salvar(s, comLotes(muitos));
  const e = carregar(s);
  resumo(e.lotes); ranking(e.lotes, 'iep'); juntar(e, comLotes(muitos));
  assert.ok(performance.now() - inicio < 1000);
});

test('entradas estranhas não quebram a leitura de números', () => {
  for (const t of ['', '.', ',', '..', '1.2.3', 'abc', 'R$', '-5', '1e9', '999999999999', null, undefined]) {
    assert.doesNotThrow(() => { lerNumero(t); mascaraMilhar(t, 2); mascaraMilhar(t, 0); }, String(t));
  }
});

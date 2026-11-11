import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exportarBackup, importarBackup, nomeArquivoBackup } from '../js/backup.js';
import { estadoInicial, salvarLote } from '../js/estado.js';
import { rascunhoParaLote } from '../js/lancamento.js';
import { rascunhoExemplo, estadoV1Exemplo } from './dados.js';

const MSG = 'Este arquivo não é um backup válido do app de IEP.';

test('exporta v2 e importa de volta', () => {
  const e0 = estadoInicial();
  const l = rascunhoParaLote({ ...rascunhoExemplo, aviarioId: e0.aviarios[0].id }, { id: 'x', origem: 'manual', lancadoEm: '2024-04-20T10:00:00.000Z' });
  const e = salvarLote(e0, l);
  assert.equal(JSON.parse(exportarBackup(e)).versao, 2);
  assert.deepEqual(importarBackup(exportarBackup(e)), e);
});

test('importa backup v1 antigo migrando', () => {
  const texto = JSON.stringify({ app: 'iep', versao: 1, exportadoEm: '2026-03-01T00:00:00.000Z', estado: estadoV1Exemplo() });
  const e = importarBackup(texto);
  assert.equal(e.versao, 2);
  assert.equal(e.lotes.length, 2);
});

test('arquivo inválido é recusado com mensagem clara', () => {
  const quebrado = JSON.parse(exportarBackup(estadoInicial()));
  quebrado.estado.lotes = 'x';
  const loteVazio = JSON.parse(exportarBackup(estadoInicial()));
  loteVazio.estado.lotes = [{}];
  const v1Quebrado = { app: 'iep', estado: { ...estadoV1Exemplo(), historico: [{}] } };
  const casos = ['abc', '{}', '{"app":"outro"}', 'null', quebrado, loteVazio, v1Quebrado].map((c) => (typeof c === 'string' ? c : JSON.stringify(c)));
  for (const texto of casos) {
    assert.throws(() => importarBackup(texto), { message: MSG }, texto);
  }
});

test('nome do arquivo leva a data', () => {
  assert.equal(nomeArquivoBackup(new Date(2026, 10, 11)), 'backup-iep-2026-11-11.json');
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exportarBackup, importarBackup, nomeArquivoBackup } from '../js/backup.js';
import { estadoInicial, atualizarLote, finalizarLote } from '../js/estado.js';
import { ref } from './dados.js';

const MSG = 'Este arquivo não é um backup válido do app de IEP.';

test('exportar e importar devolve o mesmo estado', () => {
  const e0 = estadoInicial();
  const id = e0.aviarios[0].id;
  const e = finalizarLote(atualizarLote(e0, id, ref), id, '2026-11-11T10:00:00.000Z');
  assert.deepEqual(importarBackup(exportarBackup(e)), e);
});

test('arquivo inválido é recusado com mensagem clara', () => {
  const quebrado = JSON.parse(exportarBackup(estadoInicial()));
  quebrado.estado.historico = 'x';
  const itemVazio = JSON.parse(exportarBackup(estadoInicial()));
  itemVazio.estado.historico = [{}];
  const loteSemRacao = JSON.parse(exportarBackup(estadoInicial()));
  delete Object.values(loteSemRacao.estado.lotes)[0].racao;
  const casos = ['abc', '{}', '{"app":"outro"}', 'null', quebrado, itemVazio, loteSemRacao].map((c) => (typeof c === 'string' ? c : JSON.stringify(c)));
  for (const texto of casos) {
    assert.throws(() => importarBackup(texto), { message: MSG }, texto);
  }
});

test('nome do arquivo leva a data', () => {
  assert.equal(nomeArquivoBackup(new Date(2026, 10, 11)), 'backup-iep-2026-11-11.json');
});

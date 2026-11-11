// Cópia de segurança: exporta o estado inteiro num arquivo JSON e importa de volta.
// Aceita também cópias da versão 1 (calculadora antiga), que passam pela migração.
import { ehEstadoValido, ehEstadoV1Valido, migrarV1 } from './estado.js';

const ERRO = 'Este arquivo não é um backup válido do app de IEP.';

export function exportarBackup(estado) {
  return JSON.stringify({ app: 'iep', versao: 2, exportadoEm: new Date().toISOString(), estado }, null, 2);
}

export function importarBackup(texto) {
  let dados;
  try { dados = JSON.parse(texto); } catch { throw new Error(ERRO); }
  if (dados?.app !== 'iep') throw new Error(ERRO);
  if (ehEstadoValido(dados.estado)) return dados.estado;
  if (ehEstadoV1Valido(dados.estado)) return migrarV1(dados.estado);
  throw new Error(ERRO);
}

export function nomeArquivoBackup(data) {
  const dois = (n) => String(n).padStart(2, '0');
  return `backup-iep-${data.getFullYear()}-${dois(data.getMonth() + 1)}-${dois(data.getDate())}.json`;
}

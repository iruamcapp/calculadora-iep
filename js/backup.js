// Cópia de segurança: exporta o estado inteiro num arquivo JSON e importa de volta.
import { ehEstadoValido } from './estado.js';

const ERRO = 'Este arquivo não é um backup válido do app de IEP.';

export function exportarBackup(estado) {
  return JSON.stringify({ app: 'iep', versao: 1, exportadoEm: new Date().toISOString(), estado }, null, 2);
}

export function importarBackup(texto) {
  let dados;
  try { dados = JSON.parse(texto); } catch { throw new Error(ERRO); }
  if (dados?.app !== 'iep' || !ehEstadoValido(dados.estado)) throw new Error(ERRO);
  return dados.estado;
}

export function nomeArquivoBackup(data) {
  const dois = (n) => String(n).padStart(2, '0');
  return `backup-iep-${data.getFullYear()}-${dois(data.getMonth() + 1)}-${dois(data.getDate())}.json`;
}

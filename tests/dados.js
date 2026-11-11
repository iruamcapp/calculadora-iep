// Lote de referência usado nos testes: IEP ≈ 392,28 (Bom).
import { loteVazio } from '../js/calculo.js';

export const ref = {
  ...loteVazio(),
  numero: '12',
  alojadas: '20000',
  mortasDescartadas: '700',
  pesoDigitos: '2902',
  idade: '42',
  racao: {
    modo: 'entregas',
    entregas: [{ id: 'a', kg: '60.000', data: '' }, { id: 'b', kg: '40.000', data: '2026-10-01' }],
    sobra: '4.800',
    total: '',
  },
};

// Lançamento de exemplo (números inventados): mortalidade 3 %, conversão 1,5, IEP do app 485.
export const rascunhoExemplo = {
  aviarioId: 'av1',
  numero: '1',
  dataAlojamento: '2024-03-01',
  dataCarregamento: '2024-04-10',
  pintos: '40.000',
  entregues: '38.800',
  pesoDigitos: '3000',
  racaoKg: '174.600',
  valorRecebido: 'R$ 60.000,50',
  idade: '40',
  idadeEditada: false,
  iepAurora: '495',
  linhagem: 'ROSS',
  sexo: 'MACHO',
  caAjustada: '',
  mortalidadeAjustada: '',
  condenacaoTotalPct: '',
  condenacaoParcialPct: '',
  pesoBrutoKg: '',
  valorPorAve: '',
  precoKgBonif: '',
  trocaCama: '',
  observacoes: '',
};

// Estado salvo pela versão 1 do app (calculadora antiga), com 2 aviários e 2 lotes finalizados.
import { calcularLote } from '../js/calculo.js';
import { classificar, LIMITES_PADRAO } from '../js/classificacao.js';

export function estadoV1Exemplo() {
  const resultado = calcularLote(ref);
  const item = (id, aviarioId, numero, finalizadoEm) => ({
    id, aviarioId, finalizadoEm, lote: { ...ref, numero }, resultado, classificacao: classificar(resultado.iep, LIMITES_PADRAO),
  });
  return {
    versao: 1,
    aviarios: [{ id: 'a1', nome: 'Aviário 1' }, { id: 'a2', nome: 'Aviário 2' }],
    lotes: { a1: { ...ref }, a2: loteVazio() },
    historico: [item('h1', 'a1', '12', '2026-01-10T10:00:00.000Z'), item('h2', 'a2', 'L3', '2026-02-10T10:00:00.000Z')],
    limites: { excelente: 420, bom: 380, medio: 330 },
    prefs: { aviarioLote: 'a1', aviarioHistorico: 'a2' },
  };
}

// 5 lotes inventados em 2 anos: o 3 foi alojado em 2025 e carregado em 2026; o 3 não tem IEP da Aurora;
// o 4 não tem valor recebido (veio da calculadora antiga).
import { rascunhoParaLote } from '../js/lancamento.js';

export function loteExemplo(numero, { aviarioId = 'a1', alojamento = '2025-01-01', carregamento, valor = '50.000', iep = '480', racao = '174.600', entregues = '38.800' } = {}) {
  return rascunhoParaLote(
    { ...rascunhoExemplo, aviarioId, numero: String(numero), dataAlojamento: alojamento, dataCarregamento: carregamento, valorRecebido: valor, iepAurora: iep, racaoKg: racao, entregues },
    { id: `${aviarioId}-${numero}`, origem: 'manual', lancadoEm: `${carregamento}T12:00:00.000Z` },
  );
}

export const lotesExemplo = [
  loteExemplo(1, { carregamento: '2025-02-10', valor: '50.000', iep: '480' }),
  loteExemplo(2, { carregamento: '2025-06-10', valor: '70.000', iep: '540', racao: '168.780' }),
  loteExemplo(3, { alojamento: '2025-12-03', carregamento: '2026-01-15', valor: '60.000', iep: '' }),
  { ...loteExemplo(4, { carregamento: '2026-03-01', iep: '500' }), valorRecebido: null },
  loteExemplo(5, { carregamento: '2026-05-01', valor: '40.000', iep: '450', racao: '180.000' }),
];

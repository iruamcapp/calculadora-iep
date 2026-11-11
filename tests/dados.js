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

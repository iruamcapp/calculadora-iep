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

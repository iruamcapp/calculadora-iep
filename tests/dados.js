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

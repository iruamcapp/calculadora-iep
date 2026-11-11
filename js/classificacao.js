// Classificação do IEP pelos limites que o produtor escolhe.

export const LIMITES_PADRAO = Object.freeze({ excelente: 400, bom: 350, medio: 300 });

const NIVEIS = [
  { nivel: 'excelente', nome: 'Excelente' },
  { nivel: 'bom', nome: 'Bom' },
  { nivel: 'medio', nome: 'Médio' },
];

export function classificar(iep, limites) {
  const achado = NIVEIS.find(({ nivel }) => iep >= limites[nivel]);
  return achado ? { ...achado } : { nivel: 'ruim', nome: 'Ruim' };
}

export function validarLimites(limites) {
  const { excelente, bom, medio } = limites ?? {};
  const ok = [excelente, bom, medio].every((n) => Number.isFinite(n) && n > 0) && excelente > bom && bom > medio;
  return ok ? '' : 'Os limites precisam estar em ordem: Excelente maior que Bom, e Bom maior que Médio, todos maiores que zero.';
}

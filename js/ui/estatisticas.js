// Aba Estatísticas: resumo, gráficos, ano contra ano, ranking e comparação.
import { el } from './comum.js';

export function desenhar(container) {
  container.replaceChildren(
    el('h1', {}, 'Estatísticas'),
    el('p', { class: 'card vazio' }, 'Lance pelo menos 2 lotes para ver as estatísticas.'),
  );
}

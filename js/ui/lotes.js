// Aba Lotes: lista dos lotes lançados, aviso de lote faltando e lançamento.
import { el } from './comum.js';

export function desenhar(container) {
  container.replaceChildren(
    el('h1', {}, 'Lotes'),
    el('p', { class: 'card vazio' }, 'Nenhum lote lançado ainda.'),
  );
}

// Aba Histórico: lotes finalizados, por aviário ou todos.
import { el, campo, confirmar, kg, dataBR, diaLocal, blocoIep, indices } from './comum.js';
import { listarHistorico, excluirDoHistorico } from '../estado.js';
import { formatar, lerNumero } from '../numeros.js';

export function desenhar(container, app) {
  const { estado } = app;
  const pref = estado.prefs.aviarioHistorico;
  const filtro = estado.aviarios.some((a) => a.id === pref) ? pref : 'todos';
  const nomeAviario = (id) => estado.aviarios.find((a) => a.id === id)?.nome ?? '—';
  const lotes = listarHistorico(estado, filtro);

  container.replaceChildren(
    el('h1', {}, 'Histórico'),
    el('section', { class: 'card' },
      campo('Aviário', el('select', {
        id: 'c-filtro',
        onchange: (e) => app.alterar((s) => ({ ...s, prefs: { ...s.prefs, aviarioHistorico: e.target.value } })),
      },
      el('option', { value: 'todos', selected: filtro === 'todos' }, 'Todos os aviários'),
      estado.aviarios.map((a) => el('option', { value: a.id, selected: a.id === filtro }, a.nome))))),
    lotes.length
      ? el('ul', { class: 'historico' }, lotes.map((h) => el('li', {}, item(h))))
      : el('p', { class: 'card vazio' }, 'Nenhum lote finalizado ainda.'),
  );

  function item(h) {
    const { lote, resultado: r, classificacao: c } = h;
    const nomeLote = lote.numero.trim() ? `Lote ${lote.numero.trim()}` : 'Lote sem número';
    const { modo, entregas, sobra } = lote.racao;

    const linhas = [
      ['Finalizado em', diaLocal(h.finalizadoEm)],
      ['Alojamento', dataBR(lote.dataAlojamento) || '—'],
      ['Aves alojadas', formatar(r.alojadas, 0)],
      ['Aves mortas e descartadas', formatar(r.alojadas - r.entregues, 0)],
      ['Idade média de abate', `${formatar(lerNumero(lote.idade), 0)} dias`],
      ['Peso total', kg(Math.round(r.pesoTotal))],
    ];
    if (modo === 'entregas') {
      entregas.forEach((e, i) => linhas.push([`Entrega ${i + 1}${e.data ? ` (${dataBR(e.data)})` : ''}`, kg(lerNumero(e.kg))]));
      if (sobra.trim()) linhas.push(['Sobra', kg(lerNumero(sobra))]);
    }
    linhas.push(['Ração consumida', kg(r.consumo)]);

    return el('details', {},
      el('summary', {},
        el('div', { class: 'titulo' },
          el('strong', {}, `${nomeAviario(h.aviarioId)} · ${nomeLote}`),
          el('span', {}, diaLocal(h.finalizadoEm))),
        el('div', { class: 'nota' },
          el('b', { class: `n-${c.nivel}` }, formatar(r.iep, 0)),
          el('span', { class: `selo mini n-${c.nivel}` }, c.nome))),
      el('div', { class: 'corpo' },
        blocoIep(r.iep, c),
        el('dl', { class: 'dados' }, linhas.map(([k, v]) => [el('dt', {}, k), el('dd', {}, v)])),
        indices(r),
        el('button', {
          type: 'button', class: 'perigo largo', style: 'margin-top:14px',
          onclick: () => {
            if (!confirmar('Excluir este lote do histórico? Isso não pode ser desfeito.')) return;
            app.alterar((e) => excluirDoHistorico(e, h.id));
            app.avisar('Lote excluído.');
          },
        }, 'Excluir lote')));
  }
}

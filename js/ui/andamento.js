// Lote em andamento, dentro da aba Lotes: cartão, iniciar, mortalidade por dia e finalizar.
import { el, campo, confirmar, dataBR, formatarEnquantoDigita } from './comum.js';
import { iniciarLote, encerrarAberto, registrarMortes, situacaoAberto } from '../andamento.js';
import { lerValor } from '../lancamento.js';
import { formatar } from '../numeros.js';

let tela = null; // 'iniciar' | 'mortes' | 'finalizar'
export const telaAndamento = () => tela;
export const fecharTelaAndamento = () => { tela = null; };

export function hojeISO(agora = new Date()) {
  const dois = (n) => String(n).padStart(2, '0');
  return `${agora.getFullYear()}-${dois(agora.getMonth() + 1)}-${dois(agora.getDate())}`;
}

export function cartaoAndamento(app) {
  const { aberto, aviarios } = app.estado;
  const abrir = (qual) => () => { tela = qual; app.irPara('lotes'); };
  if (!aberto) return el('button', { type: 'button', class: 'largo iniciar-lote', onclick: abrir('iniciar') }, 'Iniciar novo lote');
  const s = situacaoAberto(aberto, hojeISO());
  const nome = aviarios.find((a) => a.id === aberto.aviarioId)?.nome ?? '';
  return el('section', { class: 'card andamento' },
    el('h2', {}, `Lote em andamento${aviarios.length > 1 ? `, ${nome}` : ''}`),
    el('p', { class: 'dica' }, `Alojado em ${dataBR(aberto.dataAlojamento)}, ${formatar(aberto.pintos, 0)} aves. Hoje é o dia ${s.dia}.`),
    el('p', { class: 'mortes' }, el('strong', {}, formatar(s.mortes, 0)), ` mortes anotadas (${formatar(s.pct, 2)} %)`),
    s.pendentes.length ? el('p', { class: 'pendente' }, `${s.pendentes.length} ${s.pendentes.length === 1 ? 'dia pendente' : 'dias pendentes'}`) : null,
    el('button', { type: 'button', class: 'primario largo', onclick: abrir('mortes') }, 'Anotar mortalidade'),
    el('div', { class: 'botoes' },
      el('button', { type: 'button', onclick: abrir('finalizar') }, 'Finalizar lote atual'),
      el('button', { type: 'button', onclick: abrir('iniciar') }, 'Corrigir dados')));
}

/** `importar()` abre o seletor de acertos; `lancar()` abre o formulário para fechar o lote. */
export function desenharAndamento(container, app, { importar, lancar }) {
  const sair = () => { tela = null; app.irPara('lotes'); };
  const topo = (titulo) => el('div', { class: 'topo' }, el('h1', {}, titulo),
    el('button', { type: 'button', class: 'pequeno', onclick: sair }, 'Voltar'));
  const { aberto } = app.estado;
  if (tela === 'iniciar') return desenharInicio(container, app, topo, sair);
  if (!aberto) { sair(); return; }
  if (tela === 'mortes') return desenharMortes(container, app, topo, sair);

  const s = situacaoAberto(aberto, hojeISO());
  container.replaceChildren(topo('Finalizar lote'),
    el('section', { class: 'card' },
      s.pendentes.length
        ? el('p', { class: 'pendente', role: 'alert' }, `Atenção: ${s.pendentes.length} ${s.pendentes.length === 1 ? 'dia está' : 'dias estão'} sem mortalidade anotada. Dá para finalizar assim mesmo.`)
        : null,
      el('p', {}, 'Mande o acerto da Aurora. O app compara com o que você anotou e põe o lote na lista. O acerto é o número oficial.'),
      el('button', { type: 'button', class: 'primario largo', onclick: importar }, 'Mandar o acerto'),
      el('button', { type: 'button', class: 'largo', onclick: lancar }, 'Digitar o acerto à mão'),
      s.pendentes.length ? el('button', { type: 'button', class: 'largo', onclick: () => { tela = 'mortes'; app.irPara('lotes'); } }, 'Preencher os dias pendentes') : null));
}

function desenharInicio(container, app, topo, sair) {
  const { aberto, aviarios } = app.estado;
  const data = el('input', { type: 'date', id: 'i-data', value: aberto?.dataAlojamento ?? hojeISO() });
  const aves = el('input', {
    type: 'text', id: 'i-aves', inputmode: 'numeric', autocomplete: 'off', placeholder: 'Ex.: 39.000',
    value: aberto ? formatar(aberto.pintos, 0) : '', oninput: (e) => formatarEnquantoDigita(e.target, 0, e),
  });
  const aviario = el('select', { id: 'i-aviario' }, aviarios.map((a) => el('option', { value: a.id, selected: a.id === aberto?.aviarioId }, a.nome)));
  const erro = el('p', { class: 'erro', role: 'alert' });
  container.replaceChildren(topo(aberto ? 'Corrigir dados do lote' : 'Iniciar novo lote'),
    el('section', { class: 'card' },
      campo('Data do alojamento', data), campo('Aves alojadas', aves), campo('Aviário', aviario), erro,
      el('button', {
        type: 'button', class: 'primario largo',
        onclick: () => {
          const pintos = lerValor(aves.value);
          if (!data.value || data.value > hojeISO()) { erro.textContent = 'Escolha a data do alojamento (não pode ser no futuro).'; return; }
          if (!(Number.isInteger(pintos) && pintos > 0)) { erro.textContent = 'Digite quantas aves foram alojadas.'; return; }
          app.alterar((e) => iniciarLote(e, { aviarioId: aviario.value, dataAlojamento: data.value, pintos }), false);
          sair();
        },
      }, aberto ? 'Salvar' : 'Iniciar lote'),
      aberto ? el('button', {
        type: 'button', class: 'largo perigo',
        onclick: () => {
          if (!confirmar('Cancelar o lote em andamento? A mortalidade anotada será apagada.')) return;
          app.alterar(encerrarAberto, false);
          sair();
        },
      }, 'Cancelar este lote') : null));
}

function desenharMortes(container, app, topo, sair) {
  const s = situacaoAberto(app.estado.aberto, hojeISO());
  const mudados = {};
  const linhas = [...s.dias].reverse().map((d) => {
    const entrada = el('input', {
      type: 'text', id: `m-${d.data}`, inputmode: 'numeric', autocomplete: 'off', placeholder: 'pendente',
      value: d.mortes == null ? '' : String(d.mortes),
      oninput: (e) => { e.target.value = e.target.value.replace(/\D/g, ''); mudados[d.data] = e.target.value; },
    });
    return el('li', {}, el('label', { for: entrada.id }, `Dia ${d.dia}`, el('span', { class: 'opcional' }, ` ${dataBR(d.data).slice(0, 5)}`)), entrada);
  });
  container.replaceChildren(topo('Mortalidade'),
    el('p', { class: 'dica' }, 'Anote um dia ou vários. Dia em branco fica pendente e dá para preencher depois. Sem mortes, digite 0.'),
    el('ul', { class: 'dias' }, linhas),
    el('div', { class: 'salvar-fixo' }, el('button', {
      type: 'button', class: 'primario largo',
      onclick: () => { app.alterar((e) => registrarMortes(e, mudados), false); app.avisar('Mortalidade salva.'); sair(); },
    }, 'Salvar')));
}

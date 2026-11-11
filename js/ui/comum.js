// Ajudantes de interface usados pelas três abas.
import { formatar } from '../numeros.js';

const PROPRIEDADES = new Set(['value', 'checked', 'selected', 'disabled', 'hidden']);

/** Cria um elemento: el('button', { class: 'x', onclick: fn }, 'Texto', outroElemento). */
export function el(tag, attrs = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (PROPRIEDADES.has(k)) n[k] = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...filhos.flat(Infinity).filter((f) => f != null && f !== false));
  return n;
}

/** Bloco de formulário: rótulo, campo, dica opcional e espaço para a mensagem de erro do campo. */
export function campo(rotulo, entrada, { opcional = false, dica, erro } = {}) {
  return el('div', { class: 'campo' },
    el('label', { for: entrada.id }, rotulo, opcional ? el('span', { class: 'opcional' }, ' (opcional)') : null),
    entrada,
    dica ? el('p', { class: 'dica' }, dica) : null,
    erro ? el('p', { class: 'erro', 'data-erro': erro }) : null);
}

export const confirmar = (mensagem) => window.confirm(mensagem);

/** kg sem casas quando é inteiro, com 2 casas quando tem fração. */
export const kg = (n) => `${formatar(n, Number.isInteger(n) ? 0 : 2)} kg`;

/** "2026-10-01" → "01/10/2026" (sem passar por Date, para não mudar o dia por fuso horário). */
export function dataBR(iso) {
  const [a, m, d] = String(iso ?? '').slice(0, 10).split('-');
  return a && m && d ? `${d}/${m}/${a}` : '';
}

/** Data e hora local de um instante ISO, só a data. */
export const diaLocal = (instanteISO) => new Date(instanteISO).toLocaleDateString('pt-BR');

export function blocoIep(iep, classificacao) {
  return el('div', { class: 'iep' },
    el('div', { class: 'iep-rotulo' }, 'IEP'),
    el('div', { class: `iep-valor n-${classificacao.nivel}` }, formatar(iep, 0)),
    el('div', { class: `selo n-${classificacao.nivel}` }, classificacao.nome));
}

export function indices(r) {
  const itens = [
    ['Viabilidade', `${formatar(r.viabilidade, 2)} %`],
    ['Mortalidade', `${formatar(r.mortalidade, 2)} %`],
    ['Aves entregues', formatar(r.entregues, 0)],
    ['Peso médio', `${formatar(r.pesoMedio, 3)} kg`],
    ['Conversão alimentar', formatar(r.ca, 3)],
    ['Ganho médio diário', `${formatar(r.gmd, 1)} g/dia`],
  ];
  return el('div', { class: 'indices' }, itens.map(([k, v]) => el('div', { class: 'indice' }, el('span', {}, k), el('strong', {}, v))));
}

// Aba Configurações: aviários, limites da classificação e backup.
import { el, campo, confirmar } from './comum.js';
import { adicionarAviario, renomearAviario, excluirAviario } from '../estado.js';
import { LIMITES_PADRAO, validarLimites } from '../classificacao.js';
import { exportarBackup, importarBackup, nomeArquivoBackup } from '../backup.js';
import { lerNumero } from '../numeros.js';

export function desenhar(container, app) {
  container.replaceChildren(
    el('h1', {}, 'Configurações'),
    el('div', { class: 'painel' }, secaoAviarios(app), secaoLimites(app), secaoBackup(app)),
  );
}

function secaoAviarios(app) {
  const { estado } = app;
  const erro = el('p', { class: 'erro' });

  const problemaNoNome = (nome, ignorarId) => {
    if (!nome) return 'Digite o nome do aviário.';
    if (estado.aviarios.some((a) => a.id !== ignorarId && a.nome.toLowerCase() === nome.toLowerCase())) return 'Já existe um aviário com esse nome.';
    return '';
  };

  const novo = el('input', { type: 'text', id: 'c-novo-aviario', autocomplete: 'off', placeholder: `Ex.: Aviário ${estado.aviarios.length + 1}` });
  const adicionar = () => {
    const nome = novo.value.trim();
    const problema = problemaNoNome(nome);
    if (problema) { erro.textContent = problema; novo.focus(); return; }
    app.alterar((e) => adicionarAviario(e, nome));
    app.avisar(`${nome} adicionado.`);
  };
  novo.addEventListener('keydown', (e) => { if (e.key === 'Enter') adicionar(); });

  const linha = (a) => el('li', {},
    el('span', {}, a.nome),
    el('button', {
      type: 'button', class: 'pequeno',
      onclick: () => {
        const nome = window.prompt('Novo nome do aviário:', a.nome)?.trim();
        if (nome == null || nome === a.nome) return;
        const problema = problemaNoNome(nome, a.id);
        if (problema) { erro.textContent = problema; return; }
        app.alterar((e) => renomearAviario(e, a.id, nome));
      },
    }, 'Renomear'),
    el('button', {
      type: 'button', class: 'pequeno perigo',
      onclick: () => {
        if (!confirmar(`Excluir o ${a.nome}? Todos os lotes dele serão apagados.`)) return;
        app.alterar((e) => excluirAviario(e, a.id));
        app.avisar(`${a.nome} excluído.`);
      },
    }, 'Excluir'));

  return el('section', { class: 'card' },
    el('h2', {}, 'Aviários'),
    el('ul', { class: 'lista-aviarios' }, estado.aviarios.map(linha)),
    el('label', { for: 'c-novo-aviario' }, 'Adicionar aviário'),
    el('div', { class: 'linha-add' }, novo, el('button', { type: 'button', class: 'primario', onclick: adicionar }, 'Adicionar')),
    erro);
}

// Limites digitados e ainda não salvos: sobrevivem quando outra parte da tela é redesenhada.
let rascunhoLimites = null;

function secaoLimites(app) {
  const { limites } = app.estado;
  const entrada = (nivel) => el('input', {
    type: 'text', id: `c-lim-${nivel}`, inputmode: 'numeric', autocomplete: 'off',
    value: rascunhoLimites?.[nivel] ?? String(limites[nivel]),
    oninput: (e) => { rascunhoLimites = { ...(rascunhoLimites ?? {}), [nivel]: e.target.value }; },
  });
  const ex = entrada('excelente');
  const bo = entrada('bom');
  const me = entrada('medio');
  const ruim = el('strong', { class: 'ruim-valor' });
  const atualizarRuim = () => { ruim.textContent = `abaixo de ${me.value.trim() || '—'}`; };
  me.addEventListener('input', atualizarRuim);
  atualizarRuim();
  const erro = el('p', { class: 'erro' });

  const linha = (nivel, nome, entradaOuValor) => el('div', { class: 'limite' },
    el('label', { for: nivel === 'ruim' ? null : `c-lim-${nivel}`, class: `n-${nivel}` }, nome, nivel === 'ruim' ? null : el('span', { class: 'opcional' }, ' a partir de')),
    entradaOuValor);

  const salvarLimites = () => {
    const novos = { excelente: lerNumero(ex.value), bom: lerNumero(bo.value), medio: lerNumero(me.value) };
    const problema = validarLimites(novos);
    erro.textContent = problema;
    if (problema) return;
    rascunhoLimites = null;
    app.alterar((e) => ({ ...e, limites: novos }));
    app.avisar('Limites salvos.');
  };

  return el('section', { class: 'card' },
    el('h2', {}, 'Classificação do IEP'),
    linha('excelente', 'Excelente', ex),
    linha('bom', 'Bom', bo),
    linha('medio', 'Médio', me),
    linha('ruim', 'Ruim', ruim),
    erro,
    el('p', { class: 'dica', style: 'margin:0 0 12px' }, 'A classificação de todos os lotes acompanha os limites escolhidos aqui.'),
    el('div', { class: 'botoes' },
      el('button', {
        type: 'button',
        onclick: () => {
          rascunhoLimites = null;
          app.alterar((e) => ({ ...e, limites: { ...LIMITES_PADRAO } }));
          app.avisar('Limites padrão restaurados.');
        },
      }, 'Restaurar padrão'),
      el('button', { type: 'button', class: 'primario', onclick: salvarLimites }, 'Salvar limites')));
}

function secaoBackup(app) {
  const erro = el('p', { class: 'erro' });
  const arquivo = el('input', { type: 'file', accept: '.json,application/json', hidden: true, id: 'c-backup' });

  arquivo.addEventListener('change', async () => {
    const f = arquivo.files[0];
    arquivo.value = '';
    if (!f) return;
    let novo;
    try {
      novo = importarBackup(await f.text());
    } catch (e) {
      erro.textContent = e.message;
      return;
    }
    if (!confirmar('Importar este backup vai substituir todos os dados atuais. Continuar?')) return;
    app.alterar(() => novo);
    app.avisar('Backup importado.');
  });

  const exportar = () => {
    const url = URL.createObjectURL(new Blob([exportarBackup(app.estado)], { type: 'application/json' }));
    const a = el('a', { href: url, download: nomeArquivoBackup(new Date()) });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return el('section', { class: 'card' },
    el('h2', {}, 'Backup'),
    el('p', { class: 'dica', style: 'margin:0 0 12px' }, 'Os dados ficam salvos só neste celular. Exporte um backup de vez em quando e guarde o arquivo em outro lugar.'),
    el('div', { class: 'botoes' },
      el('button', { type: 'button', onclick: () => arquivo.click() }, 'Importar backup'),
      el('button', { type: 'button', class: 'primario', onclick: exportar }, 'Exportar backup')),
    arquivo,
    erro);
}

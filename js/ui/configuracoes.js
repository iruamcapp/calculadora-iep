// Aba Configurações: aviários e cópia de segurança.
import { el, confirmar, dataBR } from './comum.js';
import { adicionarAviario, renomearAviario, excluirAviario } from '../estado.js';
import { lerBackup, juntar, resolverConflitos, diferencas } from '../backup.js';
import { mandarCopia, salvarArquivo } from './copia.js';

export function desenhar(container, app) {
  container.replaceChildren(
    el('h1', {}, 'Ajustes'),
    el('div', { class: 'painel' }, secaoAviarios(app), secaoBackup(app)),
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

function secaoBackup(app) {
  const erro = el('p', { class: 'erro', role: 'alert' });
  const escolhas = el('div');
  const arquivo = el('input', { type: 'file', accept: '.txt,.json,text/plain,application/json', hidden: true, id: 'c-backup' });

  arquivo.addEventListener('change', async () => {
    const f = arquivo.files[0];
    arquivo.value = '';
    erro.textContent = '';
    if (!f) return;
    let lido;
    try {
      lido = lerBackup(await f.text());
    } catch (e) {
      erro.textContent = e.message;
      return;
    }
    const r = juntar(app.estado, lido.estado);
    const deFora = lido.deFora ? ` ${lido.deFora} lote(s) com defeito no arquivo ficaram de fora.` : '';
    const resumo = `${r.novos} lote(s) novo(s), ${r.iguais} já estavam no celular.${deFora}`;
    const concluir = (marcadas) => {
      // Junta de novo na hora de gravar, sobre o que estiver guardado.
      app.alterar((e) => { const j = juntar(e, lido.estado); return resolverConflitos(j.estado, j.conflitos, marcadas); });
      app.avisar('Backup juntado.');
      window.alert(`Pronto: ${resumo}`);
    };
    if (!r.conflitos.length) { concluir([]); return; }
    const marcadas = r.conflitos.map(() => 'celular');
    escolhas.replaceChildren(
      el('p', {}, el('strong', {}, `${r.conflitos.length} lote(s) estão diferentes no arquivo. Escolha qual vale.`)),
      el('p', { class: 'dica' }, resumo),
      ...r.conflitos.map((c, i) => {
        const opcao = (valor, rotulo, lote) => el('label', { class: 'opcao' },
          el('input', { type: 'radio', name: `conflito-${i}`, checked: valor === 'celular', onchange: () => { marcadas[i] = valor; } }),
          el('span', {}, el('strong', {}, rotulo), diferencas(c.meu, c.arquivo).map((k) => el('span', {}, `${ROTULOS[k]}: ${mostrar(k, lote)}`))));
        return el('fieldset', { class: 'conflito' }, el('legend', {}, `Lote ${c.meu.numero ?? '?'}`),
          opcao('celular', 'Do celular', c.meu), opcao('arquivo', 'Do arquivo', c.arquivo));
      }),
      el('div', { class: 'botoes' },
        el('button', { type: 'button', onclick: () => escolhas.replaceChildren() }, 'Cancelar'),
        el('button', { type: 'button', class: 'primario', onclick: () => concluir(marcadas) }, 'Juntar')));
  });

  return el('section', { class: 'card' },
    el('h2', {}, 'Cópia de segurança'),
    el('p', { class: 'dica', style: 'margin:0 0 12px' }, 'Os dados ficam neste celular. Mande uma cópia para o Drive de vez em quando. Salve sempre na mesma pasta do Drive: "Porteira backup". Trazer uma cópia junta com o que já está aqui, sem apagar.'),
    el('button', { type: 'button', class: 'primario largo', onclick: () => mandarCopia(app) }, 'Mandar cópia pro Drive'),
    el('div', { class: 'botoes', style: 'margin-top:10px' },
      el('button', { type: 'button', onclick: () => salvarArquivo(app) }, 'Salvar no celular'),
      el('button', { type: 'button', onclick: () => arquivo.click() }, 'Trazer uma cópia')),
    arquivo,
    erro,
    escolhas);
}

const ROTULOS = {
  numero: 'Número', dataAlojamento: 'Alojamento', dataCarregamento: 'Carregamento', pintos: 'Pintos', entregues: 'Entregues',
  pesoMedio: 'Peso médio', racaoKg: 'Ração', idade: 'Idade', valorRecebido: 'Valor', iepAurora: 'IEP da Aurora',
};

function mostrar(k, lote) {
  const v = k === 'iepAurora' ? lote.extras.iepAurora : lote[k];
  if (v == null || v === '') return '—';
  if (k === 'dataAlojamento' || k === 'dataCarregamento') return dataBR(v);
  return typeof v === 'number' ? v.toLocaleString('pt-BR') : v;
}

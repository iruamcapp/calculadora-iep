// Ponto de entrada: guarda o estado, salva a cada mudança e troca de aba.
import { carregarComAviso, salvar, CHAVE } from './estado.js';
import * as abaLotes from './ui/lotes.js';
import * as abaEstatisticas from './ui/estatisticas.js';
import * as abaCalculadora from './ui/calculadora.js';
import * as abaConfiguracoes from './ui/configuracoes.js';
import { restaurarImportacao } from './ui/importacao.js';

const ABAS = { lotes: abaLotes, estatisticas: abaEstatisticas, calculadora: abaCalculadora, configuracoes: abaConfiguracoes };

// Se o navegador bloquear o armazenamento (ex.: modo anônimo restrito), o app funciona só na memória.
const storage = (() => {
  try { const s = window.localStorage; s.getItem('teste'); return s; } catch { return { getItem: () => null, setItem() { throw new Error('bloqueado'); } }; }
})();

const inicio = carregarComAviso(storage);
let estado = inicio.estado;
// Se não deu para ler nem copiar o que está guardado, nunca escreve por cima.
let podeGravar = inicio.podeGravar;
const falha = document.getElementById('falha');
function mostrarFalha(mensagem) { falha.textContent = mensagem; falha.hidden = !mensagem; }
function gravar() {
  const ok = podeGravar && salvar(storage, estado);
  mostrarFalha(ok ? '' : 'ATENÇÃO: não consegui salvar no celular. Libere espaço e mande uma cópia agora, em Configurações.');
}
if (inicio.problema) {
  mostrarFalha('ATENÇÃO: não consegui ler os dados guardados. Eles não foram apagados. Avise quem cuida do app antes de continuar.');
} else if (estado.lotes.length || estado.aberto) gravar(); // grava já na versão nova, se veio da antiga
navigator.storage?.persist?.().catch(() => {});

/** Relê o que está guardado: com o app instalado e o Chrome abertos juntos, um não apaga o do outro. */
function reler() {
  if (!falha.hidden) return; // a última gravação falhou: o que vale é o que está na tela
  try { if (storage.getItem(CHAVE) == null) return; } catch { return; }
  const r = carregarComAviso(storage);
  if (!r.problema) estado = r.estado;
}
let abaAtual = 'lotes';
const conteudo = document.getElementById('conteudo');
const aviso = document.getElementById('aviso');
let timerAviso;

const app = {
  get estado() { return estado; },
  get aba() { return abaAtual; },
  /** Aplica a mudança, salva e (por padrão) redesenha a aba visível. */
  alterar(fn, redesenhar = true) {
    reler();
    estado = fn(estado);
    gravar();
    if (redesenhar) desenhar();
  },
  avisar(mensagem) {
    aviso.textContent = mensagem;
    aviso.classList.add('visivel');
    clearTimeout(timerAviso);
    timerAviso = setTimeout(() => aviso.classList.remove('visivel'), 2600);
  },
  /** Abre outra aba; as opções vão para a aba (ex.: { lancar: true } abre o formulário de lançamento). */
  irPara(aba, opcoes) {
    abaAtual = aba;
    document.querySelectorAll('.abas button').forEach((b) => {
      if (b.dataset.aba === aba) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    desenhar(opcoes);
    window.scrollTo(0, 0);
  },
};

let vez = 0;
function desenhar(opcoes) {
  conteudo.dataset.vez = String(++vez); // a aba Estatísticas confere isto depois de esperar a GSAP
  conteudo.replaceChildren();
  ABAS[abaAtual].desenhar(conteudo, app, opcoes);
  registrarLugar();
}

// ---------- Gesto de voltar do celular ----------
// Cada tela nova vira um passo no histórico do navegador; voltar leva à tela anterior dentro do app
// (aba anterior, ou da revisão/formulário para a lista de lotes). Só sai do app voltando da primeira tela.
const lugarAtual = () => (abaAtual === 'lotes' ? `lotes:${abaLotes.subtela()}` : abaAtual);
let voltando = false;
function registrarLugar() {
  if (voltando) return;
  const lugar = lugarAtual();
  if (history.state?.lugar === lugar) return;
  const anterior = history.state?.lugar;
  // Ao terminar um formulário ou a revisão (salvar, cancelar), a lista toma o lugar deles: voltar não cai na tela já fechada.
  const fechouSubtela = ['lotes:formulario', 'lotes:importacao', 'lotes:andamento'].includes(anterior) && lugar === 'lotes:lista';
  if (anterior && !fechouSubtela) history.pushState({ lugar }, '');
  else history.replaceState({ lugar }, '');
}
window.addEventListener('popstate', (e) => {
  const destino = e.state?.lugar ?? 'lotes:lista';
  const [aba, sub] = destino.split(':');
  voltando = true;
  try {
    if (aba === 'lotes' && !abaLotes.irParaSubtela(sub)) {
      history.pushState({ lugar: lugarAtual() }, ''); // ficou onde estava
      return;
    }
    app.irPara(aba);
    history.replaceState({ lugar: lugarAtual() }, '');
  } finally {
    voltando = false;
  }
});

window.addEventListener('storage', (e) => {
  if (e.key !== CHAVE) return;
  reler();
  // Não redesenha um formulário no meio da digitação.
  if (lugarAtual() === 'lotes:lista' || lugarAtual() === 'estatisticas') desenhar();
});

document.querySelectorAll('.abas button').forEach((botao) => {
  botao.addEventListener('click', () => app.irPara(botao.dataset.aba));
});

desenhar();
// Se a página foi atualizada no meio de uma importação de acertos, volta para ela.
restaurarImportacao(app).then((voltou) => { if (voltou) app.irPara('lotes'); });

// Funcionamento offline. Fica desligado em localhost para não atrapalhar o desenvolvimento
// (para testar o offline localmente, abra por http://127.0.0.1:8080/).
if ('serviceWorker' in navigator && location.hostname !== 'localhost') {
  const jaTinha = Boolean(navigator.serviceWorker.controller);
  let pediu = false;
  const oferecer = (sw) => {
    const botao = document.getElementById('nova-versao');
    botao.hidden = false;
    botao.onclick = () => { pediu = true; sw.postMessage('atualizar'); };
  };
  navigator.serviceWorker.register('sw.js').then((reg) => {
    if (reg.waiting && jaTinha) oferecer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const sw = reg.installing;
      sw.addEventListener('statechange', () => { if (sw.state === 'installed' && jaTinha) oferecer(sw); });
    });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (pediu) location.reload(); });
}

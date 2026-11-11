// Ponto de entrada: guarda o estado, salva a cada mudança e troca de aba.
import { carregar, salvar } from './estado.js';
import * as abaLote from './ui/lote.js';
import * as abaHistorico from './ui/historico.js';
import * as abaConfiguracoes from './ui/configuracoes.js';

const ABAS = { lote: abaLote, historico: abaHistorico, configuracoes: abaConfiguracoes };

// Se o navegador bloquear o armazenamento (ex.: modo anônimo restrito), o app funciona só na memória.
const storage = (() => {
  try { const s = window.localStorage; s.getItem('teste'); return s; } catch { return { getItem: () => null, setItem() {} }; }
})();

let estado = carregar(storage);
let abaAtual = 'lote';
const conteudo = document.getElementById('conteudo');
const aviso = document.getElementById('aviso');
let timerAviso;

const app = {
  get estado() { return estado; },
  /** Aplica a mudança, salva e (por padrão) redesenha a aba visível. */
  alterar(fn, redesenhar = true) {
    estado = fn(estado);
    salvar(storage, estado);
    if (redesenhar) desenhar();
  },
  avisar(mensagem) {
    aviso.textContent = mensagem;
    aviso.classList.add('visivel');
    clearTimeout(timerAviso);
    timerAviso = setTimeout(() => aviso.classList.remove('visivel'), 2600);
  },
};

function desenhar() {
  conteudo.replaceChildren();
  ABAS[abaAtual].desenhar(conteudo, app);
}

document.querySelectorAll('.abas button').forEach((botao) => {
  botao.addEventListener('click', () => {
    abaAtual = botao.dataset.aba;
    document.querySelectorAll('.abas button').forEach((b) => {
      if (b === botao) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    desenhar();
    window.scrollTo(0, 0);
  });
});

desenhar();

// Funcionamento offline. Fica desligado em localhost para não atrapalhar o desenvolvimento
// (para testar o offline localmente, abra por http://127.0.0.1:8080/).
if ('serviceWorker' in navigator && location.hostname !== 'localhost') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

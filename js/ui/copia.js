// Cópia de segurança pelo "compartilhar" do celular (o produtor escolhe o Drive). Sem login em lugar nenhum.
import { el } from './comum.js';
import { exportarBackup, nomeArquivoBackup } from '../backup.js';

const marcarFeito = (app) => app.alterar((e) => ({ ...e, ultimoBackup: new Date().toISOString() }), app.aba === 'lotes' || app.aba === 'configuracoes');

export function salvarArquivo(app) {
  const url = URL.createObjectURL(new Blob([exportarBackup(app.estado)], { type: 'text/plain' }));
  const a = el('a', { href: url, download: nomeArquivoBackup(new Date()) });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  marcarFeito(app);
  app.avisar('Cópia salva nos downloads do celular.');
}

export async function mandarCopia(app) {
  const arquivo = new File([exportarBackup(app.estado)], nomeArquivoBackup(new Date()), { type: 'text/plain' });
  if (!navigator.canShare?.({ files: [arquivo] })) { salvarArquivo(app); return; }
  try {
    await navigator.share({ files: [arquivo], title: 'Cópia do Porteira' });
  } catch (e) {
    if (e.name !== 'AbortError') salvarArquivo(app); // desistiu: não conta como feito
    return;
  }
  marcarFeito(app);
}

/** Pergunta depois de salvar um lote. Fica embaixo da tela e não trava nada. */
export function oferecerCopia(app) {
  document.querySelector('.oferta-copia')?.remove();
  const caixa = el('div', { class: 'oferta-copia', role: 'dialog', 'aria-label': 'Cópia de segurança' },
    el('p', {}, el('strong', {}, 'Mandar cópia pro Drive?')),
    el('div', { class: 'botoes' },
      el('button', { type: 'button', onclick: () => caixa.remove() }, 'Agora não'),
      el('button', { type: 'button', class: 'primario', onclick: () => { caixa.remove(); mandarCopia(app); } }, 'Mandar cópia')));
  document.body.append(caixa);
}

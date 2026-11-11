// Lê o texto de acertos em PDF ou imagem, no próprio aparelho (nada é enviado para fora).
// PDF com texto: PDF.js tira o texto direto (rápido e exato). Imagem, ou PDF que é só imagem:
// leitura de texto com o Tesseract (português). As ferramentas ficam em js/vendor/ e só carregam aqui.
const VENDOR = new URL('./vendor/', import.meta.url).href;
const ERRO_REDE = 'Na primeira vez, a importação precisa de internet para baixar a ferramenta de leitura. Conecte-se e tente de novo.';

let tesseract = null; // { worker, aoProgredir }
let pdfjs = null;

function carregarScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new Error(ERRO_REDE));
    document.head.append(s);
  });
}

async function obterTesseract() {
  if (tesseract) return tesseract;
  if (!window.Tesseract) await carregarScript(`${VENDOR}tesseract/tesseract.min.js`);
  const estado = { aoProgredir: () => {} };
  try {
    estado.worker = await window.Tesseract.createWorker('por', 1, {
      workerPath: `${VENDOR}tesseract/worker.min.js`,
      workerBlobURL: false, // carrega o arquivo de verdade, para o service worker guardá-lo e funcionar sem internet
      corePath: `${VENDOR}tesseract/core`, // escolhe sozinho a versão com ou sem SIMD
      langPath: `${VENDOR}tesseract/lang`,
      gzip: true,
      logger: (m) => { if (m.status === 'recognizing text') estado.aoProgredir(m.progress); },
    });
  } catch {
    throw new Error(ERRO_REDE);
  }
  tesseract = estado;
  return tesseract;
}

async function obterPdfjs() {
  if (pdfjs) return pdfjs;
  try {
    pdfjs = await import(`${VENDOR}pdfjs/pdf.min.mjs`);
  } catch {
    throw new Error(ERRO_REDE);
  }
  pdfjs.GlobalWorkerOptions.workerSrc = `${VENDOR}pdfjs/pdf.worker.min.mjs`;
  return pdfjs;
}

async function lerImagem(imagem, aoProgredir) {
  const t = await obterTesseract();
  t.aoProgredir = aoProgredir;
  const { data } = await t.worker.recognize(imagem);
  aoProgredir(1);
  return data.text;
}

/** Monta as linhas do texto de uma página de PDF pela posição de cada pedaço (de cima para baixo, da esquerda para a direita). */
function linhasDoPdf(conteudo) {
  const linhas = [];
  for (const item of conteudo.items) {
    if (!item.str?.trim()) continue;
    const [x, y] = [item.transform[4], item.transform[5]];
    let linha = linhas.find((l) => Math.abs(l.y - y) < 3);
    if (!linha) { linha = { y, partes: [] }; linhas.push(linha); }
    linha.partes.push({ x, s: item.str });
  }
  return linhas.sort((a, b) => b.y - a.y).map((l) => l.partes.sort((a, b) => a.x - b.x).map((p) => p.s).join(' ')).join('\n');
}

async function desenharPagina(pagina, escala) {
  const vista = pagina.getViewport({ scale: escala });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(vista.width);
  canvas.height = Math.ceil(vista.height);
  // intent 'print': desenha de uma vez, sem esperar a tela estar visível (a leitura continua com a tela bloqueada).
  await pagina.render({ canvasContext: canvas.getContext('2d'), viewport: vista, intent: 'print' }).promise;
  return canvas;
}

const urlDoCanvas = (canvas) => new Promise((resolve) => canvas.toBlob((b) => resolve(URL.createObjectURL(b)), 'image/jpeg', 0.85));

/**
 * Lê um arquivo e devolve um item por acerto encontrado: [{ texto, imagemURL }].
 * Um PDF pode ter várias páginas; só entram as que parecem acerto ("Fechamento do lote").
 * `aoProgredir(0..1)` recebe o andamento da leitura deste arquivo.
 */
export async function lerArquivo(arquivo, aoProgredir = () => {}) {
  const ehPdf = arquivo.type === 'application/pdf' || /\.pdf$/i.test(arquivo.name);
  if (!ehPdf) {
    const texto = await lerImagem(arquivo, aoProgredir);
    return [{ texto, imagemURL: URL.createObjectURL(arquivo) }];
  }
  const lib = await obterPdfjs();
  const doc = await lib.getDocument({ data: new Uint8Array(await arquivo.arrayBuffer()) }).promise;
  const achados = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const pagina = await doc.getPage(n);
    let texto = linhasDoPdf(await pagina.getTextContent());
    const temTexto = texto.replace(/\s/g, '').length > 200;
    if (temTexto && !/fechamento do lote/i.test(texto)) { aoProgredir(n / doc.numPages); continue; }
    const canvas = await desenharPagina(pagina, temTexto ? 1.5 : 2.5);
    if (!temTexto) texto = await lerImagem(canvas, (p) => aoProgredir((n - 1 + p) / doc.numPages));
    if (temTexto || /fechamento do lote/i.test(texto) || doc.numPages === 1) achados.push({ texto, imagemURL: await urlDoCanvas(canvas) });
    aoProgredir(n / doc.numPages);
  }
  await doc.destroy();
  return achados;
}

/** Libera a memória da leitura de imagem ao terminar a importação. */
export async function encerrarLeitor() {
  if (tesseract) { await tesseract.worker.terminate(); tesseract = null; }
}

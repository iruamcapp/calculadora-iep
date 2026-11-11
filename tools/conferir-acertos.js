// Conferência local da leitura dos acertos: lê as imagens reais (que ficam fora do git) e compara com a planilha,
// campo por campo. Uso: node tools/conferir-acertos.js [--variante=original|preparada] [--detalhe]
// Imagens: exemplos-acerto/extraido/LOTES/<lote>.jpg · planilha: exemplos-acerto/lotes.csv.
// O texto lido fica guardado em node_modules/.cache-acertos/ (fora do git) para refazer a conta rápido.
import { readFileSync, readdirSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { lerAcerto, conferirAcerto, juntarLeituras } from '../js/acerto.js';
import { lerNumero } from '../js/numeros.js';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true]));
const variante = args.variante ?? 'preparada';
const pasta = `${raiz}exemplos-acerto/extraido/LOTES`;
const [cab, ...linhas] = readFileSync(`${raiz}exemplos-acerto/lotes.csv`, 'utf8').trim().split(/\r?\n/);
const col = cab.split(';');
const planilha = Object.fromEntries(linhas.map((l) => { const v = Object.fromEntries(l.split(';').map((x, i) => [col[i], x])); return [v.lote, v]; }));

// Valor certo de cada campo e a folga aceita na comparação.
const certo = (p) => ({
  numero: [Number(p.lote), 0], dataAlojamento: [p.alojamento], dataCarregamento: [p.carregamento],
  pintos: [Number(p.pintos), 0], entregues: [Number(p.entregues), 0], pesoDigitos: [Math.round(Number(p.peso_medio) * 1000), 0],
  racaoKg: [Number(p.racao_kg), 0.006], idade: [Number(p.idade), 0.006], valorRecebido: [Number(p.total_pagar), 0.006],
  iepAurora: [Number(p.iep_aurora), 0], linhagem: [p.linhagem], sexo: [p.sexo],
  caAjustada: [Number(p.ca_ajust), 0.0006], condenacaoTotalPct: [Number(p.cond_total_pct), 0.0006], condenacaoParcialPct: [Number(p.cond_parcial_pct), 0.0006],
  pesoBrutoKg: [Number(p.peso_bruto_kg), 0.006], valorPorAve: [Number(p.valor_ave), 0.006], precoKgBonif: [Number(p.preco_kg_cbonif), 0.006], trocaCama: [Number(p.troca_cama), 0],
});
const TEXTO = ['dataAlojamento', 'dataCarregamento', 'linhagem', 'sexo'];
const lido = (k, v) => (TEXTO.includes(k) ? v : k === 'pesoDigitos' ? Number(v) : lerNumero(v));

/** Prepara a imagem como o app faz no celular: aumenta, cinza, contraste ("binaria": preto e branco puro). */
async function preparar(caminho, variante) {
  const { Jimp } = await import('jimp');
  const img = await Jimp.read(caminho);
  const escala = Math.min(3, Math.max(1, 2400 / img.bitmap.width));
  img.scale(escala).greyscale().normalize();
  if (variante === 'binaria') img.threshold({ max: 170 });
  if (variante === 'maior') img.scale(1.4);
  return img.getBuffer('image/png');
}

async function textos(variante) {
  const cache = `${raiz}node_modules/.cache-acertos/${variante}`;
  mkdirSync(cache, { recursive: true });
  const arquivos = readdirSync(pasta).filter((f) => /\.(jpe?g|png)$/i.test(f)).sort((a, b) => parseInt(a) - parseInt(b));
  let worker = null;
  const out = [];
  for (const arq of arquivos) {
    const guardado = `${cache}/${parseInt(arq)}.txt`;
    if (!existsSync(guardado) || args.reler) {
      if (!worker) {
        const { createWorker } = await import('tesseract.js');
        worker = await createWorker('por', 1, { langPath: `${raiz}node_modules/@tesseract.js-data/por/4.0.0_best_int`, cachePath: `${raiz}node_modules/.cache-tesseract` });
        await worker.setParameters({ preserve_interword_spaces: '1', user_defined_dpi: '300' });
      }
      const entrada = variante === 'original' ? `${pasta}/${arq}` : await preparar(`${pasta}/${arq}`, variante);
      writeFileSync(guardado, (await worker.recognize(entrada)).data.text);
    }
    out.push([String(parseInt(arq)), readFileSync(guardado, 'utf8')]);
  }
  if (worker) await worker.terminate();
  return out;
}

const porCampo = {};
const total = { certo: 0, branco: 0, erradoMarcado: 0, erradoSemMarca: 0 };
// "a+b": leitura dupla, juntando as duas como o app faz.
const variantes = variante.split('+');
const lidas = await Promise.all(variantes.map((v) => textos(v)));
for (const [i, [lote, texto]] of lidas[0].entries()) {
  const p = planilha[lote];
  if (!p) continue;
  const leituras = lidas.map((l) => lerAcerto(l[i][1]));
  const r = leituras.length > 1 ? juntarLeituras(leituras[0], leituras[1]) : leituras[0];
  const suspeitos = [...new Set([...conferirAcerto(r.campos, r.impressos), ...(r.divergentes ?? [])])];
  const problemas = [];
  for (const [k, [esperado, folga]] of Object.entries(certo(p))) {
    porCampo[k] ??= { certo: 0, branco: 0, marcado: 0, semMarca: 0 };
    const bruto = r.campos[k];
    let resultado;
    if (!bruto) resultado = 'branco';
    else {
      const v = lido(k, bruto);
      const igual = typeof esperado === 'number' ? Math.abs(v - esperado) <= folga + 1e-9 : v === esperado;
      resultado = igual ? 'certo' : suspeitos.includes(k) ? 'marcado' : 'semMarca';
      if (!igual) problemas.push(`${k}: lido ${bruto}, certo ${esperado}${suspeitos.includes(k) ? ' (marcado)' : ' (SEM MARCA)'}`);
    }
    if (resultado === 'branco') problemas.push(`${k}: em branco`);
    porCampo[k][resultado]++;
    total[{ certo: 'certo', branco: 'branco', marcado: 'erradoMarcado', semMarca: 'erradoSemMarca' }[resultado]]++;
  }
  if (args.detalhe && problemas.length) console.log(`lote ${lote}: ${problemas.join('; ')}`);
}
console.log(`\nVariante: ${variante}`);
console.table(porCampo);
const n = Object.values(total).reduce((a, b) => a + b, 0);
console.log(`Total ${n}: certos ${total.certo} (${Math.round((total.certo / n) * 100)}%) · em branco ${total.branco} · errados marcados ${total.erradoMarcado} · errados SEM marca ${total.erradoSemMarca}`);

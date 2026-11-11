// Conferência local da leitura dos acertos: lê as imagens reais (que ficam fora do git) e compara com a planilha.
// Uso: node tools/conferir-acertos.js [pasta-das-imagens] [planilha.csv]
// Padrão: exemplos-acerto/extraido/LOTES e exemplos-acerto/lotes.csv. Os arquivos devem se chamar <lote>.jpg.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createWorker } from 'tesseract.js';
import { lerAcerto, conferirAcerto } from '../js/acerto.js';
import { lerNumero } from '../js/numeros.js';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const pasta = process.argv[2] ?? `${raiz}exemplos-acerto/extraido/LOTES`;
const csv = process.argv[3] ?? `${raiz}exemplos-acerto/lotes.csv`;
const [cab, ...linhas] = readFileSync(csv, 'utf8').trim().split(/\r?\n/);
const col = cab.split(';');
const planilha = Object.fromEntries(linhas.map((l) => { const v = Object.fromEntries(l.split(';').map((x, i) => [col[i], x])); return [v.lote, v]; }));

// Valor certo de cada campo, na mesma forma que lerAcerto devolve (número), para comparar.
const certo = (p) => ({
  numero: Number(p.lote), dataAlojamento: p.alojamento, dataCarregamento: p.carregamento,
  pintos: Number(p.pintos), entregues: Number(p.entregues), pesoDigitos: Math.round(Number(p.peso_medio) * 1000),
  racaoKg: Number(p.racao_kg), idade: Number(p.idade), valorRecebido: Number(p.total_pagar), iepAurora: Number(p.iep_aurora),
  linhagem: p.linhagem, sexo: p.sexo,
});
const lido = (k, v) => (['dataAlojamento', 'dataCarregamento', 'linhagem', 'sexo'].includes(k) ? v : k === 'pesoDigitos' ? Number(v) : lerNumero(v));

const worker = await createWorker('por', 1, { langPath: `${raiz}node_modules/@tesseract.js-data/por/4.0.0_best_int`, cachePath: `${raiz}node_modules/.cache-tesseract` });
const total = { certo: 0, branco: 0, erradoMarcado: 0, erradoSemMarca: 0 };
for (const arq of readdirSync(pasta).filter((f) => /\.(jpe?g|png)$/i.test(f)).sort((a, b) => parseInt(a) - parseInt(b))) {
  const p = planilha[String(parseInt(arq))];
  if (!p) continue;
  const { data } = await worker.recognize(`${pasta}/${arq}`);
  const r = lerAcerto(data.text);
  const suspeitos = conferirAcerto(r.campos, r.impressos);
  const problemas = [];
  for (const [k, esperado] of Object.entries(certo(p))) {
    const bruto = r.campos[k];
    if (!bruto) { total.branco++; problemas.push(`${k}: em branco`); continue; }
    const v = lido(k, bruto);
    const igual = typeof esperado === 'number' ? Math.abs(v - esperado) < 0.006 : v === esperado;
    if (igual) total.certo++;
    else if (suspeitos.includes(k)) { total.erradoMarcado++; problemas.push(`${k}: errado, marcado`); }
    else { total.erradoSemMarca++; problemas.push(`${k}: ERRADO SEM MARCA (lido ${bruto})`); }
  }
  console.log(`lote ${p.lote}: ${problemas.length ? problemas.join('; ') : 'tudo certo'}${suspeitos.length ? ` | marcados: ${suspeitos.join(', ')}` : ''}`);
}
await worker.terminate();
console.log(`\nCampos certos: ${total.certo} · em branco: ${total.branco} · errados com marca: ${total.erradoMarcado} · errados SEM marca: ${total.erradoSemMarca}`);

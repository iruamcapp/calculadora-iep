// Interpreta o texto do acerto da Aurora ("Fechamento do lote campo") vindo da leitura de PDF ou imagem.
// A leitura de imagem erra de jeitos conhecidos (letras no lugar de números, pontilhados virando "111000",
// "%" virando "4"); estas regras toleram esses erros. O que não for achado fica em branco.
import { lerNumero, mascaraMilhar } from './numeros.js';

const OBRIGATORIOS = ['numero', 'dataAlojamento', 'dataCarregamento', 'pintos', 'entregues', 'pesoDigitos', 'racaoKg', 'idade', 'valorRecebido'];

/** Minúsculas e sem acento, para achar os rótulos mesmo com acento lido errado. */
const normal = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Corrige letras lidas no lugar de números dentro de um número: "Ol2" → "012". */
const corrigirDigitos = (t) => t.replace(/[Oo]/g, '0').replace(/[lI|]/g, '1');

/**
 * Números que aparecem depois de `inicio` na linha, já limpos. Descarta o pontilhado do rótulo
 * (qualquer pedaço com ".." ou ":"), que a leitura de imagem costuma transformar em "111000".
 */
function numerosDepois(linha, inicio) {
  return linha.slice(inicio)
    .replace(/(\d), (\d{2})\b/g, '$1,$2') // "91.856, 62" → "91.856,62"
    .split(/\s+/)
    .filter((t) => t && !t.includes('..') && !/^[.:;]/.test(t))
    .map((t) => t.replace(/^[^\dOolI|]+|[^\d%]+$/g, '')) // tira "—", ":", ")" das pontas
    .filter((t) => /^[\dOolI|][\dOolI|.,]*%?$/.test(t) && /\d/.test(t))
    .map((t) => corrigirDigitos(t));
}

const RE_DATA = /(\d{2})\/(\d{2})\/(\d{4})/;

/** Acha a linha e a posição logo depois do rótulo. `exceto`: texto que, se vier logo depois, descarta (ex.: "ajust"). */
function acharRotulo(linhas, rotulo, exceto) {
  for (const linha of linhas) {
    const n = normal(linha);
    let i = n.indexOf(rotulo);
    while (i >= 0) {
      const fim = i + rotulo.length;
      if (!exceto || !n.slice(fim, fim + 12).includes(exceto)) return { linha, fim };
      i = n.indexOf(rotulo, fim);
    }
  }
  return null;
}

/** Percentual: "1,3154" com 4 casas é "1,315%" com o "%" lido como "4". */
const percentual = (t) => (t ? t.replace('%', '').replace(/^(\d+,\d{3})4$/, '$1') : t);

export function lerAcerto(texto) {
  const linhas = String(texto ?? '').split(/\r?\n/);
  const campos = { idadeEditada: true };
  const impressos = { conversao: null, mortalidadePct: null, mortes: null, valorNota: null, aviario: null };
  let rotulosAchados = 0;

  const numeros = (rotulo, exceto) => {
    const a = acharRotulo(linhas, rotulo, exceto);
    if (!a) return [];
    rotulosAchados++;
    return numerosDepois(a.linha, a.fim);
  };
  const data = (rotulo) => {
    const a = acharRotulo(linhas, rotulo);
    const m = a && a.linha.slice(a.fim).match(RE_DATA);
    if (a) rotulosAchados++;
    return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
  };
  const inteiro = (t) => (t ? mascaraMilhar(t.split(',')[0], 0) : '');
  const decimal = (t) => (t ? mascaraMilhar(t, 2) : '');

  campos.dataAlojamento = data('data alojamento');
  campos.dataCarregamento = data('data inicio carregamento');
  campos.pintos = inteiro(numeros('pintos fornecidos')[0]);
  campos.entregues = inteiro(numeros('frangos entregues')[0]);
  const peso = lerNumero(numeros('peso medio vivo')[0]);
  campos.pesoDigitos = Number.isFinite(peso) && peso > 0 ? String(Math.round(peso * 1000)) : '';
  campos.racaoKg = decimal(numeros('consumo total racao')[0]);
  campos.idade = numeros('idade do lote')[0] ?? '';
  campos.iepAurora = numeros('indice eficiencia')[0] ?? '';

  const mort = numeros('mortalidade', 'ajust');
  impressos.mortes = mort[0] ? lerNumero(mort[0]) : null;
  impressos.mortalidadePct = mort[1] ? lerNumero(percentual(mort[1])) : null;
  campos.mortalidadeAjustada = percentual(numeros('mortalidade ajustada')[0]) ?? '';
  campos.condenacaoTotalPct = percentual(numeros('condenacao total')[1]) ?? '';
  campos.condenacaoParcialPct = percentual(numeros('condenacao parcial')[1]) ?? '';
  const ca = numeros('conversao alimentar')[0];
  impressos.conversao = ca ? lerNumero(ca) : null;
  campos.caAjustada = numeros('alim. ajustada')[0] ?? numeros('alim ajustada')[0] ?? '';
  campos.pesoBrutoKg = decimal(numeros('peso bruto')[0]);
  campos.valorPorAve = numeros('valor por ave entregue')[0] ?? '';
  campos.precoKgBonif = numeros('kg c/ bonif')[0] ?? numeros('kg c/bonif')[0] ?? '';
  campos.trocaCama = numeros('troca cama')[0] ?? '';

  // Valor da nota: na linha de baixo do cabeçalho "Valor total da nota", o último número.
  const cab = linhas.findIndex((l) => normal(l).includes('valor total da nota'));
  const linhaNota = cab >= 0 ? linhas.slice(cab + 1).find((l) => l.trim()) : null;
  const nota = linhaNota ? numerosDepois(linhaNota, 0).at(-1) : null;
  impressos.valorNota = nota ? lerNumero(nota) : null;
  campos.valorRecebido = decimal(numeros('total pagar')[0] ?? nota);

  // Cabeçalho: "Aviário.: 02 Lote.: 012" (a leitura pode trocar 0 por O).
  for (const linha of linhas) {
    const lote = linha.match(/\blote\s*\.?\s*:\s*([\dOolI|]+)/i);
    if (lote && !campos.numero) campos.numero = String(Number(corrigirDigitos(lote[1])) || '');
    const avi = linha.match(/avi.rio\s*\.?\s*:\s*([\dOolI|]+)/i);
    if (avi && !impressos.aviario) impressos.aviario = corrigirDigitos(avi[1]);
  }
  if (!campos.numero) campos.numero = '';

  const proc = acharRotulo(linhas, 'procedencia');
  const ultimaParte = proc ? (proc.linha.slice(proc.fim).match(/[A-Z0-9]+(?:-[A-Z0-9]+)+/i)?.[0].split('-').at(-1) ?? '') : '';
  campos.linhagem = linhagemParecida(ultimaParte);
  campos.sexo = texto.match(/\b(MACHO|F[EÊ]MEA|MISTO)\b/i)?.[1].toUpperCase().replace('Ê', 'E') ?? '';

  const fechamento = normal(String(texto ?? '')).includes('fechamento do lote');
  return {
    campos,
    naoLidos: OBRIGATORIOS.filter((k) => !campos[k]),
    impressos,
    ehAcerto: fechamento || rotulosAchados >= 3,
  };
}

/** "COBE" → "COBB", "R0SS" → "ROSS": aceita até 1 letra diferente. */
function linhagemParecida(t) {
  const s = t.toUpperCase().replace(/0/g, 'O');
  for (const nome of ['COBB', 'ROSS', 'HUBBARD']) {
    if (s.length === nome.length && [...s].filter((c, i) => c !== nome[i]).length <= 1) return nome;
  }
  return '';
}

/** Dias inteiros entre "AAAA-MM-DD" (sem fuso). */
function dias(de, ate) {
  const utc = (s) => { const [a, m, d] = s.split('-').map(Number); return Date.UTC(a, m - 1, d); };
  return /^\d{4}-\d{2}-\d{2}$/.test(de) && /^\d{4}-\d{2}-\d{2}$/.test(ate) ? (utc(ate) - utc(de)) / 86400000 : NaN;
}

/**
 * Refaz as contas com os números lidos e compara com o que está impresso no acerto.
 * Devolve os campos que podem ter sido lidos errado ("Confira este número"). Conta sem algum número não marca nada.
 */
export function conferirAcerto(campos, impressos) {
  const suspeitos = new Set();
  const marcar = (...nomes) => nomes.forEach((n) => suspeitos.add(n));
  const pintos = lerNumero(campos.pintos), entregues = lerNumero(campos.entregues);
  const peso = Number(campos.pesoDigitos) / 1000, racao = lerNumero(campos.racaoKg);
  const ok = (...ns) => ns.every((n) => Number.isFinite(n) && n > 0);

  if (impressos.conversao != null && ok(racao, peso, entregues)
    && Math.abs(racao / (peso * entregues) - impressos.conversao) > 0.01) marcar('racaoKg', 'pesoDigitos', 'entregues');
  if (impressos.mortes != null && ok(pintos, entregues) && Math.abs(pintos - entregues - impressos.mortes) > 0.5) marcar('pintos', 'entregues');
  if (impressos.mortalidadePct != null && ok(pintos, entregues)
    && Math.abs(((pintos - entregues) / pintos) * 100 - impressos.mortalidadePct) > 0.05) marcar('pintos', 'entregues');
  const idade = lerNumero(campos.idade), d = dias(campos.dataAlojamento, campos.dataCarregamento);
  if (Number.isFinite(idade) && Number.isFinite(d) && Math.abs(idade - d) > 1.5) marcar('dataAlojamento', 'dataCarregamento', 'idade');
  const valor = lerNumero(campos.valorRecebido);
  if (impressos.valorNota != null && Number.isFinite(valor) && Math.abs(valor - impressos.valorNota) > 0.005) marcar('valorRecebido');
  return [...suspeitos];
}

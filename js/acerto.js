// Interpreta o texto do acerto da Aurora ("Fechamento do lote campo") vindo da leitura de PDF ou imagem.
// A leitura de imagem erra de jeitos conhecidos (letras no lugar de números, pontilhados virando "111000",
// "%" virando "4", rótulos com uma letra trocada); estas regras toleram esses erros.
// Na dúvida, o campo fica em branco: é melhor o produtor digitar do que salvar um número errado.
import { lerNumero, mascaraMilhar } from './numeros.js';

const OBRIGATORIOS = ['numero', 'dataAlojamento', 'dataCarregamento', 'pintos', 'entregues', 'pesoDigitos', 'racaoKg', 'idade', 'valorRecebido'];

/** Minúsculas e sem acento, para achar os rótulos mesmo com acento lido errado. */
const normal = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Corrige letras lidas no lugar de números dentro de um número: "Ol2" → "012". */
const corrigirDigitos = (t) => t.replace(/[Oo]/g, '0').replace(/[lI|]/g, '1');

/**
 * Números que aparecem depois de `inicio` na linha, já limpos. Descarta o pontilhado do rótulo
 * (qualquer pedaço com ".." ou começando com ":"), que a leitura de imagem costuma transformar em "111000",
 * e pedaços que começam com letra ("so6" não é número: é melhor deixar em branco).
 */
function numerosDepois(linha, inicio) {
  return linha.slice(inicio)
    .replace(/(\d), (\d{2})\b/g, '$1,$2') // "91.856, 62" → "91.856,62"
    .split(/\s+/)
    .filter((t) => t && !t.includes('..') && !/^[.:;]/.test(t))
    .map((t) => t.replace(/^[^\p{L}\d]+|[^\d%]+$/gu, '')) // tira "—", "(", ":", ")" das pontas
    .filter((t) => /^(\d|[Oo][\dOolI|])[\dOolI|.,]*%?$/.test(t) && /\d/.test(t))
    .map((t) => corrigirDigitos(t));
}

const RE_DATA = /(\d{2})\/(\d{2})\/(\d{4})/;

/**
 * Acha a linha e a posição logo depois do rótulo (texto ou expressão sobre o texto normalizado).
 * `exceto`: texto que, se vier logo depois, descarta (ex.: "ajust" para não confundir com "Mortalidade Ajustada").
 */
function acharRotulo(linhas, rotulo, exceto) {
  const re = rotulo instanceof RegExp ? new RegExp(rotulo.source, 'g') : null;
  for (const linha of linhas) {
    const n = normal(linha);
    const achados = re ? [...n.matchAll(re)].map((m) => [m.index, m.index + m[0].length])
      : [...n.matchAll(new RegExp(rotulo.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'), 'g'))].map((m) => [m.index, m.index + rotulo.length]);
    for (const [, fim] of achados) {
      if (!exceto || !n.slice(fim, fim + 12).includes(exceto)) return { linha, fim };
    }
  }
  return null;
}

/** Percentual: "1,3154" com 4 casas é "1,315%" com o "%" lido como "4". */
const percentual = (t) => (t ? t.replace('%', '').replace(/^(\d+,\d{3})4$/, '$1') : t);

/** Só aceita o número se estiver numa faixa possível; senão, em branco. */
const naFaixa = (t, min, max) => { const n = lerNumero(t); return t && n >= min && n <= max ? t : ''; };

export function lerAcerto(texto) {
  const linhas = String(texto ?? '').split(/\r?\n/);
  const campos = { idadeEditada: true };
  const impressos = { conversao: null, mortalidadePct: null, mortes: null, valorNota: null, valorPorAveNota: null, gmd: null, aviario: null };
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
  // Pintos e entregues: o primeiro número possível (o pontilhado às vezes vira "111010008" antes do número certo).
  const aves = (rotulo) => numeros(rotulo).find((t) => { const n = lerNumero(t); return n >= 100 && n <= 200000; });
  campos.pintos = inteiro(aves('pintos fo'));
  campos.entregues = inteiro(aves('frangos entregues'));
  const peso = lerNumero(numeros('peso medio vivo')[0]);
  campos.pesoDigitos = peso >= 0.5 && peso <= 6 ? String(Math.round(peso * 1000)) : '';
  campos.racaoKg = decimal(numeros('consumo total racao')[0]);
  campos.idade = naFaixa(numeros('dade do lote')[0], 20, 80); // "Tdade" acontece
  campos.iepAurora = naFaixa(numeros(/efici\w*ncia/)[0], 100, 800);

  const mort = numeros('mortalidade', 'ajust');
  impressos.mortes = mort[0] ? lerNumero(mort[0]) : null;
  impressos.mortalidadePct = mort[1] ? lerNumero(percentual(mort[1])) : null;
  campos.mortalidadeAjustada = percentual(numeros('mortalidade ajustada')[0]) ?? '';
  campos.condenacaoTotalPct = percentual(numeros('condenacao total')[1]) ?? '';
  campos.condenacaoParcialPct = percentual(numeros('condenacao parcial')[1]) ?? '';
  const ca = numeros('conversao alimentar')[0];
  impressos.conversao = naFaixa(ca, 0.8, 3) ? lerNumero(ca) : null;
  const gmd = naFaixa(numeros('crescimento diario')[0], 20, 150);
  impressos.gmd = gmd ? lerNumero(gmd) : null;
  campos.caAjustada = numeros('alim. ajustada')[0] ?? numeros('alim ajustada')[0] ?? '';
  campos.pesoBrutoKg = decimal(numeros('peso bruto')[0]);
  campos.valorPorAve = numeros('valor por ave entregue')[0] ?? '';
  campos.precoKgBonif = numeros('kg c/ bonif')[0] ?? numeros('kg c/bonif')[0] ?? '';
  campos.trocaCama = numeros('troca cama')[0] ?? '';

  // Linha da nota: "38.000 1,8453 70.123,45" (aves, valor por ave com 4 casas, valor total). Acha mesmo sem o cabeçalho.
  for (const linha of linhas) {
    const m = linha.replace(/(\d), (\d{2})\b/g, '$1,$2').match(/^\s*\d{1,3}(?:\.\d{3})+\s+(\d+,\d{4})\s+(\d{1,3}(?:\.\d{3})*,\d{2})\D*$/);
    if (m) { impressos.valorPorAveNota = lerNumero(m[1]); impressos.valorNota = lerNumero(m[2]); }
  }
  const total = numeros('total pagar')[0];
  campos.valorRecebido = decimal(total ?? (impressos.valorNota != null ? m2(impressos.valorNota) : ''));

  // Cabeçalho: "Aviário.: 02 Lote.: 012" (a leitura pode trocar 0 por O).
  for (const linha of linhas) {
    const lote = linha.match(/\blote\s*\.?\s*:\s*([\dOolI|]+)\b/i);
    if (lote && !campos.numero) campos.numero = String(Number(corrigirDigitos(lote[1])) || '');
    const avi = linha.match(/avi.rio\s*\.?\s*:\s*([\dOolI|]+)\b/i);
    if (avi && !impressos.aviario) impressos.aviario = corrigirDigitos(avi[1]);
  }
  if (!campos.numero) campos.numero = '';

  const proc = acharRotulo(linhas, 'procedencia');
  const ultimaParte = proc ? (proc.linha.slice(proc.fim).match(/[A-Z0-9]+(?:-[A-Z0-9]+)+/i)?.[0].split('-').at(-1) ?? '') : '';
  campos.linhagem = linhagemParecida(ultimaParte);
  campos.sexo = sexoParecido(String(texto ?? ''));

  const fechamento = normal(String(texto ?? '')).includes('fechamento do lote');
  return {
    campos,
    naoLidos: OBRIGATORIOS.filter((k) => !campos[k]),
    impressos,
    ehAcerto: fechamento || rotulosAchados >= 3,
  };
}

/** Valor em reais no jeito do formulário: 70123.45 → "70123,45". */
const m2 = (n) => n.toFixed(2).replace('.', ',');

/** "COBE" → "COBB", "R0SS" → "ROSS": aceita até 1 letra diferente. */
function linhagemParecida(t) {
  const s = t.toUpperCase().replace(/0/g, 'O');
  for (const nome of ['COBB', 'ROSS', 'HUBBARD']) {
    if (s.length === nome.length && [...s].filter((c, i) => c !== nome[i]).length <= 1) return nome;
  }
  return '';
}

/** MACHO, FEMEA ou MISTO, aceitando a primeira letra perdida ("ISTO" → MISTO). */
function sexoParecido(texto) {
  const m = texto.match(/\b[A-Za-z]?(ACHO|[EÊ]MEA|ISTO)\b/i);
  if (!m) return '';
  return { ACHO: 'MACHO', EMEA: 'FEMEA', ÊMEA: 'FEMEA', ISTO: 'MISTO' }[m[1].toUpperCase()] ?? '';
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

  // Mortalidade: a porcentagem impressa é mais confiável que o número de mortes (que a leitura às vezes gruda num caractere).
  if (ok(pintos, entregues)) {
    if (impressos.mortalidadePct != null) {
      if (Math.abs(((pintos - entregues) / pintos) * 100 - impressos.mortalidadePct) > 0.05) marcar('pintos', 'entregues');
    } else if (impressos.mortes != null && Math.abs(pintos - entregues - impressos.mortes) > 0.5) marcar('pintos', 'entregues');
  }

  // Peso: peso bruto ≈ peso médio × entregues; crescimento diário ≈ peso ÷ idade.
  const bruto = lerNumero(campos.pesoBrutoKg);
  if (ok(bruto, peso, entregues) && Math.abs(bruto - peso * entregues) > bruto * 0.01) marcar('pesoDigitos', 'entregues', 'pesoBrutoKg');
  if (impressos.gmd != null && ok(peso, lerNumero(campos.idade)) && Math.abs((peso * 1000) / lerNumero(campos.idade) - impressos.gmd) > 1) marcar('pesoDigitos', 'idade');

  // Índice da Aurora: fica de 6 a 13 pontos acima do IEP do app (24 lotes reais); longe disso, foi lido errado.
  const iep = lerNumero(campos.iepAurora), idadeLote = lerNumero(campos.idade);
  const contaSuspeita = ['pintos', 'entregues', 'pesoDigitos', 'racaoKg', 'idade'].some((k) => suspeitos.has(k));
  if (!contaSuspeita && ok(iep, pintos, entregues, peso, racao, idadeLote)) {
    const viab = (entregues / pintos) * 100, conv = racao / (peso * entregues);
    const iepApp = ((viab * peso) / (idadeLote * conv)) * 100;
    if (Math.abs(iep - iepApp - 10) > 15) marcar('iepAurora');
  }

  const idade = lerNumero(campos.idade), d = dias(campos.dataAlojamento, campos.dataCarregamento);
  if (Number.isFinite(idade) && Number.isFinite(d) && Math.abs(idade - d) > 1.5) marcar('dataAlojamento', 'dataCarregamento', 'idade');

  // Valor: confere com o valor da nota e com "valor por ave × frangos entregues".
  const valor = lerNumero(campos.valorRecebido);
  if (Number.isFinite(valor)) {
    const porAve = lerNumero(campos.valorPorAve);
    if (impressos.valorNota != null && Math.abs(valor - impressos.valorNota) > 0.005) marcar('valorRecebido');
    if (impressos.valorPorAveNota != null && ok(entregues) && Math.abs(valor - impressos.valorPorAveNota * entregues) > Math.abs(valor) * 0.002 + 1) marcar('valorRecebido');
    if (Number.isFinite(porAve) && ok(entregues) && Math.abs(valor - porAve * entregues) > Math.abs(valor) * 0.01 + 1) marcar('valorRecebido');
  }
  return [...suspeitos];
}

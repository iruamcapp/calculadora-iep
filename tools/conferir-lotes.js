// Conferência local das contas das estatísticas com uma planilha de lotes reais.
// Uso: node tools/conferir-lotes.js [arquivo.csv]   (padrão: exemplos-acerto/lotes.csv, que fica fora do git)
// Colunas usadas (separador ";", ponto decimal): lote, alojamento, carregamento, pintos, entregues,
// peso_medio, idade, iep_aurora, racao_kg, total_pagar.
import { readFileSync } from 'node:fs';
import { resumo, porAno, ranking, lotesFaltando } from '../js/estatisticas.js';

const arquivo = process.argv[2] ?? new URL('../exemplos-acerto/lotes.csv', import.meta.url);
const [cabecalho, ...linhas] = readFileSync(arquivo, 'utf8').trim().split(/\r?\n/);
const col = cabecalho.split(';');
const lotes = linhas.map((linha) => {
  const v = Object.fromEntries(linha.split(';').map((x, i) => [col[i], x]));
  return {
    id: v.lote, aviarioId: 'a1', origem: 'manual', lancadoEm: `${v.carregamento}T12:00:00.000Z`,
    numero: Number(v.lote), dataAlojamento: v.alojamento, dataCarregamento: v.carregamento,
    pintos: Number(v.pintos), entregues: Number(v.entregues), pesoMedio: Number(v.peso_medio),
    racaoKg: Number(v.racao_kg), idade: Number(v.idade), valorRecebido: Number(v.total_pagar),
    extras: { iepAurora: Number(v.iep_aurora) },
  };
});

const r = (n, c = 0) => (n == null ? '—' : n.toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c }));
const geral = resumo(lotes);
console.log(`Lotes: ${geral.n} · média por lote R$ ${r(geral.mediaRecebido)} · IEP médio ${r(geral.iepMedio)} · CA média ${r(geral.caMedia, 3)} · mortalidade ${r(geral.mortalidadeMedia, 2)} %`);
for (const a of porAno(lotes, new Date().getFullYear())) {
  console.log(`${a.ano}${a.emAndamento ? ' (em andamento)' : ''}: ${a.n} lotes · média R$ ${r(a.mediaRecebido)} · IEP ${r(a.iepMedio)}`);
}
const rank = ranking(lotes, 'valor');
console.log(`Melhor lote: ${rank[0].numero} · pior lote: ${rank.at(-1).numero}`);
console.log(`Lotes faltando: ${lotesFaltando(lotes, {}, 'a1').join(', ') || 'nenhum'}`);

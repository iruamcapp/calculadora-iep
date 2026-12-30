// Lote em andamento (um por vez): alojamento, aves e mortalidade anotada dia a dia.
// As mortes são guardadas pela data ("AAAA-MM-DD"): dia sem número = pendente.
import { diasEntre, lerValor } from './lancamento.js';
import { formatar } from './numeros.js';

const MAX_DIAS = 80;

export const iniciarLote = (estado, { aviarioId, dataAlojamento, pintos }) => ({
  ...estado, aberto: { aviarioId, dataAlojamento, pintos, mortes: estado.aberto?.mortes ?? {} },
});

export const encerrarAberto = (estado) => ({ ...estado, aberto: null });

/** `valores`: { data: texto }. Texto vazio volta o dia para pendente. */
export function registrarMortes(estado, valores) {
  if (!estado.aberto) return estado;
  const mortes = { ...estado.aberto.mortes };
  for (const [data, texto] of Object.entries(valores)) {
    const n = lerValor(texto);
    if (String(texto).trim() === '') delete mortes[data];
    else if (Number.isInteger(n) && n >= 0) mortes[data] = n;
  }
  return { ...estado, aberto: { ...estado.aberto, mortes } };
}

const somarDias = (iso, n) => {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10);
};

export const totalMortes = (aberto) => Object.values(aberto.mortes).reduce((a, b) => a + b, 0);

export function situacaoAberto(aberto, hojeISO) {
  const passados = diasEntre(aberto.dataAlojamento, hojeISO);
  const dia = Number.isFinite(passados) ? Math.max(0, passados + 1) : 0;
  const dias = Array.from({ length: Math.min(dia, MAX_DIAS) }, (_, i) => {
    const data = somarDias(aberto.dataAlojamento, i);
    return { dia: i + 1, data, mortes: aberto.mortes[data] ?? null };
  });
  const mortes = totalMortes(aberto);
  return { dia, dias, mortes, pct: (mortes / aberto.pintos) * 100, pendentes: dias.filter((d) => d.mortes == null).map((d) => d.data) };
}

/** Este acerto é o do lote aberto? Mesmo aviário e carregado depois do alojamento (acertos antigos não contam). */
export const fechaOAberto = (aberto, r) => Boolean(aberto) && r.aviarioId === aberto.aviarioId
  && Boolean(r.dataCarregamento) && diasEntre(aberto.dataAlojamento, r.dataCarregamento) >= 20
  && !(Math.abs(diasEntre(aberto.dataAlojamento, r.dataAlojamento)) > 10);

/** O que não bate (ou só para conferir) entre o anotado e o acerto. */
export function compararComAcerto(aberto, r) {
  const avisos = [];
  const d = diasEntre(aberto.dataAlojamento, r.dataAlojamento);
  if (Math.abs(d) > 1) avisos.push('A data de alojamento não bate com a que você anotou ao iniciar o lote.');
  const pintos = lerValor(r.pintos), entregues = lerValor(r.entregues);
  if (pintos > 0 && pintos !== aberto.pintos) avisos.push(`As aves alojadas não batem: você anotou ${formatar(aberto.pintos, 0)}, aqui está ${formatar(pintos, 0)}.`);
  if (pintos > 0 && entregues > 0) {
    avisos.push(`Mortalidade: você anotou ${formatar(totalMortes(aberto), 0)}; pelo acerto faltaram ${formatar(pintos - entregues, 0)} aves.`);
  }
  return avisos;
}

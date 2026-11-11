// Leitura e formatação de números no padrão brasileiro.

/** Lê "1.234,5", "95.200" ou "1234.5". Devolve NaN se vazio ou inválido. */
export function lerNumero(texto) {
  let s = String(texto ?? '').trim().replace(/\s/g, '');
  if (!s) return NaN;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return Number(s);
}

export function formatar(n, casas) {
  return n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

/** Mantém só os dígitos (gramas) e mostra em kg: "2850" → "2,850". */
export function mascaraPeso(texto) {
  const digitos = String(texto ?? '').replace(/\D/g, '').replace(/^0+/, '');
  if (!digitos) return '';
  const p = digitos.padStart(4, '0');
  return `${p.slice(0, -3)},${p.slice(-3)}`;
}

export function pesoEmKg(digitos) {
  return digitos ? Number(digitos) / 1000 : NaN;
}

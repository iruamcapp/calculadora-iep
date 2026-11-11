// Textos de acerto INVENTADOS (nomes, números e códigos fictícios), no formato que a leitura de texto devolve.

// Leitura limpa. Números coerentes: CA = 175.300 / (3,100 × 38.000) = 1,488; mortalidade = 2.000 / 40.000 = 5,000 %.
export const acertoLimpo = `COOPERATIVA CENTRAL AURORA ALIMENTOS Página 3 de 9
Fechamento do lote campo
COOPERATIVA EXEMPLO VILA EXEMPLO Unidade abate: 99 FRIG. EXEMPLO
12345 PRODUTOR EXEMPLO Propriedade.: 01 Aviário.: 02 Lote.: 012
Procedência..: AURORA-00-0000-000-ROSS Técnico: 0000000 - TECNICO EXEMPLO
Data alojamento...........: 01/03/2024 10:00 Idade do lote...........: 40,25
Data inicio carregamento..: 10/04/2024 08:00 Bonificação idade abate.: 0,00%
Pintos fornecidos.........: 40.000 Tipo ave................: PESADO-CLIM
Frangos entregues.........: 38.000 Sexo....................: MACHO
Mortalidade...............: 2000 5,000% Troca cama..............: 3
Mortalidade Ajustada......: 1,250% Peso médio vivo.........: 3,100
Condenação total..........: 150 0,395% Crescimento diário (GR).: 77,02
Condenação parcial........: 3000 7,895% Conversão alimentar (KG): 1,488
Contusões/fraturas........: 500 1,316% Conversão alim. Ajustada: 1,45
Consumo total ração.......: 175.300,00
Peso bruto................: 117.800,00 Índice eficiência.......: 512
(=) Total do lote..............: 450.000,00 ( - ) Seguro........: 2.000,00
(=) Total pagar c/contribuições..: 70.123,45
Valor por ave entregue.......: 1,85
Preço por KG c/ bonif........: 4,10
Dados para nota de pagamento
Numero de aves Valor por ave Valor total da nota
38.000 1,8453 70.123,45`;

// Mesmo acerto com os erros típicos da leitura: letras no lugar de números, pontilhado sujo,
// "%" lido como "4", espaço no meio do valor, linhagem com uma letra trocada, rótulo do total embaralhado.
export const acertoComErros = `COOPERATIVA CENTRAL AURORA ALIMENTOS Página 3 de 9
Fechamento do lote campo
12345 PRODUTOR EXEMPLO Propriedade.: 01 Aviário.: O2 Lote.: Ol2
Procedência..: AURORA-00-0000-000-R0SS Técnico: 0000000 - TECNICO EXEMPLO
Data alojamento.....111000 01/03/2024 10:00 Idade do lote.....1111100 40,25
Data inicio carregamento..: 10/04/2024 08:00 Bonificação idade abate.: 0,00%
Pintos fornecidos.....11...: 40.000 Tipo ave..iliiii oo PESADO-CLIM
Frangos entregues.....11100 38.000 Menossa ns cent red A MACHO
Mortalidade. ..iili cao 2000 — 5,0004 Troca cama. ill ano 3
Mortalidade Ajustada......: 1,2504 Peso médio vivo. ..11110 3,100
Condenação total.....111008 150 —0,3954 Crescimento diário (GR).: 77,02
Condenação parcial.....1100 3000 — 7,8954 Conversão alimentar (KG): 1,488
Consumo total ração....1.1: 175.300,00
PESO DIES va eco ir 117.800,00 Índice eficiência.......: 512
—I(Z Total pagar c/contribuições..: — 70.123, 45:
Dados para nota de pagamento
Numero de aves Valor por ave Valor total da nota
38.000 1,8453 70.123, 45`;

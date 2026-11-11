# Desenho: Lotes, histórico e estatísticas

> Data: 2026-11-11 · Situação: **aprovado pelo produtor em 2026-11-11**
> Continua o app de IEP (`docs/superpowers/specs/2026-11-11-app-iep-design.md`).

## O que muda, em uma frase

O app deixa de ser "uma calculadora que guarda lotes" e passa a ser **o caderno de lotes da granja**: o centro é lançar cada lote e ver histórico, gráficos e comparações; a calculadora de IEP vira uma ferramenta de apoio.

## Entrega em 2 partes

**Parte 1 (este desenho, detalhado):**
1. Nova organização do app em 4 abas.
2. Lançar lote à mão.
3. Aviso de lote faltando na sequência.
4. Aba Estatísticas: resumo, gráfico por lote, ano contra ano, ranking, comparar 2 lotes.
5. Calculadora simples (só faz a conta, não guarda).
6. O app chega sem lotes: o produtor lança os seus para testar.

**Parte 2 (depois, desenho próprio):** importar o acerto da Aurora em PDF ou imagem, lido no próprio celular, com tela de conferência antes de salvar. O formulário da Parte 1 já é a tela de conferência da Parte 2: o importador só vai preencher os campos sozinho.

## As 4 abas

| Aba | O que tem |
|---|---|
| **Lotes** (abre aqui) | Botão "Lançar lote", aviso de lote faltando, lista dos lotes do mais novo para o mais velho, filtro por aviário. Tocar num lote abre os detalhes, com Editar e Excluir. |
| **Estatísticas** | Resumo, gráficos, ano contra ano, ranking e comparação (ver abaixo). |
| **Calculadora** | A conta de IEP de hoje, sem guardar nada e sem "Finalizar lote". |
| **Configurações** | Aviários, limites de classificação, cópia de segurança (como hoje). |

## Lançar lote à mão

**Obrigatórios** (o que os gráficos precisam):
aviário · nº do lote · data de alojamento · data de início do carregamento · pintos alojados · frangos entregues · peso médio (kg) · ração total consumida (kg) · valor recebido (R$, o "Total pagar c/ contribuições" do acerto).

**O app calcula sozinho:** mortalidade %, idade (dias entre alojamento e carregamento, aceitando correção), conversão alimentar, ganho diário e IEP pela conta do app.

**"Mais detalhes" (opcional, fechado por padrão)**, com os rótulos iguais aos do acerto: índice de eficiência da Aurora, linhagem (COBB/ROSS/HUBBARD/outra), sexo (macho/fêmea/misto), idade do acerto, conversão ajustada, mortalidade ajustada, condenação total % e parcial %, peso bruto (kg), valor por ave, preço por kg c/ bonificação, troca de cama, observações.

**Regras:**
- Se o lote já existe (mesmo aviário e mesmo número), o app avisa e pergunta se quer **substituir** ou **cancelar**.
- Números no jeito brasileiro ("1.234,56"), como no resto do app.
- Avisos de conferência sem bloquear: entregues maior que alojados, carregamento antes do alojamento, valores muito fora do comum.
- Os lotes que já foram finalizados na calculadora antiga continuam na lista, com os números que têm (sem valor recebido, até o produtor editar e completar).

## Qual IEP vale

Em toda a parte de estatísticas vale o **índice de eficiência da Aurora** (é o que entra no pagamento). Se um lote não tiver esse número, o app usa a conta dele e mostra o lote com uma marca "IEP calculado pelo app".

## Aviso de lote faltando

- Olha cada aviário separado (cada um tem sua numeração).
- Se a lista pula um número (ex.: 7 → 9), aparece no topo da aba Lotes: "Falta o lote 8 do Aviário 1" com **Lançar** (abre o formulário já com aviário e número) e **Não existe** (o aviso some para sempre — é o caso do lote 8 de hoje).
- Só avisa sobre buracos entre o primeiro e o último lote lançado.

## Estatísticas

- **Filtro no topo:** aviário (todos ou um) e período (todos os anos ou um ano).
- **Ano de cada lote** = ano do início do carregamento (quando o lote é pago).
- **Resumo:** recebido no período, média recebida por lote, IEP médio, conversão média, mortalidade média.
- **Gráfico por lote:** barras em ordem de lote; o produtor troca o que vê entre valor recebido, IEP, conversão, mortalidade e peso médio. Linha da média. Tocar numa barra mostra o lote.
- **Ano contra ano:** tabela e gráfico com a média de cada ano (recebido por lote, total recebido, IEP, conversão, mortalidade, nº de lotes). O ano em andamento aparece marcado "em andamento".
- **Ranking:** lotes do melhor para o pior, por valor recebido ou por IEP; destaque para o melhor e o pior.
- **Comparar 2 lotes:** escolhe dois lotes; os números ficam lado a lado com setinha verde (melhorou) ou vermelha (piorou), sabendo que em conversão e mortalidade "menor é melhor".
- Gráficos desenhados pelo próprio app (leve, funciona sem internet, nada de serviço externo).
- Com menos de 2 lotes, a aba explica o que vai aparecer e oferece "Lançar lote".

### Gráficos e movimento (aprovado na Etapa 3, rascunho em `docs/rascunhos/telas-parte1.html`)

- **Cores conferidas para daltonismo:** melhor = azul (#1565c0 claro / #4f8fd9 escuro), pior = laranja (#c2410c / #d9692e), demais lotes em cinza-esverdeado; sempre com a palavra "melhor"/"pior" junto (cor nunca sozinha).
- **Forma:** valor recebido e IEP em barras a partir do zero; conversão, mortalidade e peso em pontos ligados com eixo aproximado. Grade com 3 linhas finas.
- **Números escritos só** no melhor, no pior e no último lote; o resto ao tocar (celular), passar o mouse ou focar pelo teclado. Área de toque de cada lote com pelo menos 28 px; com muitos lotes, o gráfico rola para o lado.
- **Ano em andamento:** barra só com contorno tracejado e a palavra "em andamento".
- **Movimento com GSAP** (arquivo local `js/vendor/gsap.min.js`, 3.13.0, carregado só na aba Estatísticas): gráfico se monta ao abrir (< 0,5 s, barras em sequência); troca de medida/filtro em 0,3 s, seguindo de onde estava; números do resumo contam em 0,5 s só ao abrir; ranking desliza em 0,3 s; barras da comparação em 0,3 s; balão do toque em 0,15 s. Na aba Lotes: lote recém-salvo pisca de leve; aviso de lote faltando some suavemente; "Mais detalhes" abre deslizando; botões afundam de leve ao tocar.
- **Sem animação:** lista de lotes ao abrir o app e a calculadora.
- **"Reduzir movimento" ligado:** nada muda de lugar; só aparecer/sumir rápido.

## Os 24 lotes do produtor

O app chega **vazio**: o próprio produtor vai lançar os seus 24 lotes, para testar o app de verdade. Os 24 lotes da planilha particular (`exemplos-acerto/lotes.csv`) servem só para os testes feitos durante a construção, no computador, e nunca vão para o git nem para o app publicado.

## Por dentro (para o plano)

- **Dados:** cada lote passa a ter um registro único com: id, aviário, origem (`manual`, `calculadora-antiga`, depois `acerto`), campos obrigatórios, campos opcionais, IEP da Aurora, quando foi lançado. Lotes faltantes marcados "não existe" ficam guardados por aviário.
- **Mudança de versão dos dados (1 → 2) com migração:** hoje o app volta ao zero se a versão não for 1, então a migração é obrigatória e testada — os lotes do histórico atual viram lotes `calculadora-antiga`, os lotes em andamento da calculadora são descartados (a calculadora não guarda mais). Cópias de segurança antigas (versão 1) continuam podendo ser restauradas, passando pela mesma migração.
- **Contas das estatísticas** em arquivo próprio, separado das telas, com testes automáticos usando os 24 lotes como gabarito (os testes leem um arquivo de exemplo com números inventados; os dados reais ficam fora do git).
- Reaproveitar `lerNumero` (`js/numeros.js`) e a conta de IEP (`js/calculo.js`).
- Subir o `CACHE` do `sw.js` e incluir os arquivos novos.

## Fica de fora agora

Importar PDF/imagem (Parte 2) · outras integradoras · custos da granja e lucro de verdade · nuvem e vários usuários · exportar relatório.

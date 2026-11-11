# Desenho: importar o acerto da Aurora (Parte 2)

> Data: 2026-11-11 · Situação: **aprovado pelo produtor em 2026-11-11**
> Continua `docs/superpowers/specs/2026-11-11-historico-estatisticas-design.md` (Parte 1, publicada).

## O que faz, em uma frase

O produtor escolhe um ou vários acertos da Aurora ("Fechamento do lote campo") em PDF ou imagem; o app lê os números **no próprio celular, de graça e sem mandar nada para fora**, e abre o formulário de lançamento já preenchido para conferir, um acerto depois do outro.

## Decisões do produtor (Etapa 1)

- **Vários acertos de uma vez**, conferidos um depois do outro.
- **Número não lido** → campo em branco com "Não consegui ler, confira no acerto"; se for obrigatório, não deixa salvar até preencher.
- **Conferência das contas**: o app refaz as contas com os números lidos e compara com o que está impresso; se não bater, marca os campos em amarelo com "Confira este número".
- Só o formato da Aurora por enquanto (outras integradoras: lançamento à mão).

## Teste de viabilidade (feito, local)

Leitura de texto (Tesseract.js, português) em 2 prints reais: leu certo datas, pintos, entregues, peso médio, conversão, ração, índice de eficiência, valor a pagar e número do lote. Erros típicos: letras parecidas ("COBB" → "COBE", "01" → "Ol"), "%" lido como "4" (1,315% → "1,3154"), um rótulo embaralhado ("Peso bruto" não achado). Cerca de 4 s por imagem no computador; no celular, estimado em 8 a 15 s.

## Como funciona para o produtor

1. Na aba **Lotes**, botão **"Importar acertos"** ao lado de "+ Lançar lote". Abre o seletor de arquivos do celular (aceita PDF, JPG e PNG, vários de uma vez; o Google Drive aparece ali).
2. Se houver mais de um aviário: "Estes acertos são de qual aviário?" O app lembra a resposta para o número de aviário que vem no acerto ("Aviário: 01").
3. **Lendo**: tela com barra de progresso "Lendo acerto 3 de 24…" e botão **Cancelar**. Na primeira importação, o app baixa a ferramenta de leitura (cerca de 5 a 10 MB, uma vez só; precisa de internet). Depois funciona sem internet.
4. **Conferência**: abre o formulário de lançamento já preenchido, com o título "Acerto 3 de 24" e o nome do arquivo. Em cima, **"Ver o acerto"** mostra a imagem ou página do acerto (no computador e no celular deitado, ao lado do formulário), para comparar sem sair da tela.
   - Campos lidos aparecem preenchidos.
   - Campos não lidos: em branco, com "Não consegui ler, confira no acerto".
   - Campos que a conferência das contas apontou: borda amarela e "Confira este número".
   - Botões: **"Salvar e ir para o próximo"**, **"Pular este acerto"**, **"Parar a importação"**.
   - Lote já existente no aviário: a mesma pergunta de hoje ("Já existe o lote 19… Substituir?").
5. **Fim**: resumo "18 lotes salvos, 2 pulados" com os nomes dos arquivos pulados (para lançar à mão ou tentar de novo).
- Os acertos são conferidos em ordem de número de lote. Os arquivos **não ficam guardados** no app (só os números), por espaço e privacidade.

## O que o app lê de cada acerto

Rótulos do acerto → campo do formulário:

| Acerto | Campo |
|---|---|
| Lote | Número do lote |
| Aviário | (para escolher o aviário) |
| Data alojamento / Data inicio carregamento | Datas (só o dia) |
| Pintos fornecidos / Frangos entregues | Pintos / Entregues |
| Peso médio vivo | Peso médio |
| Consumo total ração (ou "Total consumo ração") | Ração consumida |
| Idade do lote | Idade (com decimais, como no acerto) |
| Total pagar c/contribuições (ou "Valor total da nota") | Valor recebido |
| Índice eficiência | IEP da Aurora |
| Procedência (fim: COBB/ROSS/HUBBARD) / Sexo | Linhagem / Sexo |
| Conversão alim. Ajustada, Mortalidade Ajustada %, Condenação total % e parcial %, Peso bruto, Valor por ave entregue, Preço por KG c/ bonif., Troca cama | "Mais detalhes" |

Leitura tolerante: números no jeito brasileiro (com espaço perdido no meio, como "91.856, 62"), letras parecidas com números (O→0, l→1), pontilhados e lixo entre rótulo e número, nome da linhagem com uma letra trocada.

## Conferência das contas (o que vira "Confira este número")

| Conta | Campos marcados se não bater |
|---|---|
| Conversão = ração ÷ (peso médio × entregues) contra a "Conversão alimentar" impressa (folga 0,01) | ração, peso médio, entregues |
| Mortalidade = (pintos − entregues) ÷ pintos contra a "%" impressa da mortalidade (folga 0,05 ponto) | pintos, entregues |
| Mortes impressas = pintos − entregues | pintos, entregues |
| Idade ≈ dias entre as datas (folga 1,5 dia) | datas, idade |
| "Total pagar c/contribuições" = "Valor total da nota" | valor recebido |

## Por dentro (para o plano)

- **`js/acerto.js`** (sem tela, testado): `lerAcerto(texto) → { rascunho parcial, naoLidos[], impressos{conversão, mortalidade %, mortes, valorNota…} }` e `conferirAcerto(rascunho, impressos) → campos suspeitos`. Testes com textos de exemplo **inventados** no formato da leitura (inclusive com os erros típicos acima).
- **`js/leitor.js`**: carrega as ferramentas só ao importar. PDF com texto → PDF.js extrai o texto (rápido e exato). Imagem, ou PDF que é só imagem → desenha a página e passa pela leitura de texto (Tesseract.js, português).
- Ferramentas copiadas para `js/vendor/` (sem depender de outro site). Por serem grandes, **não** entram na lista de arquivos baixados ao instalar o app: o service worker as guarda **na primeira importação** (as demais telas continuam leves).
- Lotes importados: `origem: 'acerto'` (já aceita nos dados v2).
- **Conferência local com os 24 acertos reais** (fora do git): script que lê as 24 imagens e compara com `exemplos-acerto/lotes.csv`, mostrando quantos campos acertou. Meta: todos os obrigatórios certos ou marcados (em branco/amarelo) — nunca um número errado sem marca.

## Fica de fora agora

Fotos tortas ou com sombra (a leitura pode falhar; o campo vem em branco) · outras integradoras · guardar o arquivo do acerto no app · ler a 2ª página (condenas).

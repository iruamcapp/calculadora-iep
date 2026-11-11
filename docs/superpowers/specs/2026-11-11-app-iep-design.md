# App de IEP do lote — Desenho

Acordado com o produtor em sessão de perguntas em 2026-11-11.

## Geral
- Usuário: o produtor, no celular.
- Web app (PWA) publicado no GitHub Pages, instalável e funcionando offline.
- 3 abas fixas no rodapé: **Lote atual**, **Histórico**, **Configurações**.
- Cada aviário tem seu próprio lote em andamento e seu próprio histórico.
- Fora desta versão: gráfico.

## Fórmulas
- Aves entregues = aves alojadas − aves mortas e descartadas
- Peso total (kg) = peso médio (kg) × aves entregues
- Ração consumida (kg):
  - modo **Por entrega**: soma das entregas − sobra (sobra opcional, vazio = 0)
  - modo **Total consumido**: valor digitado (já líquido, sem campo de sobra)
- Viabilidade (%) = entregues ÷ alojadas × 100; Mortalidade (%) = 100 − viabilidade
- CA = ração consumida ÷ peso total
- GMD (g/dia) = peso médio × 1000 ÷ idade
- IEP = (viabilidade × peso médio) ÷ (idade × CA) × 100

## Aba Lote atual
- Seletor de aviário no topo; mostra/edita o lote em andamento daquele aviário. Tudo salvo no aparelho na hora em que é digitado.
- Campos: Número do lote; Data de alojamento (opcional); Aves alojadas; **Aves mortas e descartadas** (dica: "soma das mortes e dos descartes na granja"); **Peso médio (kg)** — digita só números, a vírgula fica antes dos 3 últimos dígitos (2850 → 2,850); Idade média de abate (dias); Ração com seletor de modo:
  - **Por entrega**: lista de entregas em kg com data opcional, cada uma editável e excluível, total somado embaixo, mais campo **Sobra (kg)**.
  - **Total consumido**: um campo único.
- Índices (viabilidade, mortalidade, peso médio, CA, GMD, IEP + classificação colorida) atualizam enquanto digita; sem botão Calcular.
- **Finalizar lote**: só com campos obrigatórios válidos (aves alojadas, mortas e descartadas, peso médio, idade, ração); pede confirmação; grava no histórico do aviário com data de finalização, IEP e classificação daquele momento; limpa o lote daquele aviário.

## Aba Histórico
- Seletor: um aviário ou "Todos os aviários"; lembra a última escolha.
- Lista do mais novo para o mais antigo: aviário, lote, data de finalização, IEP, classificação.
- Tocar abre os detalhes completos, incluindo as entregas de ração.
- Pode excluir (com confirmação); não pode editar.
- Lotes antigos mantêm a classificação gravada mesmo que os limites mudem.

## Aba Configurações
- Aviários: adicionar, renomear, excluir. Começa com "Aviário 1". Excluir avisa que lote em andamento e histórico dele são apagados e pede confirmação.
- Classificação: produtor define os limites de Excelente, Bom e Médio (em ordem: Excelente > Bom > Médio); Ruim = abaixo de Médio. Padrão 400 / 350 / 300, botão "Restaurar padrão".
- Backup: "Exportar backup" (baixa arquivo) e "Importar backup".

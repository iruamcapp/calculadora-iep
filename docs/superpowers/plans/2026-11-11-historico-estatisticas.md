# Lotes, histórico e estatísticas (Parte 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (execução Native, escolhida pelo produtor) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transformar o app de IEP no caderno de lotes da granja: lançar lote à mão, aviso de lote faltando, aba Estatísticas e calculadora simples.

**Architecture:** Contas e regras em módulos sem tela (`js/lancamento.js`, `js/estatisticas.js`, `js/estado.js`), testados com `node --test`; telas em `js/ui/*.js` usando o ajudante `el()` de `js/ui/comum.js`. Dados mudam da versão 1 para a 2 com migração; o lote passa a guardar números (não texto). Gráficos em SVG desenhado pelo app.

**Tech Stack:** HTML/CSS/JS puro (módulos ES), localStorage, service worker, `node --test`. Única biblioteca: GSAP 3.13.0 em `js/vendor/gsap.min.js` (gratuita, local, só na aba Estatísticas). Gráficos e movimento: seguir a seção "Gráficos e movimento" do spec e o rascunho `docs/rascunhos/telas-parte1.html` (o código de `criarGrafico` do rascunho é o ponto de partida de `js/ui/grafico.js`).

**Spec:** `docs/superpowers/specs/2026-11-11-historico-estatisticas-design.md`

## Global Constraints

- Todo texto na tela em português simples, sem termos técnicos.
- Números no padrão brasileiro: ler com `lerNumero`, mostrar com `formatar` (`js/numeros.js`).
- Custo zero: nenhum serviço externo; a única biblioteca é a GSAP guardada no próprio app; tudo funciona sem internet.
- O app publicado chega **sem lotes**. Nada de `exemplos-acerto/` entra no git (repositório público); dados reais só em conferências locais.
- Ano do lote = ano da data de início do carregamento.
- IEP usado nas estatísticas = índice de eficiência da Aurora; sem ele, a conta do app, com a marca "IEP calculado pelo app".
- Cada aviário tem sua própria numeração de lotes.
- Trabalhar no branch `feat/lotes-estatisticas`; push e publicação só com OK explícito do produtor.
- Visual das telas (Tasks 4–6) segue os rascunhos aprovados na Etapa 3; este plano fixa comportamento e estrutura.
- Testes: `npm test` (no PowerShell do produtor: `node --test tests/*.test.js`).

## Review Focus

1. **Celular com dados da versão 1 abre a versão nova** → nenhum lote finalizado se perde; aparecem na aba Lotes como "calculadora-antiga". (Task 2: `migra v1 sem perder lotes`, `carregar migra v1 guardado`.)
2. **Números digitados de vários jeitos** ("37.816", "1.234,56", "R$ 64.633,75", " 530 ") → lidos certo; "abc" vira erro no campo. (Task 1: `lê valor com R$ e pontos`.)
3. **Lote antigo sem valor recebido** → fora das médias de valor e do ranking por valor, mas conta no IEP médio; nada vira NaN na tela. (Task 3: `resumo ignora lotes sem valor`.)
4. **Lançar um número que já existe no mesmo aviário** → pergunta se substitui; editar o próprio lote não dispara o aviso; mesmo número em outro aviário é permitido. (Task 2: `acharDuplicado`.)
5. **Período/aviário sem lotes ou com 1 lote** → resumo sem divisão por zero (médias `null`, tela mostra "—"); comparar exige 2 lotes. (Task 3: `resumo de lista vazia`.)

---

### Task 1: Regras do lançamento (`js/lancamento.js`)

**Files:**
- Create: `js/lancamento.js`
- Create: `tests/lancamento.test.js`
- Modify: `tests/dados.js` (adicionar `rascunhoExemplo` e `lotesExemplo`, números inventados)

**Interfaces:**
- Consumes: `lerNumero`, `pesoEmKg` de `js/numeros.js`.
- Produces:
  - `rascunhoVazio(aviarioId: string, numero = ''): Rascunho` — todos os campos texto `''`, `idadeEditada: false`.
  - `Rascunho` = `{ aviarioId, numero, dataAlojamento, dataCarregamento, pintos, entregues, pesoDigitos, racaoKg, valorRecebido, idade, idadeEditada, iepAurora, linhagem, sexo, caAjustada, mortalidadeAjustada, condenacaoTotalPct, condenacaoParcialPct, pesoBrutoKg, valorPorAve, precoKgBonif, trocaCama, observacoes }` (texto, exceto `idadeEditada`).
  - `diasEntre(inicioISO: string, fimISO: string): number` — dias inteiros (NaN se faltar data).
  - `idadeSugerida(r: Rascunho): string` — `diasEntre` como texto, `''` se inválido.
  - `lerValor(texto): number` — `lerNumero` depois de tirar `R$` e espaços.
  - `validarRascunho(r): Array<{campo, mensagem, tipo:'vazio'|'invalido'}>` — obrigatórios: `aviarioId`, `numero` (inteiro > 0), `dataAlojamento`, `dataCarregamento`, `pintos`, `entregues`, `pesoDigitos`, `racaoKg` (> 0), `valorRecebido` (número finito), `idade` (> 0); opcionais numéricos, se preenchidos, têm de ser número; `entregues` não pode ser 0.
  - `avisosRascunho(r): string[]` — não bloqueiam: entregues > pintos; carregamento antes do alojamento; peso médio fora de 1,5–4,5 kg; conversão fora de 1,2–2,2; mortalidade > 20 %; idade fora de 25–60 dias.
  - `rascunhoParaLote(r, { id, origem, lancadoEm }): Lote` — lança erro se `validarRascunho` não vazio.
  - `Lote` = `{ id, aviarioId, origem: 'manual'|'calculadora-antiga', lancadoEm, numero: number|null, dataAlojamento, dataCarregamento, pintos, entregues, pesoMedio, racaoKg, idade, valorRecebido: number|null, extras }`; `extras` = objeto com as chaves opcionais do Rascunho; numéricas viram `number|null`, `linhagem`/`sexo`/`observacoes` texto (`''` se vazio).
  - `loteParaRascunho(lote: Lote): Rascunho` — inverso (números com `formatar` pt-BR, `pesoDigitos` em gramas, `idadeEditada: true`).
  - `indicadores(lote: Lote): { viabilidade, mortalidade, ca, gmd, iepApp, iep, iepCalculado: boolean }` — `ca = racaoKg / (pesoMedio * entregues)`, `iepApp = viabilidade * pesoMedio / (idade * ca) * 100`, `iep = extras.iepAurora ?? iepApp`, `iepCalculado = extras.iepAurora == null`.

- [ ] **Step 1: Escrever os testes que falham** em `tests/lancamento.test.js`:
  - `diasEntre conta dias`: `diasEntre('2022-08-08','2022-09-17') === 40`; `diasEntre('','2022-09-17')` é NaN.
  - `lê valor com R$ e pontos`: `lerValor('R$ 64.633,75') === 64633.75`; `lerValor(' 530 ') === 530`; `lerValor('37.816') === 37816`; `lerValor('abc')` é NaN.
  - `rascunho vazio tem todos os obrigatórios faltando`: os campos com erro `tipo:'vazio'` em `validarRascunho(rascunhoVazio('a'))` são exatamente `numero, dataAlojamento, dataCarregamento, pintos, entregues, pesoDigitos, racaoKg, valorRecebido, idade`.
  - `rascunho de exemplo é válido e vira lote`: `rascunhoExemplo` (lote 1 inventado: 39.000 pintos, 37.816 entregues, peso 3,138, ração 175.294, idade 39,68, valor 64.633,75, iepAurora 530) → `validarRascunho` vazio; `rascunhoParaLote(...)` tem `numero === 1`, `pesoMedio === 3.138`, `valorRecebido === 64633.75`, `extras.iepAurora === 530`.
  - `número do lote precisa ser inteiro positivo`: `'0'`, `'2,5'`, `'x'` dão erro em `numero`.
  - `indicadores do lote`: com `rascunhoExemplo` → `ca` ≈ 1,477 (±0,001), `mortalidade` ≈ 3,036 (±0,001), `iep === 530`, `iepCalculado === false`; sem `iepAurora` → `iep === iepApp` e `iepCalculado === true`.
  - `avisos não bloqueiam`: entregues 40.000 com pintos 39.000 → `avisosRascunho` tem 1 aviso e `validarRascunho` vazio.
  - `ida e volta`: `rascunhoParaLote(loteParaRascunho(lote))` igual a `lote` (mesmos `id`, `origem`, `lancadoEm`).

- [ ] **Step 2: Rodar e ver falhar** — `npm test` → FAIL "Cannot find module ../js/lancamento.js".
- [ ] **Step 3: Implementar `js/lancamento.js`** com as funções acima. `diasEntre` usa `Date.UTC` a partir de `YYYY-MM-DD` (sem fuso). Peso entra pela máscara de gramas, como na calculadora (`pesoEmKg`).
- [ ] **Step 4: Rodar e ver passar** — `npm test` → todos PASS.
- [ ] **Step 5: Commit** — primeiro `git checkout -b feat/lotes-estatisticas` (se ainda estiver em `main`); depois `git add js/lancamento.js tests/lancamento.test.js tests/dados.js` · `git commit -m "feat: regras do lançamento de lote"`

### Task 2: Dados versão 2, migração e cópia de segurança

**Files:**
- Modify: `js/estado.js` (reescrever a parte de lotes/histórico), `js/backup.js`
- Modify: `tests/estado.test.js`, `tests/backup.test.js`

**Interfaces:**
- Consumes: `Lote`, `rascunhoParaLote` (Task 1); `lerNumero` de `js/numeros.js`.
- Produces (em `js/estado.js`):
  - Estado v2 = `{ versao: 2, aviarios: [{id,nome}], lotes: Lote[], naoExistem: { [aviarioId]: number[] }, limites, prefs: { aviarioLotes: string, aviarioEstat: string, anoEstat: string } }` (`'todos'` nos filtros).
  - `estadoInicial()`, `ehEstadoValido(obj)` (só v2), `migrarV1(obj): EstadoV2`, `carregar(storage)` (v2 válido → usa; v1 válido → `migrarV1`; senão inicial), `salvar`, `CHAVE` (continua `'iep-app-v1'`, para achar os dados antigos).
  - `adicionarAviario`, `renomearAviario`, `excluirAviario` (remove também os lotes e o `naoExistem` do aviário; ajusta `prefs`).
  - `salvarLote(estado, lote): Estado` — insere ou substitui pelo `id`.
  - `acharDuplicado(estado, aviarioId, numero, ignorarId?): Lote|undefined`.
  - `excluirLote(estado, id)`, `marcarNaoExiste(estado, aviarioId, numero)`.
  - `listarLotes(estado, filtroAviario): Lote[]` — mais novo primeiro: `dataCarregamento` desc, depois `numero` desc, depois `lancadoEm` desc.
  - Saem: `lotes` (rascunhos por aviário), `atualizarLote`, `finalizarLote`, `historico`, `excluirDoHistorico`, `listarHistorico`.
- Produces (em `js/backup.js`): `exportarBackup` grava `versao: 2`; `importarBackup` aceita estado v2 ou v1 (v1 passa por `migrarV1`).

Migração de cada item do histórico v1 → `Lote`: `id` e `aviarioId` iguais; `origem: 'calculadora-antiga'`; `lancadoEm = finalizadoEm`; `numero` = inteiro se o texto for só dígitos, senão `null`; `dataAlojamento` igual; `dataCarregamento: ''`; `pintos = resultado.alojadas`; `entregues`, `pesoMedio` de `resultado`; `racaoKg = resultado.consumo`; `idade = lerNumero(lote.idade)`; `valorRecebido: null`; `extras` vazio. Lotes em andamento da v1 são descartados. `limites` mantidos; `prefs.aviarioLotes = prefs.aviarioHistorico`.

- [ ] **Step 1: Reescrever os testes** de `tests/estado.test.js` (manter os de aviário, adaptados) e adicionar:
  - `migra v1 sem perder lotes`: estado v1 com 2 aviários, 2 itens no histórico (um com `numero: '12'`, outro `numero: 'L3'`) → v2 válido, 2 lotes, `numero` 12 e `null`, `origem 'calculadora-antiga'`, limites iguais.
  - `carregar migra v1 guardado`: storage com JSON v1 → `carregar` devolve v2 com os lotes.
  - `carregar com lixo volta ao inicial`.
  - `acharDuplicado`: mesmo aviário e número → acha; com `ignorarId` do próprio → `undefined`; outro aviário → `undefined`.
  - `excluir aviário leva os lotes e os não-existem`.
  - `listarLotes ordena do mais novo`: lotes de 2024, 2026, 2025 → 2026, 2025, 2024.
  - `salvarLote substitui pelo id`.
- [ ] **Step 2:** Em `tests/backup.test.js`: `exporta v2 e importa de volta`; `importa backup v1 antigo migrando`; arquivo inválido continua com a mensagem atual.
- [ ] **Step 3: Rodar e ver falhar** — `npm test` → FAIL nos testes novos.
- [ ] **Step 4: Implementar** `js/estado.js` e `js/backup.js` conforme as interfaces. Manter funções puras (devolvem objeto novo). A validação v1 antiga (`ehLoteValido`, `ehItemHistoricoValido`) fica só para reconhecer dados v1 antes de migrar.
- [ ] **Step 5: Rodar e ver passar** — `npm test` → todos PASS. (As telas antigas quebram até a Task 4; tudo bem dentro do branch.)
- [ ] **Step 6: Commit** — `git add js/estado.js js/backup.js tests/estado.test.js tests/backup.test.js` · `git commit -m "feat: dados versão 2 com migração dos lotes antigos"`

### Task 3: Contas das estatísticas (`js/estatisticas.js`)

**Files:**
- Create: `js/estatisticas.js`, `tests/estatisticas.test.js`
- Create: `tools/conferir-lotes.js` (conferência local; lê `exemplos-acerto/lotes.csv`, não contém dados)

**Interfaces:**
- Consumes: `Lote`, `indicadores` (Task 1).
- Produces:
  - `anoDoLote(lote): number` — ano de `dataCarregamento`; sem data, ano de `lancadoEm`.
  - `filtrar(lotes, { aviario: string, ano: string }): Lote[]` (`'todos'` = sem filtro).
  - `anosDisponiveis(lotes): number[]` crescente.
  - `resumo(lotes): { n, totalRecebido, mediaRecebido, iepMedio, caMedia, mortalidadeMedia }` — média simples por lote; valores só dos lotes com `valorRecebido != null`; lista vazia → `n: 0` e médias `null`.
  - `porAno(lotes, anoAtual: number): Array<resumo & { ano, emAndamento }>` crescente.
  - `MEDIDAS` = `{ valor: {rotulo:'Valor recebido', menorEhMelhor:false}, iep: {rotulo:'IEP', false}, ca: {rotulo:'Conversão alimentar', true}, mortalidade: {rotulo:'Mortalidade', true}, pesoMedio: {rotulo:'Peso médio', false}, idade: {rotulo:'Idade', true} }`.
  - `valorDe(lote, medida): number|null`.
  - `serie(lotes, medida): Array<{ lote, valor }>` — ordem crescente de `dataCarregamento`/`numero`, sem lotes com valor `null`.
  - `ranking(lotes, medida: 'valor'|'iep'): Lote[]` — do melhor para o pior, sem `null`.
  - `comparar(a, b): Array<{ medida, a, b, diferenca, melhorou: boolean|null }>` — `melhorou` de b em relação a a, respeitando `menorEhMelhor`; `null` se faltar valor ou forem iguais.
  - `lotesFaltando(lotes, naoExistem, aviarioId): number[]` — números ausentes entre o menor e o maior número do aviário, sem os marcados "não existe"; ignora `numero: null`.

- [ ] **Step 1: Testes que falham** em `tests/estatisticas.test.js` usando `lotesExemplo` (5 lotes inventados, 2 anos, um sem `valorRecebido`, um sem `iepAurora`):
  - `ano vem do carregamento`: lote alojado em 2025-12-03 e carregado em 2026-01-15 → 2026.
  - `resumo ignora lotes sem valor`: `mediaRecebido` = média dos 4 com valor; `iepMedio` usa os 5.
  - `resumo de lista vazia`: `{ n: 0, totalRecebido: 0, mediaRecebido: null, iepMedio: null, ... }`.
  - `porAno marca o ano atual`: `porAno(lotes, 2026)` → último item `emAndamento: true`.
  - `ranking por valor`: ordem esperada dos 4 com valor; `ranking(...,'iep')` traz os 5.
  - `comparar respeita menor é melhor`: CA 1,50 → 1,42 dá `melhorou: true`; mortalidade 3 → 5 dá `false`; valor igual dá `null`.
  - `lote faltando`: números 1,2,4,7 com `naoExistem [5]` → `[3, 6]`; aviário sem lotes → `[]`; lote com `numero: null` não conta.
- [ ] **Step 2: Rodar e ver falhar** — `npm test` → FAIL "Cannot find module".
- [ ] **Step 3: Implementar `js/estatisticas.js`.**
- [ ] **Step 4: Rodar e ver passar** — `npm test` → PASS.
- [ ] **Step 5: Conferência com os 24 lotes reais (local, fora do git).** Escrever `tools/conferir-lotes.js`: lê o CSV (separador `;`, ponto decimal), monta `Lote`s, imprime `resumo` e `porAno`. Rodar `node tools/conferir-lotes.js`. Esperado (análise já mostrada ao produtor): média por lote ≈ R$ 61.442, IEP médio ≈ 479; por ano, média por lote 2022 ≈ 58.134, 2023 ≈ 37.560, 2024 ≈ 68.376, 2025 ≈ 71.754, 2026 ≈ 65.951; `lotesFaltando` → `[8]`; melhor lote por valor = 19, pior = 5. Diferença → investigar antes de seguir.
- [ ] **Step 6: Commit** — `git add js/estatisticas.js tests/estatisticas.test.js tools/conferir-lotes.js` · `git commit -m "feat: contas das estatísticas"` (conferir com `git status` que nada de `exemplos-acerto/` aparece).

### Task 4: Nova navegação em 4 abas + Calculadora simples

**Files:**
- Modify: `index.html` (abas: Lotes, Estatísticas, Calculadora, Configurações; título "Lotes e IEP"), `js/app.js` (abre em `lotes`; `ABAS = { lotes, estatisticas, calculadora, configuracoes }`), `manifest.webmanifest` (nome), `css/estilo.css`
- Create: `js/ui/calculadora.js` (a partir de `js/ui/lote.js`), `js/ui/lotes.js`, `js/ui/estatisticas.js` (essas duas só com o estado vazio nesta task)
- Delete: `js/ui/lote.js`, `js/ui/historico.js`
- Modify: `js/ui/configuracoes.js` (usar `prefs` e funções da v2)

**Interfaces:**
- Consumes: `loteVazio`, `validarLote`, `calcularLote` de `js/calculo.js` (sem mudança); estado v2 (Task 2).
- Produces: cada aba exporta `desenhar(container, app)`; `app` ganha `irPara(aba: string, opcoes?: object)` para outra aba abrir (ex.: Estatísticas → "Lançar lote" abre a aba Lotes no formulário).

- [ ] **Step 1: Calculadora** — copiar `js/ui/lote.js` para `js/ui/calculadora.js`; remover escolha de aviário, número do lote, data de alojamento e "Finalizar lote"; o lote fica numa variável do módulo (não passa por `app.alterar`, some ao fechar o app). Título "Calculadora de IEP" com frase "Faz a conta na hora. Nada fica guardado."
- [ ] **Step 2: Abas** — atualizar `index.html`, `js/app.js`, `manifest.webmanifest`; `js/ui/lotes.js` e `js/ui/estatisticas.js` mostram por enquanto só o estado vazio da Etapa 3.
- [ ] **Step 3: Configurações** — trocar referências da v1; backup continua funcionando.
- [ ] **Step 4: Verificar no navegador** — `node tools/servidor.js`; abrir `http://localhost:8080/`; as 4 abas trocam; calculadora calcula o lote de referência (IEP ≈ 392); sem erros no console. `npm test` → PASS.
- [ ] **Step 5: Commit** — `git add -A js index.html manifest.webmanifest css` · `git commit -m "feat: app em 4 abas e calculadora simples"`

### Task 5: Aba Lotes (lista, detalhes, aviso de faltando, formulário)

**Files:**
- Modify: `js/ui/lotes.js`, `css/estilo.css`
- Create: `js/ui/formulario-lote.js`

**Interfaces:**
- Consumes: Task 1 (`rascunhoVazio`, `idadeSugerida`, `validarRascunho`, `avisosRascunho`, `rascunhoParaLote`, `loteParaRascunho`, `indicadores`), Task 2 (`listarLotes`, `salvarLote`, `acharDuplicado`, `excluirLote`, `marcarNaoExiste`), Task 3 (`lotesFaltando`), `classificar`, `blocoIep`, `campo`, `confirmar`.
- Produces: `formulario-lote.js` exporta `desenharFormulario(container, app, { rascunho, loteId?, aoTerminar })`. O rascunho em edição fica numa variável do módulo `lotes.js` para não se perder ao redesenhar.

Comportamento:
- Topo: botão "Lançar lote"; filtro de aviário (escondido com 1 aviário); para cada aviário do filtro com `lotesFaltando` não vazio, aviso "Falta o lote N do <aviário>" com **Lançar** (formulário com aviário e número) e **Não existe** (confirma, `marcarNaoExiste`).
- Lista (`listarLotes`): "Lote N · Aviário", data de carregamento, valor recebido, IEP com selo de classificação e marca "IEP calculado pelo app" quando for o caso; lote sem valor mostra "Falta o valor recebido — toque em Editar". Tocar abre detalhes com todos os números e **Editar** / **Excluir** (confirma).
- Formulário: obrigatórios na ordem do acerto; idade preenchida sozinha pelas datas até o produtor mexer nela (`idadeEditada`); "Mais detalhes" fechado (`<details>`); mostra conversão, mortalidade e IEP ao digitar; erros só depois de tocar em Salvar; avisos aparecem sem bloquear. Ao salvar com número repetido (`acharDuplicado` ignorando o próprio id): "Já existe o lote N no <aviário>. Substituir?" — sim substitui (mantém o id do existente), não volta ao formulário. Lote salvo → `origem: 'manual'`, `lancadoEm` = agora; ao editar um `calculadora-antiga`, a origem passa a `manual`.

- [ ] **Step 1: Lista, detalhes e aviso de faltando** em `js/ui/lotes.js`.
- [ ] **Step 2: Formulário** em `js/ui/formulario-lote.js`.
- [ ] **Step 3: Verificar no navegador** — lançar 3 lotes inventados (1, 2, 4) no Aviário 1 → aviso "Falta o lote 3"; "Não existe" some com o aviso; lançar o lote 2 de novo → pergunta se substitui; editar e excluir funcionam; recarregar a página mantém tudo; lote antigo da v1 (carregar um backup v1 de teste) aparece com "Falta o valor recebido". Sem erros no console. Também em largura de celular (375 px).
- [ ] **Step 4: Commit** — `git add js/ui/lotes.js js/ui/formulario-lote.js css/estilo.css` · `git commit -m "feat: aba Lotes com lançamento e aviso de lote faltando"`

### Task 6: Aba Estatísticas e gráficos

**Files:**
- Modify: `js/ui/estatisticas.js`, `css/estilo.css`
- Create: `js/ui/grafico.js`

**Interfaces:**
- Consumes: Task 3 inteira; `formatar`; `app.irPara('lotes', { lancar: true })`.
- Produces: `grafico.js` exporta `graficoBarras({ itens: Array<{rotulo: string, valor: number, destaque?: 'melhor'|'pior'}>, media?: number, formatarValor: (n)=>string, aoTocar?: (i)=>void, titulo: string }): SVGElement` — barras na vertical, linha da média tracejada, `role="img"` com `aria-label` que descreve o gráfico, rolagem lateral quando houver muitas barras; e `graficoAnos(...)` com a mesma assinatura (barras por ano, ano em andamento com outro preenchimento).

Comportamento:
- Filtros: aviário (escondido com 1 aviário) e ano ("Todos os anos" + `anosDisponiveis`), guardados em `prefs.aviarioEstat`/`prefs.anoEstat`.
- Menos de 2 lotes no filtro → explicação do que vai aparecer + botão "Lançar lote".
- Seções na ordem: Resumo (5 números; `null` → "—"); Gráfico por lote com escolha da medida (`MEDIDAS`), tocar numa barra mostra "Lote N: valor"; Ano contra ano (tabela + `graficoAnos`, só quando o filtro é "Todos os anos"); Ranking (valor ou IEP; melhor e pior destacados); Comparar 2 lotes (dois seletores, padrão = os 2 mais recentes; setas verde/vermelha a partir de `comparar`).
- Lotes com IEP calculado pelo app aparecem com a marca no ranking e na comparação.

- [ ] **Step 1: `js/ui/grafico.js`.**
- [ ] **Step 2: `js/ui/estatisticas.js`** com as seções acima.
- [ ] **Step 3: Verificar no navegador** — com 6+ lotes inventados em 2 anos e 2 aviários: números do resumo batem com os de `resumo()` no console; trocar medida, ano e aviário redesenha; comparar mostra as setas certas; leitor de tela lê o `aria-label`; 375 px sem rolagem lateral da página. Sem erros no console.
- [ ] **Step 4: Commit** — `git add js/ui/estatisticas.js js/ui/grafico.js css/estilo.css` · `git commit -m "feat: aba Estatísticas com gráficos e comparações"`

### Task 7: Funcionar sem internet e fechamento

**Files:**
- Modify: `sw.js` (`CACHE = 'iep-v4'`; tirar `lote.js`/`historico.js`; incluir `vendor/gsap.min.js`, `lancamento.js`, `estatisticas.js`, `ui/calculadora.js`, `ui/lotes.js`, `ui/formulario-lote.js`, `ui/estatisticas.js`, `ui/grafico.js`), `README.md` (o que o app faz agora)

- [ ] **Step 1:** Atualizar `sw.js` e `README.md`.
- [ ] **Step 2: Verificar** — `npm test` → PASS; abrir por `http://127.0.0.1:8080/` (service worker ligado), carregar, desligar a rede no navegador, recarregar → app abre e as 4 abas funcionam. Conferir que todo arquivo de `js/` está na lista do `sw.js`.
- [ ] **Step 3: Commit** — `git add sw.js README.md` · `git commit -m "chore: cache v4 com os arquivos novos"`. Depois: Etapa 5 (revisão de qualidade) e, só com OK do produtor, merge em `main` e `git push`.

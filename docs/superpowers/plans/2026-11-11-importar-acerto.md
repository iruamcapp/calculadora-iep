# Importar o acerto da Aurora (Parte 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (execução Native) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O produtor escolhe vários acertos (PDF/JPG/PNG); o app lê no aparelho e abre o formulário preenchido para conferir um depois do outro, marcando campos não lidos e números que não batem nas contas.

**Architecture:** Leitura do texto em `js/leitor.js` (PDF.js para PDF com texto; Tesseract.js para imagem ou PDF só imagem), carregada sob demanda. Interpretação do texto em `js/acerto.js`, puro e testado. Tela: fila de conferência na aba Lotes reaproveitando `js/ui/formulario-lote.js`.

**Tech Stack:** JS puro, Tesseract.js 5.1.1 + tesseract.js-core (LSTM, com e sem SIMD) + `por.traineddata`, pdfjs-dist 4.10.38 — todos copiados para `js/vendor/`. `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-11-importar-acerto-design.md`

## Global Constraints

- Nada sai do aparelho; nada de CDN: ferramentas em `js/vendor/tesseract/` e `js/vendor/pdfjs/`.
- Ferramentas de leitura NÃO entram na lista de instalação do `sw.js`; são guardadas na primeira importação (cache em tempo de uso).
- Nada de `exemplos-acerto/` no git. Testes do git usam textos inventados.
- Texto da tela em português simples. Campo não lido: "Não consegui ler, confira no acerto". Campo suspeito: "Confira este número" (borda amarela).
- Lotes importados: `origem: 'acerto'`. Arquivos não são guardados.
- Publicar só com OK do produtor; subir `CACHE` do `sw.js`.

## Review Focus

1. **Número errado sem marca** (leitura trocou um dígito e nenhuma conta pegou) → a conferência das contas tem de marcar; conferido no script com os 24 reais. (Task 3)
2. **Arquivo que não é acerto** (foto qualquer, PDF de outra coisa) → resumo diz "não parece um acerto da Aurora", sem travar a fila. (Task 1: `texto sem rótulos devolve vazio`; Task 5)
3. **Primeira importação sem internet** → mensagem clara "Na primeira vez, a importação precisa de internet para baixar a ferramenta de leitura". (Task 4)
4. **Fila interrompida** (trocar de aba, fechar) → a fila continua ao voltar para a aba Lotes enquanto o app estiver aberto; "Parar a importação" limpa. (Task 5)
5. **Lote repetido na fila** (dois arquivos do mesmo lote, ou lote já lançado) → a pergunta de substituir aparece; pular não perde os outros. (Task 5)

---

### Task 1: Interpretar o texto do acerto (`js/acerto.js`)

**Files:** Create `js/acerto.js`, `tests/acerto.test.js`, `tests/dados-acerto.js` (2 textos inventados no formato da leitura: um limpo, um com erros típicos).

**Interfaces:**
- Produces `lerAcerto(texto: string): { campos: Partial<Rascunho>, naoLidos: string[], impressos: { conversao, mortalidadePct, mortes, valorNota, aviario } , ehAcerto: boolean }`
  - `campos`: `numero` (sem zeros à esquerda), `dataAlojamento`, `dataCarregamento` (AAAA-MM-DD), `pintos`, `entregues`, `pesoDigitos` (gramas), `racaoKg`, `idade`, `valorRecebido`, `iepAurora`, `linhagem`, `sexo`, `caAjustada`, `mortalidadeAjustada`, `condenacaoTotalPct`, `condenacaoParcialPct`, `pesoBrutoKg`, `valorPorAve`, `precoKgBonif`, `trocaCama` — números no formato do formulário (ex.: `'40.100'`, `'174.762,00'`, `'91.856,62'`), `idadeEditada: true`.
  - `naoLidos`: campos obrigatórios sem valor.
  - `ehAcerto`: achou ao menos "Fechamento do lote" ou 3 rótulos conhecidos.
- Regras de leitura: procurar o rótulo (sem acento, sem maiúscula, tolerante a 1 letra trocada nos rótulos longos) e pegar o primeiro número depois dele na mesma linha; corrigir `O→0`, `l/I→1` dentro de números; juntar "91.856, 62"; "Total pagar c/contribuições" com fallback "Valor total da nota"; linhagem = fim da "Procedência" aproximado para COBB/ROSS/HUBBARD (1 letra de diferença); "%" lido como "4" no fim de percentuais com 3 casas (ex.: "1,3154" → 1,315) só nos campos de %.

- [ ] Step 1: testes que falham — `lê o acerto limpo` (todos os campos do texto inventado), `tolera erros típicos` (COBE→COBB, Ol→01, "91.856, 62", "1,3154"→"1,315", pontilhados), `valor da nota quando falta o total pagar`, `texto sem rótulos devolve vazio` (`ehAcerto: false`, todos em `naoLidos`).
- [ ] Step 2: ver falhar (`npm test`). Step 3: implementar. Step 4: ver passar. Step 5: commit `feat: interpretar o texto do acerto`.

### Task 2: Conferência das contas (`conferirAcerto`)

**Files:** Modify `js/acerto.js`, `tests/acerto.test.js`.

**Interfaces:** `conferirAcerto(rascunho, impressos): string[]` — campos suspeitos, pelas regras da tabela do spec (CA ±0,01 → racaoKg/pesoDigitos/entregues; mortalidade % ±0,05 e mortes = pintos − entregues → pintos/entregues; idade vs dias entre datas ±1,5 → dataAlojamento/dataCarregamento/idade; total pagar ≠ valor da nota → valorRecebido). Conta sem algum número → não marca nada por ela.

- [ ] Steps TDD: `tudo batendo não marca nada`; `dígito trocado na ração marca ração, peso e entregues`; `mortes não batem marca pintos e entregues`; `valor diferente da nota marca valor`. Commit `feat: conferência das contas do acerto`.

### Task 3: Ferramentas locais e conferência com os 24 reais

**Files:** Create `tools/copiar-leitores.js` (copia de `node_modules` para `js/vendor/tesseract/` e `js/vendor/pdfjs/`), `tools/conferir-acertos.js` (lê as imagens de `exemplos-acerto/extraido/LOTES/` com Tesseract no Node, roda `lerAcerto` + `conferirAcerto`, compara com `exemplos-acerto/lotes.csv`). Modify `package.json` (devDependencies `tesseract.js@5.1.1`, `pdfjs-dist@4.10.38`; script `copiar-leitores`). `.gitignore` já ignora `node_modules/`.

- [ ] Step 1: `npm install`; `node tools/copiar-leitores.js`; conferir arquivos em `js/vendor/` (tesseract.min.js, worker.min.js, core lstm + simd-lstm, `por.traineddata`, pdf.min.mjs, pdf.worker.min.mjs).
- [ ] Step 2: `node tools/conferir-acertos.js` → tabela por lote: campos certos / em branco / errados marcados / **errados sem marca**. Meta: zero "errados sem marca" nos obrigatórios. Se houver, voltar à Task 1/2 com um teste inventado que reproduza o padrão de erro.
- [ ] Step 3: commit `chore: ferramentas de leitura locais e conferência com acertos reais` (sem nada de `exemplos-acerto/`).

### Task 4: Leitor no navegador (`js/leitor.js`)

**Files:** Create `js/leitor.js`. Modify `sw.js` (cache em tempo de uso para `js/vendor/tesseract/` e `js/vendor/pdfjs/`).

**Interfaces:** `lerArquivo(arquivo: File, aoProgredir: (0..1) => void): Promise<{ texto: string, imagemURL: string }>`; `encerrarLeitor()`. PDF: PDF.js, texto da 1ª página montado em linhas pela posição vertical; se vier quase vazio, desenha a página num canvas (escala 2) e usa o Tesseract. Imagem: Tesseract direto. Um único worker do Tesseract reaproveitado na fila. Erro de rede ao baixar → `Error('Na primeira vez, a importação precisa de internet para baixar a ferramenta de leitura.')`.

- [ ] Verificar no navegador (localhost): JPG real (lote 19) e um PDF gerado a partir dele (imprimir em PDF) → texto contém "Fechamento do lote" e "91.856"; 2ª leitura usa o cache (aba Rede). Commit `feat: leitor de PDF e imagem no aparelho`.

### Task 5: Fila de importação na aba Lotes

**Files:** Modify `js/ui/lotes.js`, `js/ui/formulario-lote.js`, `css/estilo.css`. Create `js/ui/importacao.js`.

**Interfaces:**
- `importacao.js`: `iniciarImportacao(arquivos, app)`, estado do módulo `{ fase: 'escolherAviario'|'lendo'|'conferindo'|'fim', itens: [{ arquivo, imagemURL, rascunho, naoLidos, suspeitos, situacao: 'lido'|'naoEhAcerto'|'erro'|'salvo'|'pulado' }], atual }`, `desenharImportacao(container, app)` usado pela aba Lotes enquanto houver importação.
- `desenharFormulario(..., extras)` ganha `{ titulo, marcas: { naoLidos, suspeitos }, imagemURL, botoes: 'importacao' }`: mensagens nos campos, botão "Ver o acerto" (imagem ao lado em tela deitada larga), botões "Salvar e ir para o próximo" / "Pular este acerto" / "Parar a importação". Salvar usa `origem: 'acerto'`.
- Aviário: se >1 aviário, pergunta; lembra em `prefs.aviarioDoAcerto[numeroAviarioDoAcerto]` (novo campo opcional em `prefs`, aceito pela validação; migração não precisa).

- [ ] Steps: botão "Importar acertos" + seletor (`accept=".pdf,image/*" multiple`); tela de leitura com progresso e Cancelar; conferência; resumo final. Verificar no navegador com 3 imagens reais: preenchido, marcas, pular, substituir repetido, resumo; 375 px e 1280×720. Commit `feat: importar acertos com conferência`.

### Task 6: Fechamento

**Files:** `sw.js` (`CACHE = 'iep-v5'`, novos arquivos de tela e `js/acerto.js`/`js/leitor.js` na lista), `README.md`.

- [ ] `npm test` passa; conferência local dos 24 reais refeita; offline: depois da 1ª importação, desligar o servidor e importar de novo → funciona. Revisão final (self-review). Commit `chore: cache v5 e documentação da importação`.

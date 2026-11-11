# Porteira

Web app (PWA) de gestão da propriedade rural, começando pela avicultura: para o produtor de frango de corte guardar o **histórico dos lotes** (lançados a partir do acerto da integradora), ver **estatísticas, gráficos e comparações** (lote contra lote, ano contra ano, melhor e pior lote, valor recebido) e calcular o **Índice de Eficiência Produtiva**, por aviário.
Funciona no celular, pode ser instalado na tela inicial e funciona sem internet. Os dados ficam salvos só no aparelho.

`IEP = (Viabilidade % × Peso médio kg) ÷ (Idade dias × Conversão alimentar) × 100`

Desenho: [calculadora](docs/superpowers/specs/2026-11-11-app-iep-design.md) · [lotes e estatísticas](docs/superpowers/specs/2026-11-11-historico-estatisticas-design.md)

## Rodar no computador

```bash
npm run dev
```

Abre em http://localhost:8080/. Não precisa instalar nada além do Node. Para testar o modo offline, use http://127.0.0.1:8080/ (em `localhost` o service worker fica desligado).

## Testes

```bash
npm test
```

## Estrutura

- `js/numeros.js`, `js/calculo.js`, `js/classificacao.js`, `js/lancamento.js`, `js/estatisticas.js`, `js/estado.js`, `js/backup.js`: regras do app, sem tela, testadas em `tests/`
- `js/ui/`: as quatro abas (Lotes, Estatísticas, Calculadora, Configurações)
- Importar acertos da Aurora (PDF ou imagem), lidos no próprio aparelho: `js/leitor.js` (PDF.js e Tesseract em `js/vendor/pdfjs` e `js/vendor/tesseract`, guardados na primeira importação), `js/acerto.js` (interpreta o texto e confere as contas), `js/ui/importacao.js` (telas). Depois de `npm install`, `node tools/copiar-leitores.js` copia as ferramentas; `node tools/conferir-acertos.js` confere a leitura com acertos reais (que ficam fora do git)
- `js/vendor/gsap.min.js`: GSAP 3.13.0 (animações dos gráficos), guardada no app e carregada só na aba Estatísticas
- `tools/conferir-lotes.js`: confere as contas das estatísticas com uma planilha de lotes reais (que fica fora do git)
- Dados: versão 2 no aparelho; dados da versão 1 (calculadora antiga) são migrados sozinhos ao abrir
- `js/app.js`: guarda o estado, salva no aparelho e troca de aba
- `sw.js`: cache para funcionar offline. **Ao publicar uma mudança, aumente a versão de `CACHE`** e, se criar um arquivo novo, inclua-o na lista.

## Publicar no GitHub Pages

1. Crie um repositório no GitHub e envie esta pasta (`git push`).
2. No repositório: Settings → Pages → Branch `main`, pasta `/ (root)`.
3. Abra o endereço no celular e use "Adicionar à tela inicial".

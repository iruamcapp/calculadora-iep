# Calculadora de IEP

Web app (PWA) para o produtor calcular o **Índice de Eficiência Produtiva** dos lotes de frango de corte, por aviário.
Funciona no celular, pode ser instalado na tela inicial e funciona sem internet. Os dados ficam salvos só no aparelho.

`IEP = (Viabilidade % × Peso médio kg) ÷ (Idade dias × Conversão alimentar) × 100`

Desenho completo: [docs/superpowers/specs/2026-11-11-app-iep-design.md](docs/superpowers/specs/2026-11-11-app-iep-design.md)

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

- `js/numeros.js`, `js/calculo.js`, `js/classificacao.js`, `js/estado.js`, `js/backup.js`: regras do app, sem tela, testadas em `tests/`
- `js/ui/`: as três abas (Lote atual, Histórico, Configurações)
- `js/app.js`: guarda o estado, salva no aparelho e troca de aba
- `sw.js`: cache para funcionar offline. **Ao publicar uma mudança, aumente a versão de `CACHE`** e, se criar um arquivo novo, inclua-o na lista.

## Publicar no GitHub Pages

1. Crie um repositório no GitHub e envie esta pasta (`git push`).
2. No repositório: Settings → Pages → Branch `main`, pasta `/ (root)`.
3. Abra o endereço no celular e use "Adicionar à tela inicial".

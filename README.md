# Libera Aí

Plataforma de solicitação e análise de crédito.

## Executar com Docker

```bash
docker compose up --build
```

- Aplicação: http://localhost:5173
- API: http://localhost:3333/health

## Desenvolvimento

Requer Node 22 e pnpm 11.

```bash
pnpm install
pnpm typecheck
pnpm test
pnpm build
```

# Libera Aí

Plataforma de solicitação e análise de crédito.

## Executar com Docker

```bash
docker compose up --build
```

- Aplicação: http://localhost:5173
- API: http://localhost:3333/health

Usuários de teste do ambiente local (definidos no `docker-compose.yml`):

| Perfil | E-mail | Senha |
|---|---|---|
| Analista | analista@liberaai.test | Analista@local123 |
| Cliente | cliente@liberaai.test | Cliente@local123 |

## Desenvolvimento

Requer Node 22 e pnpm 11.

```bash
pnpm install
docker compose up -d db
docker compose exec db createdb -U libera libera_test   # só na primeira vez
pnpm typecheck
pnpm test
pnpm build
```

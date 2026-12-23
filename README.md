# Libera Aí

Plataforma de solicitação e análise de crédito. O cliente simula, pede o crédito, envia comprovantes e aceita ou recusa a proposta. O analista classifica o risco, pede documentos, aprova ou reprova e acompanha os indicadores.

## Ambiente publicado

- Aplicação: https://libera-ai-nu.vercel.app
- Documentação da API (Swagger): https://libera-ai-api.onrender.com/docs

A API usa um plano gratuito e hiberna sem uso: a primeira resposta pode levar até um minuto.

| Perfil | E-mail |
|---|---|
| Analista | analista@liberaai.test |
| Cliente | cliente@liberaai.test |

As senhas do ambiente publicado são enviadas junto com a entrega.

## Executar com Docker

```bash
docker compose up --build
```

- Aplicação: http://localhost:5173
- Swagger: http://localhost:3333/docs

As migrações e os usuários de teste são criados na subida da API. Senhas do ambiente local (definidas no `docker-compose.yml`):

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

Os testes usam um Postgres real (`libera_test`) e rodam no GitHub Actions a cada pull request.

## Tecnologias

React, Vite e Tailwind no front; Node, Express, TypeScript e Prisma na API; PostgreSQL; Docker; Vercel, Render e Neon.

## Documentação

- [Arquitetura](docs/arquitetura.md)
- [Modelo de dados](docs/modelo-de-dados.md)
- [Decisões de arquitetura (ADRs)](docs/adr)

## Regras de negócio

| Modalidade | Juros ao mês | Valor | Parcelas |
|---|---|---|---|
| Empréstimo pessoal | 2,0% | R$ 500 a R$ 50.000 | 3 a 48 |
| Crédito consignado | 1,5% | R$ 500 a R$ 100.000 | 6 a 84 |
| Financiamento de veículo | 1,8% | R$ 5.000 a R$ 150.000 | 12 a 60 |

- Parcela pela tabela Price.
- Parcela acima de 30% da renda pode ser solicitada (fica sinalizada), mas não pode ser aprovada.
- A aprovação exige documento de identidade e comprovante de renda, e não passa do valor solicitado.
- Proposta não aceita em 7 dias é cancelada.
- Reprovação, recusa e cancelamento exigem motivo.
- O histórico de status não pode ser alterado nem apagado.

## Limitações conhecidas

- Não há recuperação de senha.
- Sair apaga o cookie, mas o token continua válido até expirar (8 horas).
- O limite de tentativas de login fica em memória, por instância.
- Os anexos ficam no banco e não passam por antivírus.
- A proposta vencida é cancelada na consulta seguinte, e o histórico registra essa data.

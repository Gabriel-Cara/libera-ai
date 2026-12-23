# Arquitetura

## Visão geral

```mermaid
flowchart LR
  N[Navegador] -->|HTTPS| V[Vercel<br/>React]
  V -->|/api/*| R[Render<br/>API Express em Docker]
  R -->|SQL| D[(Neon<br/>PostgreSQL)]
  G[GitHub Actions] -->|CI verde| R
```

O front e a API respondem no mesmo domínio: a Vercel repassa `/api/*` para o Render. Assim o cookie de sessão pode ser `SameSite=Strict` e não há CORS.

## Camadas da API

Um único serviço (monólito modular), em quatro camadas. As dependências apontam para dentro.

```mermaid
flowchart TD
  P[presentation<br/>rotas, validação, sessão, erros] --> A[application<br/>casos de uso e interfaces]
  I[infrastructure<br/>Prisma, argon2, JWT, cifra] --> A
  A --> D[domain<br/>regras de negócio puras]
```

| Camada | Responsabilidade | Exemplos |
|---|---|---|
| domain | Regras sem banco nem HTTP | tabela Price, CPF, transições de status, limite de 30% |
| application | Orquestra os casos de uso | `AuthService`, `RequestService` |
| infrastructure | Implementa as interfaces | repositórios Prisma, hash e cifra |
| presentation | Traduz HTTP | rotas, esquemas Zod, códigos de erro |

`main.ts` é o único arquivo que conhece todas as camadas e monta as dependências.

## Ciclo de vida da solicitação

```mermaid
stateDiagram-v2
  [*] --> Solicitada
  Solicitada --> EmAnalise: analista inicia
  EmAnalise --> Pendente: pede documentos
  Pendente --> EmAnalise: cliente responde
  EmAnalise --> Aprovada: analista aprova
  EmAnalise --> Reprovada: analista reprova
  Aprovada --> Contratada: cliente aceita
  Aprovada --> Cancelada: recusa ou 7 dias
  Solicitada --> Cancelada: cliente cancela
  EmAnalise --> Cancelada: cliente cancela
  Pendente --> Cancelada: cliente cancela
  Aprovada --> Cancelada: cliente cancela
```

As transições estão em uma única tabela (`domain/status.ts`), que define de onde, para onde, quem pode e se o motivo é obrigatório.

## Segurança e LGPD

- Senhas com Argon2id.
- Sessão em cookie `httpOnly`; o papel do usuário é lido do banco a cada chamada.
- CPF cifrado com AES-256-GCM; a unicidade usa um HMAC do CPF. A API só devolve o CPF mascarado.
- O analista não recebe a renda na fila, apenas no detalhe.
- O cliente que acessa a solicitação de outro recebe 404.
- Erros de validação devolvem só o nome dos campos.
- O tipo do anexo é conferido pelo conteúdo do arquivo.

## Consistência

- Mudança de status, histórico e proposta são gravados na mesma transação.
- Cada solicitação tem uma versão: se duas pessoas agirem ao mesmo tempo, a segunda recebe 409.
- O banco impede alterar ou apagar o histórico (gatilhos).

## Entrega

1. Cada funcionalidade em uma branch, com pull request.
2. O GitHub Actions verifica tipos, testes e build.
3. No merge para a `main`, a Vercel publica o front e o Render publica a API quando a CI passa.
4. Na subida, a API aplica as migrações e cria os usuários de teste.

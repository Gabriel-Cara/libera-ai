# Modelo de dados

```mermaid
erDiagram
  users ||--o{ credit_requests : "solicita"
  users |o--o{ credit_requests : "é responsável"
  users ||--o{ comments : "escreve"
  users ||--o{ status_history : "altera"
  credit_requests ||--o{ documents : "tem"
  credit_requests ||--o{ comments : "tem"
  credit_requests ||--o{ status_history : "registra"
  credit_requests ||--o| proposals : "recebe"

  users {
    uuid id PK
    string name
    string email UK
    string password_hash
    enum role "CLIENTE, ANALISTA, SISTEMA"
    string cpf_encrypted
    string cpf_hash UK
  }
  credit_requests {
    uuid id PK
    uuid client_id FK
    uuid assignee_id FK
    enum modality
    bigint amount_cents
    int months
    string purpose
    bigint income_cents
    int monthly_rate_bps
    bigint installment_cents
    boolean income_alert
    enum risk
    enum status
    int version
    timestamp created_at
  }
  proposals {
    uuid request_id PK
    bigint amount_cents
    int monthly_rate_bps
    int months
    bigint installment_cents
    timestamp created_at
    timestamp expires_at
  }
  documents {
    uuid id PK
    uuid request_id FK
    enum type
    string name
    string mime
    int size
    bytes content
  }
  comments {
    uuid id PK
    uuid request_id FK
    uuid author_id FK
    string text
    timestamp created_at
  }
  status_history {
    int id PK
    uuid request_id FK
    enum from_status
    enum to_status
    uuid actor_id FK
    string note
    timestamp created_at
  }
```

- Dinheiro em centavos (`bigint`) e juros em pontos-base (200 = 2%).
- `income_alert` marca parcela acima de 30% da renda no momento do pedido.
- `status_history` só aceita inserção.
- O usuário `SISTEMA` é o autor do cancelamento por prazo e não faz login.

O esquema completo está em `apps/api/prisma/schema.prisma`, e a evolução em `apps/api/prisma/migrations`.

# 6. Histórico imutável

## Contexto

Toda mudança de status precisa ficar registrada e não pode ser alterada.

## Decisão

Tabela só de inserção, protegida por gatilhos no PostgreSQL que recusam UPDATE, DELETE e TRUNCATE.

## Alternativas

Controlar só no código: um erro ou um acesso direto ao banco alteraria o passado.

## Consequências

A garantia vale para qualquer cliente do banco. O dono do banco ainda pode desativar os gatilhos.

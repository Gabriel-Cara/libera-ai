# 3. Monólito modular

## Contexto

O domínio é pequeno e há uma única pessoa desenvolvendo e operando.

## Decisão

Um único serviço, organizado em camadas e módulos.

## Alternativas

Microsserviços: escala e deploy independentes, mas exigem comunicação entre serviços, transações distribuídas e mais infraestrutura.

## Consequências

Mudança de status e histórico cabem em uma transação. A escala é do serviço inteiro.

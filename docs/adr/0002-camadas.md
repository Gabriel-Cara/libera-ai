# 2. Arquitetura em camadas

## Contexto

As regras de crédito precisam ser testadas sem banco nem servidor.

## Decisão

Quatro camadas (domain, application, infrastructure, presentation), com interfaces na application e dependências apontando para dentro.

## Alternativas

MVC com regras nos controllers: menos arquivos, mas regras acopladas ao HTTP e ao banco.

## Consequências

Mais arquivos e interfaces. Em troca, o domínio é testado de forma isolada e o banco fica atrás de um repositório.

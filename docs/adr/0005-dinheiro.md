# 5. Dinheiro em centavos

## Contexto

Ponto flutuante gera erro de arredondamento em valores monetários.

## Decisão

Valores em centavos inteiros, juros em pontos-base e decimal.js no cálculo da parcela, arredondada para o centavo.

## Alternativas

Tipo number direto: impreciso. Decimal no banco: preciso, mas exige conversão em todas as camadas.

## Consequências

Somas e comparações são exatas. A interface converte centavos para reais.

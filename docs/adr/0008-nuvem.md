# 8. Vercel, Render e Neon

## Contexto

É preciso publicar sem custo.

## Decisão

Front na Vercel, API em Docker no Render e PostgreSQL no Neon, com banco e API na mesma região.

## Alternativas

Azure: indicada no curso, mas com risco de custo. VPS: mais controle e mais manutenção.

## Consequências

A API hiberna sem uso e a primeira resposta demora. A imagem Docker permite trocar de provedor.

# 7. Anexos no banco de dados

## Contexto

São poucos comprovantes, pequenos, e o disco do plano gratuito é apagado a cada publicação.

## Decisão

Guardar o conteúdo no PostgreSQL, com limite de 2 MB por arquivo e 10 por solicitação.

## Alternativas

Armazenamento de objetos (S3 ou similar): o mais indicado em produção, mas exige outra conta, credenciais e custo.

## Consequências

Backup e permissão em um só lugar. O banco cresce com os anexos; com volume real, migrar para armazenamento de objetos.

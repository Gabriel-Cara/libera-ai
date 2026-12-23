# 4. Autenticação por cookie com JWT

## Contexto

Há dois perfis e dados pessoais; o token não deve ficar acessível a scripts da página.

## Decisão

JWT de 8 horas em cookie httpOnly, SameSite=Strict e Secure. Senhas com Argon2id. O usuário é lido do banco a cada requisição.

## Alternativas

Token no localStorage: simples, mas exposto a XSS. Provedor externo: menos código, mas mais uma dependência. Sessão no banco: permite revogar, com mais uma tabela.

## Consequências

Não há revogação antes de o token expirar. Front e API precisam estar no mesmo domínio.

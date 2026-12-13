# 0008. Token sem e-mail é acesso não liberado

## Contexto

A ADR 0006 recusa com 401 o token do login central que não traz e-mail. O web-nodu trata todo 401 da API como sessão encerrada e manda a pessoa entrar de novo; como a sessão no login central continua válida, ela volta com a mesma conta, recebe 401 outra vez e fica presa num ciclo com a mensagem "Sua sessão terminou", que não descreve o problema.

## Decisão

- Token válido sem e-mail recebe 403 `ACCESS_NOT_GRANTED` com a mensagem "Sua conta não informou um e-mail. Fale com o administrador."
- O 401 fica reservado para token ausente, inválido ou vencido.
- Substitui o trecho da ADR 0006 que diz que o token sem e-mail é recusado com 401.

## Consequências

- O web leva a pessoa à página de acesso não liberado, que oferece sair e entrar com outra conta.

## Status

Aceita (13/12/2026).

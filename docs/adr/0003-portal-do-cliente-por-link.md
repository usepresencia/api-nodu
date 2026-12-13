# 0003. Portal do cliente por link secreto, fora do login central

## Contexto

O portal do cliente (`/c/<codigo>`) é aberto por link secreto, com senha opcional. Clientes reais usam esses links hoje e a regra do dono é que continuem entrando com o mesmo link e a mesma senha. O `convencoes.md` (seção 5) diz que todo login nasce no `auth.web.presencia.com.br` e que nenhum produto tem tela de login própria.

No legado, o hash do link é SHA-256 do código normalizado (sem pepper) e a senha é bcrypt do pgcrypto (`$2a$06`). O token também está guardado em texto puro (`cliente_links.token`) e a senha legível (`portal_senhas.senha_visivel`).

## Decisão

- O portal não usa o login central: o acesso é por link de cliente, que não é uma conta de pessoa.
- A API reproduz exatamente o hash do link e valida o bcrypt legado, regravando a senha com custo maior no primeiro acesso.
- A rota `/c/<codigo>` é mantida no web-nodu, com redirecionamento 301 do domínio antigo.
- O destino de `token` em texto puro e de `senha_visivel` fica para decisão do dono antes da milestone M08.

## Consequências

- Exceção explícita à seção 5 do `convencoes.md`, restrita ao portal do cliente.
- O portal precisa de limite de tentativas e endurecimento próprios (issues da M08).

## Status

Proposta (13/12/2026).

# 0006. Identidade pelo login central e papéis da NODU

## Contexto

O legado usava o Supabase Auth: o perfil (`profiles.id`) era o próprio id do usuário, havia tela de login com senha e TOTP próprios e os papéis (admin, comercial, estrategia, performance) eram valores em português aplicados por RLS. A NODU entra pelo login central da Presencia (`@usepresencia/auth`, ADR 0001 e convenções, seção 5) e decide permissões na API (ADR 0005).

## Decisão

- O perfil é localizado pelo `sub` do access token (`profiles.auth_sub`, único). O `id` do perfil é um UUID próprio da NODU; a correspondência com os ids do Supabase é feita na carga (M11).
- O perfil é criado no primeiro acesso, sem papéis, com o nome do token ou a parte do e-mail antes do `@`. Token sem e-mail é recusado com 401.
- Perfil inativo ou arquivado recebe 403 `ACCESS_NOT_GRANTED` em toda rota autenticada.
- Papéis, painéis e telas usam valores em inglês no código, na API e no banco: papéis `admin`, `sales`, `strategy`, `performance`; painéis `sales`, `operations`, `traffic`; telas ocultáveis `sales`, `operations`, `traffic`, `financial`, `dashboards`; níveis `full` e `read`. O nível `status` do legado não é concedido por nenhum papel e fica fora.
- O primeiro administrador vem de `INITIAL_ADMIN_EMAILS`: perfil novo com e-mail verificado na lista nasce com `admin`.
- A regra de financeiro porta o legado: admin, strategy e sales, em qualquer método, salvo tela `financial` oculta. A separação por método depende de decisão do dono e só muda por nova ADR.
- Senha, segunda etapa (TOTP) e mensagens de erro de login são do login central: RF-003, RF-004, RN-010 e RN-011 são atendidos por ele, não pela NODU.
- A autorização roda em dois guards globais: autenticação (token, provisionamento, bloqueio) e painel e financeiro (`@RequirePanel`, `@RequireFinancial`).

## Consequências

- Os dados do legado precisam converter os valores de papel para inglês e os ids de autoria para os ids novos na carga.
- Trocar de conta no login central cria um perfil novo; juntar contas exige ação do administrador.
- O filtro por clientes liberados (RN-005) entra junto com o primeiro agregado de cliente (M03).

## Status

Aceita (13/12/2026).

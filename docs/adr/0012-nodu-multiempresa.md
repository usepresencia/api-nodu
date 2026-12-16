# 0012. NODU multiempresa

## Contexto

Até aqui a api-nodu atendia uma empresa só, fixada pela variável `NODU_WORKSPACE_ID` (ADR 0009). O dono decidiu que a NODU atende todas as empresas (tenants) que têm o produto no login central, e que isso entra antes de Leads e Clientes, quando a mudança ainda é barata: a api tem poucas tabelas e nenhuma tela de negócio. O requisito de revenda é o RNF-036.

## Decisão

- A empresa vem da claim `tenant` do access token (com `tenantName`). O login central só a emite para produtos com `tenantLogin` no catálogo, e a prende à concessão, então a renovação do token mantém a mesma empresa.
- Trocar de empresa é um novo login para a empresa escolhida. A api nunca lê a empresa do corpo, da URL ou de cabeçalho.
- O guard exige `tenant` e um vínculo da NODU para ele em `noduMemberships`; o papel vem desse vínculo. Sem `tenant`: 401. Com `tenant` sem vínculo: 403 de acesso não liberado.
- Os dados ficam por empresa: `workspace_id uuid` obrigatório em `profiles`, `audit_log`, `access_log` e `access_events_applied`. Os únicos passam a ser por empresa, `(workspace_id, auth_sub)` e `(workspace_id, email)`, e todo método de repositório recebe a empresa primeiro.
- `NODU_WORKSPACE_ID` e `NODU_WORKSPACE_NAME` deixam de existir.
- A migração não preserva dados: cria as colunas obrigatórias direto e falha se alguma das tabelas tiver linhas. A decisão é do dono, porque ainda não há clientes em produção; o banco local é recriado.
- O webhook de acesso aceita eventos de qualquer empresa do produto NODU e aplica cada um no perfil da própria empresa. Evento de outro produto continua ignorado com 204.
- O id da empresa é um UUID v4 em todo o ecossistema (parâmetro `tenant`, claims, coluna `workspace_id`).
- O `/me` devolve `workspace` (a empresa do token) e `workspaces` (as empresas NODU da pessoa, em ordem alfabética), que alimentam o seletor de empresa do web-nodu.

## Consequências

- A regra do "último Proprietário" mora no auth, não na api-nodu. A api só conta os ativos por empresa, e a regra RN-007 já é por empresa.
- O access token da empresa anterior continua valendo até o fim do TTL. O acesso revogado é barrado porque a api recusa perfil inativo em toda requisição, e o `tenantName` só se atualiza na renovação do token.
- Os dados do legado (api#10), quando vierem, entram na empresa da Presencia.
- Os repositórios não têm como consultar sem informar a empresa, o que fecha o vazamento entre empresas por construção.

## Implantação

A primeira implantação com multiempresa segue esta ordem:

1. Fazer o backup do banco da NODU de produção (em `/srv/nodu`) e esvaziar as tabelas `profiles`, `audit_log`, `access_log` e `access_events_applied`, ou recriar o banco.
2. Gravar no Firestore de produção o catálogo `products/nodu` com `tenantLogin: true`, `access` e `emails`. É passo do dono, no repositório do auth.
3. Dar acesso aos primeiros proprietários, com ids de empresa em UUID v4.
4. Implantar a api-nodu e o web-nodu juntos.

Fora dessa ordem:

- Se a migração `20261217120000_workspace_por_registro` encontrar linhas em qualquer das quatro tabelas, ela aborta e a api não sobe com o esquema novo.
- Se a api-nodu subir antes do catálogo com `tenantLogin` (ou antes do web-nodu novo), os tokens chegam sem `tenant` e toda requisição responde 401.

## Status

Aceita (16/12/2026). Substitui o trecho da ADR 0009 que fixava a empresa em `NODU_WORKSPACE_ID` e `NODU_WORKSPACE_NAME`.

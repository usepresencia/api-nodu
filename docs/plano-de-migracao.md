# Plano de migração do ERP legado para a NODU

Plano da reescrita completa do ERP legado (`luizantoniotrx/erp-presencia`) em `api-nodu` e `web-nodu` ([ADR 0001](adr/0001-reescrita-completa-do-erp-legado.md)). A produção do legado só troca para a NODU no fim (milestone M11). Quadro: [NODU: Reescrita do ERP](https://github.com/orgs/usepresencia/projects/7).

## Como o trabalho anda

1. Cada milestone tem uma branch `milestone/<numero>-<nome>` derivada da `develop`, nas duas repos. As issues são feitas direto nela, sem branches por issue encadeadas e sem worktree.
2. As issues da milestone listam os requisitos do [registro mestre](requisitos.md) e as tasks `T-NN`, numeradas de forma contínua dentro da milestone.
3. Issues com `status: needs-info` dependem de uma decisão do dono (seção "Decisões pendentes"); a decisão vira ADR antes da implementação.
4. O PR da milestone só abre quando ela fecha, listando issues e requisitos atendidos.

## Milestones

| Milestone | Objetivo | Issues api-nodu | Issues web-nodu |
|---|---|---|---|
| M01: Fundação | Base comum da NODU: login central, identidade, multiempresa, papéis e permissões, shell, configurações, calendário útil, auditoria, segurança. | 10 | 8 |
| M02: Comercial e passagem | Leads das Estratégias A e B, Exame P e U, duplicados, cidades e nichos, API externa v1, CRM e a passagem do Comercial para a Operação. | 19 | 11 |
| M03: Operacional: clientes, jornadas e financeiro | Cliente 360, jornadas e motor de fluxos, contrato e D0, financeiro e régua, onboarding, tarefas e quadro de prazos. | 8 | 6 |
| M04: Método PULSO | Exame de Pulso, check-up e reexame, ciclos de 90 dias, Plano de Tratamento com a regra do balde e as ferramentas de análise. | 3 | 2 |
| M05: Método PROVA e avulsos | Portões, Placar PROVA, Teste de Aval, produção, Gestão (vendas, comissão, crédito) e projetos avulsos com aprovações. | 4 | 2 |
| M06: Reuniões, documentos e conversa | Reuniões e atas assinadas, documentos do cliente, pedidos ao cliente e conversa do lado da equipe. | 3 | 2 |
| M07: Tráfego pago | Encaminhamento ao Tráfego, estratégia versionada, roteiros, campanhas, otimizações, dados da semana e relatório semanal. | 6 | 2 |
| M08: Portal do cliente | Portal por link secreto compatível com os links e senhas atuais: planilha de leads, vendas PROVA, pedidos, aprovações, conversa e documentos. | 7 | 2 |
| M09: Relatórios, boletins e PDFs | Motor do Boletim de Pulso e de Prova, geração e versionamento de PDFs, publicação no portal e imagem do boletim. | 3 | 2 |
| M10: Hoje, alertas e rotinas | Painel Hoje, motor de alertas de todos os painéis, agenda, rotinas agendadas e rotinas LGPD. | 7 | 2 |
| M11: Migração de dados e cutover | Extração e comparação do schema real antes da carga dos dados do Supabase, arquivos do Storage, contas no login central, ensaio e virada da produção do legado para a NODU. | 6 | 1 |
| M12: Padronização da UI e pacote compartilhado | Alinhar a UI construída ao NODU Design System e publicar e adotar os componentes estáveis no `@usepresencia/ui`. | 0 | 2 |

Ordem: M01 é pré-requisito de todas. M02 a M09 seguem a ordem da tabela, porque cada painel usa o que o anterior criou (o Operacional nasce da passagem do Comercial; Tráfego, Portal e Relatórios leem os clientes do Operacional). M10 junta os alertas de todos os painéis. M11 reúne a extração do schema real, a carga e a virada. M12 padroniza a UI e o pacote compartilhado depois da construção dos módulos funcionais.

### M01: Fundação

Base comum da NODU: login central, identidade, multiempresa, papéis e permissões, shell, configurações, calendário útil, auditoria, segurança.

- [web#1](https://github.com/usepresencia/web-nodu/issues/1) Configurar autenticação OIDC no BFF
- [api#1](https://github.com/usepresencia/api-nodu/issues/1) Implementar contexto de identidade e perfis
- [api#2](https://github.com/usepresencia/api-nodu/issues/2) Criar autorização por papel, painel e cliente
- [api#3](https://github.com/usepresencia/api-nodu/issues/3) Construir administração de usuários e acessos
- [web#2](https://github.com/usepresencia/web-nodu/issues/2) Construir administração de usuários e acessos
- [web#3](https://github.com/usepresencia/web-nodu/issues/3) Montar shell, início e menu
- [api#78](https://github.com/usepresencia/api-nodu/issues/78) NODU multiempresa: empresa vinda do token e dados por empresa
- [web#42](https://github.com/usepresencia/web-nodu/issues/42) NODU multiempresa: sessão por empresa, seletor de empresa e botão de setor
- [api#4](https://github.com/usepresencia/api-nodu/issues/4) Implementar configurações editáveis
- [web#4](https://github.com/usepresencia/web-nodu/issues/4) Implementar configurações editáveis
- [api#5](https://github.com/usepresencia/api-nodu/issues/5) Unificar regras de prazo e calendário útil
- [api#6](https://github.com/usepresencia/api-nodu/issues/6) Implementar auditoria e registro de acessos
- [web#5](https://github.com/usepresencia/web-nodu/issues/5) Implementar auditoria e registro de acessos
- [api#7](https://github.com/usepresencia/api-nodu/issues/7) Garantir exclusão lógica e restauração
- [api#8](https://github.com/usepresencia/api-nodu/issues/8) Endurecer segurança da aplicação
- [web#6](https://github.com/usepresencia/web-nodu/issues/6) Endurecer segurança da aplicação
- [api#9](https://github.com/usepresencia/api-nodu/issues/9) Preparar observabilidade e qualidade
- [web#7](https://github.com/usepresencia/web-nodu/issues/7) Preparar observabilidade e qualidade

### M02: Comercial e passagem

Leads das Estratégias A e B, Exame P e U, duplicados, cidades e nichos, API externa v1, CRM e a passagem do Comercial para a Operação.

- [api#11](https://github.com/usepresencia/api-nodu/issues/11) Implementar busca de cidades
- [api#12](https://github.com/usepresencia/api-nodu/issues/12) Reimplementar a API externa v1
- [api#13](https://github.com/usepresencia/api-nodu/issues/13) Integrar CRM Presencia via MCP
- [api#14](https://github.com/usepresencia/api-nodu/issues/14) Modelar a persistência do Comercial e da passagem no Prisma
- [api#15](https://github.com/usepresencia/api-nodu/issues/15) Implementar o domínio do Lead
- [api#16](https://github.com/usepresencia/api-nodu/issues/16) Implementar o domínio do Exame P e U
- [api#17](https://github.com/usepresencia/api-nodu/issues/17) Implementar o domínio da Estratégia B
- [api#18](https://github.com/usepresencia/api-nodu/issues/18) Implementar o domínio da Passagem
- [api#19](https://github.com/usepresencia/api-nodu/issues/19) Implementar os casos de uso de leads
- [api#20](https://github.com/usepresencia/api-nodu/issues/20) Implementar os casos de uso de duplicados
- [api#21](https://github.com/usepresencia/api-nodu/issues/21) Implementar os casos de uso do Exame P e U e do relatório do pré-exame
- [api#22](https://github.com/usepresencia/api-nodu/issues/22) Implementar os casos de uso da Estratégia B
- [api#23](https://github.com/usepresencia/api-nodu/issues/23) Implementar o envio e a decisão da passagem
- [api#24](https://github.com/usepresencia/api-nodu/issues/24) Implementar os anexos do lead
- [api#25](https://github.com/usepresencia/api-nodu/issues/25) Implementar cidades e nichos
- [api#26](https://github.com/usepresencia/api-nodu/issues/26) Implementar a exportação CSV e a importação do artefato
- [api#27](https://github.com/usepresencia/api-nodu/issues/27) Implementar a sincronização de leads com o CRM
- [api#28](https://github.com/usepresencia/api-nodu/issues/28) Expor as rotas REST do Comercial e da passagem
- [web#8](https://github.com/usepresencia/web-nodu/issues/8) Configurar o BFF do Comercial com sessão OIDC
- [web#9](https://github.com/usepresencia/web-nodu/issues/9) Criar a tela de Leads com abas e painel Semana
- [web#10](https://github.com/usepresencia/web-nodu/issues/10) Criar o formulário de cadastro e edição de lead A e B
- [web#11](https://github.com/usepresencia/web-nodu/issues/11) Criar a ficha do lead A
- [web#12](https://github.com/usepresencia/web-nodu/issues/12) Criar a ficha do lead B
- [web#13](https://github.com/usepresencia/web-nodu/issues/13) Criar o painel do Comercial
- [web#14](https://github.com/usepresencia/web-nodu/issues/14) Criar as telas de cidades e nichos
- [web#15](https://github.com/usepresencia/web-nodu/issues/15) Criar as telas de duplicados e de exames P e U
- [web#16](https://github.com/usepresencia/web-nodu/issues/16) Criar a ficha de passagem
- [web#17](https://github.com/usepresencia/web-nodu/issues/17) Criar a fila "Entregas ao Operacional"
- [web#18](https://github.com/usepresencia/web-nodu/issues/18) Criar as telas de importação e de CRM
- [api#29](https://github.com/usepresencia/api-nodu/issues/29) Decidir o destino dos módulos desligados do Comercial

### M03: Operacional: clientes, jornadas e financeiro

Cliente 360, jornadas e motor de fluxos, contrato e D0, financeiro e régua, onboarding, tarefas e quadro de prazos.

- [api#30](https://github.com/usepresencia/api-nodu/issues/30) Modelar o domínio Cliente, Jornada e Produto
- [api#31](https://github.com/usepresencia/api-nodu/issues/31) Implementar o motor de fluxos e o calendário de dias úteis
- [api#32](https://github.com/usepresencia/api-nodu/issues/32) Implementar contratos, conferência e confirmação de D0
- [api#33](https://github.com/usepresencia/api-nodu/issues/33) Implementar o financeiro do cliente e a régua
- [api#34](https://github.com/usepresencia/api-nodu/issues/34) Implementar onboarding e acessos
- [api#35](https://github.com/usepresencia/api-nodu/issues/35) Implementar tarefas e quadro de prazos
- [api#36](https://github.com/usepresencia/api-nodu/issues/36) Expor rotas REST do Operacional com autorização por papel
- [api#79](https://github.com/usepresencia/api-nodu/issues/79) Filtrar clientes liberados em todo repositório ligado a cliente (RN-005, continuação da T-18 de api#2)
- [web#19](https://github.com/usepresencia/web-nodu/issues/19) Construir o painel Operacional e a lista de clientes
- [web#20](https://github.com/usepresencia/web-nodu/issues/20) Construir o Cliente 360 (navegação, dados, histórico e anotações)
- [web#21](https://github.com/usepresencia/web-nodu/issues/21) Construir as telas de contrato e financeiro
- [web#22](https://github.com/usepresencia/web-nodu/issues/22) Construir onboarding e acessos
- [web#23](https://github.com/usepresencia/web-nodu/issues/23) Construir Tarefas, Quadro de prazos e Agenda
- [web#24](https://github.com/usepresencia/web-nodu/issues/24) Implementar rascunho automático e padrões de UX

### M04: Método PULSO

Exame de Pulso, check-up e reexame, ciclos de 90 dias, Plano de Tratamento com a regra do balde e as ferramentas de análise.

- [api#37](https://github.com/usepresencia/api-nodu/issues/37) Implementar o Exame de Pulso (completo, check-up e reexame)
- [api#38](https://github.com/usepresencia/api-nodu/issues/38) Implementar ciclos, Plano de Tratamento e regra do balde
- [api#39](https://github.com/usepresencia/api-nodu/issues/39) Implementar ferramentas de análise e concorrentes
- [web#25](https://github.com/usepresencia/web-nodu/issues/25) Construir as telas do Exame, Ciclo e Plano
- [web#26](https://github.com/usepresencia/web-nodu/issues/26) Construir as telas de Análises

### M05: Método PROVA e avulsos

Portões, Placar PROVA, Teste de Aval, produção, Gestão (vendas, comissão, crédito) e projetos avulsos com aprovações.

- [api#40](https://github.com/usepresencia/api-nodu/issues/40) Implementar portões PROVA e Placar
- [api#41](https://github.com/usepresencia/api-nodu/issues/41) Implementar Teste de Aval e trava de produção
- [api#42](https://github.com/usepresencia/api-nodu/issues/42) Implementar Gestão PROVA: vendas, fechamento, comissão e crédito
- [api#43](https://github.com/usepresencia/api-nodu/issues/43) Implementar projetos avulsos, aprovações e pausas
- [web#27](https://github.com/usepresencia/web-nodu/issues/27) Construir as telas PROVA (portões, Aval, produção, Gestão)
- [web#28](https://github.com/usepresencia/web-nodu/issues/28) Construir o quadro de projetos avulsos e a aba Projeto

### M06: Reuniões, documentos e conversa

Reuniões e atas assinadas, documentos do cliente, pedidos ao cliente e conversa do lado da equipe.

- [api#44](https://github.com/usepresencia/api-nodu/issues/44) Implementar reuniões e atas assinadas
- [api#45](https://github.com/usepresencia/api-nodu/issues/45) Implementar documentos do cliente e armazenamento
- [api#46](https://github.com/usepresencia/api-nodu/issues/46) Implementar pedidos ao cliente e conversa (lado da equipe)
- [web#29](https://github.com/usepresencia/web-nodu/issues/29) Construir Reuniões e atas
- [web#30](https://github.com/usepresencia/web-nodu/issues/30) Construir Documentos, Pedidos e Conversa da equipe

### M07: Tráfego pago

Encaminhamento ao Tráfego, estratégia versionada, roteiros, campanhas, otimizações, dados da semana e relatório semanal.

- [api#47](https://github.com/usepresencia/api-nodu/issues/47) Modelar o esquema Prisma de Tráfego, Portal e Relatórios
- [api#48](https://github.com/usepresencia/api-nodu/issues/48) Implementar o encaminhamento e o ciclo do cliente no Tráfego
- [api#49](https://github.com/usepresencia/api-nodu/issues/49) Implementar a estratégia do tráfego versionada
- [api#50](https://github.com/usepresencia/api-nodu/issues/50) Implementar roteiros de anúncio, campanhas, otimizações, acessos e rastreamento
- [api#51](https://github.com/usepresencia/api-nodu/issues/51) Implementar dados da semana, Teste de Aval e alerta de verba
- [api#52](https://github.com/usepresencia/api-nodu/issues/52) Implementar o relatório semanal de tráfego
- [web#31](https://github.com/usepresencia/web-nodu/issues/31) Construir o painel de Tráfego e as visões transversais
- [web#32](https://github.com/usepresencia/web-nodu/issues/32) Construir a ficha do cliente de tráfego

### M08: Portal do cliente

Portal por link secreto compatível com os links e senhas atuais: planilha de leads, vendas PROVA, pedidos, aprovações, conversa e documentos.

- [api#53](https://github.com/usepresencia/api-nodu/issues/53) Implementar o acesso ao portal por link com compatibilidade total
- [api#54](https://github.com/usepresencia/api-nodu/issues/54) Implementar rate limit e endurecimento do portal
- [api#55](https://github.com/usepresencia/api-nodu/issues/55) Implementar a planilha de leads e as semanas
- [api#56](https://github.com/usepresencia/api-nodu/issues/56) Implementar as vendas PROVA no portal
- [api#57](https://github.com/usepresencia/api-nodu/issues/57) Implementar pedidos, conteúdos, atividades e aprovações do portal
- [api#58](https://github.com/usepresencia/api-nodu/issues/58) Implementar a conversa do portal com anexos
- [api#59](https://github.com/usepresencia/api-nodu/issues/59) Implementar documentos, atas, reuniões, marca e registro de acesso no portal
- [web#33](https://github.com/usepresencia/web-nodu/issues/33) Construir o portal do cliente sem login central
- [web#34](https://github.com/usepresencia/web-nodu/issues/34) Construir a gestão de link e senha do portal na ficha

### M09: Relatórios, boletins e PDFs

Motor do Boletim de Pulso e de Prova, geração e versionamento de PDFs, publicação no portal e imagem do boletim.

- [api#60](https://github.com/usepresencia/api-nodu/issues/60) Implementar o motor do boletim
- [api#61](https://github.com/usepresencia/api-nodu/issues/61) Implementar a geração de PDF e o versionamento de relatórios
- [api#62](https://github.com/usepresencia/api-nodu/issues/62) Implementar a publicação de relatórios no portal e o envio ao CRM
- [web#35](https://github.com/usepresencia/web-nodu/issues/35) Construir as telas de relatórios e modelos
- [web#36](https://github.com/usepresencia/web-nodu/issues/36) Gerar a imagem do boletim no novo stack

### M10: Hoje, alertas e rotinas

Painel Hoje, motor de alertas de todos os painéis, agenda, rotinas agendadas e rotinas LGPD.

- [api#63](https://github.com/usepresencia/api-nodu/issues/63) Portar o motor de alertas
- [api#64](https://github.com/usepresencia/api-nodu/issues/64) Construir painel Hoje e tarefas
- [web#37](https://github.com/usepresencia/web-nodu/issues/37) Construir painel Hoje e tarefas
- [api#65](https://github.com/usepresencia/api-nodu/issues/65) Agendar rotinas da plataforma
- [api#66](https://github.com/usepresencia/api-nodu/issues/66) Implementar agenda
- [web#38](https://github.com/usepresencia/web-nodu/issues/38) Implementar agenda
- [api#67](https://github.com/usepresencia/api-nodu/issues/67) Implementar rotinas LGPD
- [api#68](https://github.com/usepresencia/api-nodu/issues/68) Implementar os alertas do Comercial e da passagem
- [api#69](https://github.com/usepresencia/api-nodu/issues/69) Implementar a geração de alertas do Operacional

### M11: Migração de dados e cutover

Extração e comparação do schema real antes da carga dos dados do Supabase, arquivos do Storage, contas no login central, ensaio e virada da produção do legado para a NODU.

- [api#10](https://github.com/usepresencia/api-nodu/issues/10) Extrair o schema e as funções reais do banco de produção
- [api#70](https://github.com/usepresencia/api-nodu/issues/70) Migrar os dados do Comercial do legado
- [api#71](https://github.com/usepresencia/api-nodu/issues/71) Migrar os dados do legado do Operacional
- [api#72](https://github.com/usepresencia/api-nodu/issues/72) Migrar os arquivos do Storage do Supabase
- [api#73](https://github.com/usepresencia/api-nodu/issues/73) Mapear as contas do Supabase Auth para o login central
- [api#74](https://github.com/usepresencia/api-nodu/issues/74) Ensaiar e executar o cutover do legado para a NODU
- [web#39](https://github.com/usepresencia/web-nodu/issues/39) Manter os links atuais do portal funcionando no novo domínio

### M12: Padronização da UI e pacote compartilhado

Com os módulos funcionais construídos, alinhar a interface ao NODU Design System do Penpot. Publicar os componentes estáveis no `@usepresencia/ui` e depois adotá-los no web-nodu, sem manter cópias locais. A implementação do pacote e a migração dos componentes pertencem a esta milestone.

- [web#43](https://github.com/usepresencia/web-nodu/issues/43) Padronizar a UI com o NODU Design System
- [web#41](https://github.com/usepresencia/web-nodu/issues/41) Mover Card, Avatar, Sidebar e o item da barra para o `@usepresencia/ui`

## Decisões pendentes do dono

Pontos em que o legado diverge da especificação ou em que a reescrita precisa de uma escolha de negócio. Cada um bloqueia as issues marcadas com `status: needs-info` e vira ADR quando decidido.

### Plataforma

1. Regra do financeiro por método: a especificação separa (PULSO: Estratégia; PROVA: Comercial), o legado libera Admin, Estratégia e Comercial em tudo.
2. Acesso do Comercial ao painel Operacional: a especificação dá "status", o legado não dá acesso.
3. Fonte única de prazos: `regras_prazo` (vazia no legado), `fluxos_etapas_modelo` ou valores fixos do motor de alertas.
4. Horas úteis ou corridas nos alertas de passagem (2 h) e de campanha parada.
5. Cadastro de usuários: convite pelo login central ou pré-cadastro na NODU; MFA obrigatório para Proprietário.
6. `clientes_liberados` filtrar todo dado de cliente (hoje só clientes e tráfego).
7. Rotinas LGPD (exportação, anonimização) e retenção de auditoria e registro de acessos.
8. Integração com o CRM: consulta de status, webhook inverso e fila de reenvio, ou fora do escopo.

### Comercial

9. Módulos desligados ou removidos no legado (cadência de 14 dias, funil e Números de sexta da A, módulos próprios da B): abandonar ou portar.
10. Pagamento do lead B (`lead_pagamentos`) e financeiro da jornada (`financeiro_lancamentos`) são registros separados e o D0 só olha o segundo: unificar.
11. Reabrir o Exame depois da passagem (o legado permite, a especificação proíbe).
12. Parcelamento 2x só no Sprint (especificação) ou em qualquer produto (legado).
13. Nova venda para lead que já é cliente e venda repetida do mesmo produto.
14. Envio automático ao CRM no primeiro contato e importação de CSV de leads (citados no histórico, ausentes no código).
15. Catálogos duplicados (`planos` e `produtos`) e preços da B fixos no código: unificar em `Produto`.

### Operacional

16. Máquina de status do cliente: hoje só passagem, contrato e cobrança, onboarding e encerrado são gravados; exame, plano, execução, ritmo, reexame e pausado nunca.
17. Quem confirma o D0 (o Comercial tenta e falha em silêncio; a Estratégia confirma depois).
18. Renovação de contrato e geração de mensalidades além da vigência.
19. Unificar etapas de jornada, tarefas avulsas e tarefas do Tráfego.
20. Portões PROVA por cliente (legado) ou por jornada (especificação), e os status da jornada PROVA.
21. Abatimento automático do crédito de R$ 497 (manual no legado).
22. Reativar ou não o agendamento automático de rituais (desligado em produção por decisão do dono).

### Tráfego, Portal e Relatórios

23. Destino de `cliente_links.token` (link em texto puro) e de `portal_senhas.senha_visivel` (senha legível).
24. Trava de edição da equipe na planilha de leads do cliente e fechamento de semana PROVA.
25. Unificar roteiros de anúncio e roteiros de vídeo.
26. Divergências que mudam números (batimento sem "faltou", vendas líquidas, ROAS, custo por batimento): portar como está e só corrigir com o dono.

## Riscos do cutover

| Risco | Tratamento |
|---|---|
| Banco de produção diferente das migrações (funções, gatilhos e a tabela `contatos_cliente` alterados fora delas) | Extrair e comparar o schema e as funções reais na M11, antes de mapear e carregar os dados (api#10) |
| Regras de negócio em gatilhos, funções e RLS somem na troca | Ligar cada uma a um requisito e testar no domínio ([ADR 0005](adr/0005-regras-do-banco-viram-dominio.md)) |
| Ids do Supabase Auth em dezenas de colunas de autoria e nos tokens da API v1 | Tabela de correspondência com o `sub` do login central (M11) |
| Tokens da API v1 dos agentes externos deixam de valer | Mesmo formato (`pres_` + hash SHA-256), mesmos códigos de erro e limite de 60 por minuto (M02) |
| Links e senhas do portal param de funcionar | Hash e bcrypt legados reproduzidos e 301 do domínio antigo ([ADR 0003](adr/0003-portal-do-cliente-por-link.md), M08 e M11) |
| Arquivos do Storage e URLs assinadas de 180 dias gravadas no banco | Cópia dos 3 buckets e troca por endpoints estáveis (M11) |
| Motor de alertas reabre alertas dispensados ou duplica no CRM | Manter as chaves idempotentes (`alertas.chave`, `relatorios_crm.crm_task_id`) e nunca rodar o cron antigo e o novo juntos |
| Cron de domingo do boletim calcula a semana errada no legado | Corrigir na reescrita com teste e avisar o dono (M09) |

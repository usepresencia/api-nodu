# Requisitos: Plataforma e Transversais (reescrita do ERP Presencia)

Fonte: repositório legado `erp-presencia` (somente leitura). Regra de leitura: o código e as migrações são a verdade do que existe em produção; a `ESPECIFICACAO.md` (spec) diz a intenção. Divergências anotadas na coluna Observação. Destino: `api-nodu` (NestJS + DDD + Prisma) e `web-nodu` (Next.js como BFF), com login central OIDC da Presencia no lugar do Supabase Auth.

## 1. Contexto

1. O ERP atende uma agência com três painéis internos (Comercial, Operacional, Tráfego pago) e um portal do cliente por link; esta área cobre o que é comum a todos.
2. Identidade hoje: Supabase Auth (e-mail e senha, MFA TOTP opcional por usuário), sem cadastro público; o perfil (`profiles`) guarda nome, papéis, situação e restrições por usuário.
3. Autorização em três camadas: `proxy.js` (sessão), guardas de página (`lib/auth/guard.js`) e RLS no Postgres (`tem_papel`, `pode_editar_comercial`, `cliente_liberado`).
4. Quatro papéis acumuláveis (admin, comercial, estrategia, performance), com nível por painel (completo, leitura) e restrições extras por pessoa (telas ocultas e clientes liberados, migração 0075).
5. Configurações editáveis vivem em tabelas (`config` chave-valor, `produtos`, `feriados`, `fluxos_modelo`), parte delas com tela em `/config` e parte só por banco.
6. Tudo é arquivado, nunca apagado (`arquivado_em`, sem política de DELETE, FKs `ON DELETE RESTRICT`); mudanças relevantes vão para `audit_log` por gatilho; logins e aberturas do portal vão para `registro_acessos`.
7. Prazos e alertas: um motor SQL (`gerar_alertas`) recalcula pendências e alimenta o painel Hoje, o contador da barra, o quadro de tarefas e a agenda; roda por cron diário e a cada abertura de `/hoje`.
8. Integrações: CRM Presencia via MCP (JSON-RPC) para leads e relatórios; API REST v1 com tokens Bearer, escopos e limite de 60 req/min para agentes externos; importação idempotente do artefato comercial antigo; busca de cidades no Nominatim.
9. Segurança e LGPD: cabeçalhos HTTP, IP truncado, nenhuma senha de terceiros guardada, hash de tokens, comparação em tempo constante; vários itens da spec (CSP, limite de tentativas, rotinas LGPD, health) não existem.
10. A reescrita troca a base de identidade (OIDC), move regras de RLS e funções SQL para a camada de domínio da API e precisa migrar dados e manter compatibilidade de tokens da API v1.

## 2. Modelo de dados

### 2.1 Tabelas

| Tabela | Colunas principais | Relações | Migrações |
|---|---|---|---|
| `profiles` | `id uuid` (= `auth.users.id`), `nome`, `papeis papel_t[]`, `ativo bool`, `arquivado_em`, `telas_ocultas text[]` (padrão `{}`), `clientes_liberados uuid[]` (NULL = todos), `created_at`, `updated_at` | PK referencia `auth.users` ON DELETE RESTRICT; referenciada por `alertas.responsavel_id`, `arquivos.uploaded_by`, `integracao_tokens.criado_por`, `jornada_etapas.responsavel_id` | 0001, 0003 (gatilho de criação e auditoria), 0007 e 0008 (`proteger_perfil`), 0075 |
| `config` | `chave text PK`, `valor jsonb`, `updated_at` | nenhuma | 0001 (sementes), 0009, 0011, 0022, 0043 (política de `meta_semana`), 0064 (`marca`) |
| `feriados` | `data date PK`, `nome` | usada por `eh_dia_util`, `somar_dias_uteis`, `dias_uteis_entre` e pelas telas (lista de datas) | 0001, 0002 (nacionais 2026 e 2027) |
| `regras_prazo` | `id text PK`, `descricao`, `gatilho`, `unidade` (horas_uteis, dias_uteis, dias_corridos), `deslocamento int`, `papel papel_t`, `ativo` | nenhuma | 0001 (sem semente; não é lida por nenhum código) |
| `planos` | `id text PK`, `nome`, `preco`, `tipo` (unico, mensal), `inclui_trafego`, `camadas text[]`, `recomendado`, `ativo` | nenhuma (legado da Fase 0) | 0001 (substituída na prática por `produtos`) |
| `produtos` | `id text PK` (visao, tracao, escala, landing, site, prova_diagnostico, prova_sprint, prova_gestao, prova_criacao), `nome`, `metodo metodo_t`, `tipo` (unico, mensal), `preco numeric(12,2)`, `ordem`, `ativo`, `config jsonb`, `fluxo_modelo_id` | FK para `fluxos_modelo`; referenciada por `jornadas.produto_id` | 0012, 0014 |
| `fluxos_modelo` / `fluxos_etapas_modelo` | modelo: `codigo`, `nome`, `metodo`, `versao`, `ativo`; etapa: `fluxo_id`, `codigo`, `ordem`, `nome`, `papel_responsavel`, `ancora` (d0, etapa_anterior), `deslocamento`, `unidade` (dias_uteis, dias_corridos), `exige_aprovacao_cliente`, `entregavel`, `texto_guia` | etapa → modelo; `produtos.fluxo_modelo_id` | 0014, 0017, 0053 (fonte real dos prazos de etapa; dono funcional: Operacional) |
| `audit_log` | `id bigint identity`, `user_id`, `origem` (usuario, cliente_link, cron, integracao), `entidade`, `entidade_id uuid`, `acao` (insert, update, delete), `antes jsonb`, `depois jsonb`, `ip inet`, `created_at` | sem FK (texto livre) | 0001, 0003 (`audit_trigger`), gatilhos em várias migrações |
| `registro_acessos` | `id`, `quando`, `tipo` (portal, login), `cliente_id`, `quem` (cliente, equipe), `user_id`, `cidade`, `regiao`, `pais`, `aparelho`, `ip_trunc` | FK `clientes`, FK `auth.users` (RESTRICT) | 0071 |
| `alertas` | `id`, `tipo`, `titulo`, `cliente_id`, `lead_id`, `papel papel_t`, `responsavel_id`, `vence_em timestamptz`, `status` (aberto, feito, adiado, dispensado), `regra`, `rota`, `adiado_motivo`, `adiado_ate date`, `resolvido_em`, `chave text` (única quando não nula), `gerado bool`, `coluna_kanban` (em_andamento, aguardando_cliente, bloqueado ou NULL), `created_at` | FK `profiles` | 0001, 0028, 0030, 0049, 0056 |
| `reunioes` | `cliente_id`, `jornada_id`, `tipo` (13 valores), `titulo`, `marcada_para`, `status` (marcada, realizada, cancelada), `automatico`, `ordem`, `responsavel_papel`, `ata`, `pedidos jsonb`, `proxima_id`, `arquivado_em` | FK `clientes`, `jornadas` | 0028, 0051, 0054, 0069, 0070 (usada pela agenda; dona: Operacional) |
| `jornada_etapas` (leitura transversal) | `jornada_id`, `codigo`, `nome`, `papel_responsavel`, `status` (a_fazer, em_andamento, aguardando_cliente, feito, bloqueado), `vence_em date`, `concluida_em`, `criada_manual`, `arquivado_em` | FK `jornadas` | 0014, 0050 (fonte das tarefas de cliente no Hoje e no quadro) |
| `integracao_tokens` | `id`, `nome` (mín. 2), `token_hash text unique` (SHA-256 hex), `prefixo` (9 primeiros caracteres), `escopos text[]`, `criado_por`, `criado_em`, `revogado_em`, `ultimo_uso_em` | FK `profiles` | 0076, 0077 |
| `integracao_uso` | `token_id`, `janela timestamptz` (minuto), `total int`; PK (`token_id`, `janela`) | FK `integracao_tokens` | 0076 (sem política RLS: só service role) |
| `crm_sync_log` | `id bigint`, `lead_id`, `cliente_id`, `operacao` (enviar_lead, enviar_relatorio, status), `status`, `tentativas`, `erro`, `payload_hash`, `crm_task_id`, `idempotency_key` (única), `payload jsonb`, `criado_em`, `atualizado_em` | sem FK | 0004, 0013 |
| `relatorios_crm` | `relatorio_id PK`, `crm_task_id`, `sync_status` (pending, created, synced, erro), `erro`, `atualizado_em` | FK `relatorios` | 0035 |
| `leads` (colunas transversais) | `origem_id text unique` (importação), `extras jsonb`, `crm_id`, `crm_estagio`, `crm_sync_em`, `google_place_id`, `revisao` (aguardando_revisao, revisado) | dona: Comercial | 0004, 0006, 0076 |
| `cidades`, `nichos` (colunas transversais) | `origem_id unique`, `extras jsonb`, `esgotado` (nichos) | dona: Comercial | 0004, 0006 |
| `arquivos` | `cliente_id`, `lead_id`, `categoria`, `caminho`, `nome`, `mime`, `bytes`, `uploaded_by`, `arquivado_em` | FK `profiles` | 0001 (só Admin na RLS) |

### 2.2 Enums

| Enum | Valores | Migração |
|---|---|---|
| `papel_t` | admin, comercial, estrategia, performance | 0001 |
| `estrategia_t` | A, B | 0001 |
| `camada_t` | P, U, L, S, O | 0001 |
| `metodo_t` | pulso, prova, avulso | 0012 |
| `etapa_lead_t` | banco, semana, dia, contatado | 0004 |
| `exame_tipo_t` | comercial, completo, checkup, reexame | 0004 |
| `jornada_status_t` | ativa, pausada, concluida, cancelada | 0012 |
| Domínios por CHECK (virar enum no Prisma) | `alertas.status`, `alertas.coluna_kanban`, `registro_acessos.tipo/quem`, `regras_prazo.unidade`, `relatorios_crm.sync_status`, `leads.revisao`, `jornada_etapas.status`, escopos da API (`leads:ler`, `leads:escrever`, `exame:escrever`, `prints:escrever`), níveis de painel (completo, leitura, status) | várias |

### 2.3 Chaves de `config` em uso

| Chave | Valor padrão | Quem lê | Quem escreve |
|---|---|---|---|
| `marca` | `{"agencia":"Presencia","contato":"Lucas"}` | todo o app, login, portal (`portal_marca`) | Admin em `/config` |
| `checklist_publicacao` | lista `{id, nome}` | projetos avulsos, relatórios | Admin em `/config` |
| `meta_semana` | `{a, b}` inteiros 0 a 5000 | Comercial | Admin e Comercial (política 0043) |
| `modulos_comercial` | `{"a_followup": false}` | Comercial | só banco |
| `limiar_balde` | `{"S":14,"U":14}` | `components/ExamePlano.js` | só banco |
| `cotas_b`, `metas_b`, `caixa_b` | ver 0009 | `lib/prova/dados.js` | só banco |
| `horario_atendimento` | `{"inicio":"08:00","fim":"18:00"}` | ninguém (código usa constante 8h a 18h) | só banco |
| `sla_resposta_min`, `link_validade_dias` (90), `papel_financeiro`, `metas_comercial` | ver 0001 | ninguém no código atual | só banco |

## 3. Requisitos

Legenda de Tipo: RF funcional, RN regra de negócio, RNF não funcional.

### 3.1 Requisitos funcionais

| ID | Tipo | Descrição | Origem | Observação |
|---|---|---|---|---|
| RF-001 | RF | Autenticar a equipe pelo login central OIDC da Presencia (Authorization Code + PKCE) no BFF `web-nodu`, criando sessão própria em cookie httpOnly. | spec §19.1; `app/(auth)/login/actions.js` | Divergência intencional: legado usa e-mail e senha do Supabase. Definir vínculo `sub` OIDC → `profiles.id`. |
| RF-002 | RF | Sair: encerrar a sessão do BFF e acionar o logout no provedor OIDC; voltar para `/login`. | `login/actions.js#sair` | Spec pede "logout em todos os dispositivos": não existe no legado; avaliar via IdP. |
| RF-003 | RF | Exigir segunda etapa (TOTP) para quem a ativou: sem ela, toda tela e toda rota de download/exportação redireciona para a verificação. | `lib/auth/guard.js`, `lib/auth/segunda-etapa.js`, `app/(auth)/login/verificar` | No OIDC, conferir `acr`/`amr` do token; o cadastro do fator passa a ser do IdP. |
| RF-004 | RF | Permitir à pessoa ativar e desativar o próprio TOTP (QR, segredo manual, código de 6 dígitos; desativar exige código atual). | `app/(app)/perfil/Mfa.js`, `mfa-actions.js` | Com OIDC, substituir por link para a conta no IdP. |
| RF-005 | RF | Redirecionar não logado para `/login` em qualquer rota não pública; redirecionar logado que abre `/login` para `/inicio`. | `proxy.js` | Rotas públicas: `/login`, `/c/*`, `/api/cron/*`, `/api/v1/*`. |
| RF-006 | RF | Barrar perfil inexistente, inativo ou arquivado com a mensagem "Seu acesso ainda não foi liberado. Fale com {marca.contato ou "o administrador"}". | `guard.js#exigirSessao`, `login/page.js` | |
| RF-007 | RF | Criar perfil automaticamente no primeiro acesso, sem papéis, com nome do claim `nome` ou a parte local do e-mail. | 0003 `criar_perfil_ao_cadastrar` | No OIDC: provisionamento "just in time" no callback. |
| RF-008 | RF | Admin cadastra pessoa com nome (2 a 80), e-mail válido e papéis iniciais. | `config/actions.js#criarUsuario` | Legado cria usuário no Supabase com senha provisória (mín. 10). Na reescrita: convite no IdP ou pré-cadastro por e-mail; decisão pendente. |
| RF-009 | RF | Admin edita, por pessoa: papéis, ativo, telas ocultas (comercial, operacional, trafego, financeiro, dashboards) e clientes liberados (todos ou lista). | `config/usuarios/page.js`, `config/actions.js#salvarPapeis` | |
| RF-010 | RF | Listar pessoas não arquivadas por nome, com total de ativas e legenda dos papéis. | `config/usuarios/page.js` | Sem paginação nem busca. |
| RF-011 | RF | Meu perfil: mostrar e-mail, editar o próprio nome, listar os próprios papéis e (se Admin ou Comercial) gerir tokens de API. | `app/(app)/perfil/*`, 0007 | |
| RF-012 | RF | Expor serviço "nomes de perfis" que devolve só `id` e `nome` de uma lista de ids, apenas para usuário logado. | 0041 `nomes_de_perfis` | Usado no rastreamento de autoria. |
| RF-013 | RF | Página `/inicio`: saudação por hora de Brasília, data por extenso, cartões dos painéis permitidos (menos os ocultos), contagem de atrasados por painel, atalhos (Novo lead se vê Comercial; Entregas se vê Comercial ou Operacional) e estado vazio quando não há painel. | `app/(app)/inicio/page.js` | |
| RF-014 | RF | Menu lateral por painel, filtrado por papel e telas ocultas; item ativo é o de prefixo mais específico (inclui aliases `casa`); itens marcados `admin` só para Admin; links Financeiro e Dashboards condicionais. | `lib/menu.js`, `components/Shell.js`, `components/Sidebar.js` | |
| RF-015 | RF | Tela `/config` (só Admin) com seções: Usuários e acessos, Produtos e preços, Identidade da agência, Checklist de publicação, Registro do sistema. | `app/(app)/config/page.js` | Spec lista também `/fluxos`, `/metas`, `/feriados`, `/modelos`, `/integracoes`, `/auditoria`, `/backups`. |
| RF-016 | RF | Admin edita preço (vazio permitido, nunca negativo) e "em uso" de cada produto; produto nunca é apagado. | `config/actions.js#salvarProduto` | Spec pede histórico de versões e "restaurar padrão": não existe. |
| RF-017 | RF | Admin edita a identidade da agência (nome 2 a 60, contato até 60), refletida no sistema, no login e no portal. | `config/actions.js#salvarMarca`, 0064, `lib/marca.js` | Pensado para revenda (white label). |
| RF-018 | RF | Admin edita o checklist de publicação em texto, uma linha por item no formato `código \| nome` ou só `nome`. | `lib/config/checklist.js` | |
| RF-019 | RF | Admin mantém a lista de feriados (incluir, editar nome, arquivar). | spec §7 `/config/feriados`, 0002 | Divergência: legado não tem tela; só semente de 2026 e 2027. Sem feriados de 2028 o cálculo de dias úteis erra. |
| RF-020 | RF | Admin edita as regras de prazo (gatilho, deslocamento, unidade, papel) e os fluxos modelo, com versão. | spec §16.2, §21.11, 0001, 0014 | Divergência: `regras_prazo` existe sem uso; prazos reais vêm de `fluxos_etapas_modelo` e de valores fixos no SQL do motor. Decisão pendente: qual tabela é a fonte. |
| RF-021 | RF | Ler configurações chave-valor para qualquer usuário logado; gravar só Admin, com exceção de `meta_semana` (Admin e Comercial). | 0001, 0043 | |
| RF-022 | RF | Registrar automaticamente em `audit_log` cada insert e update das entidades auditadas, com autor, origem, entidade, id, ação, antes e depois. | 0003 `audit_trigger` | Na reescrita: interceptor de domínio ou extensão Prisma, não gatilho. |
| RF-023 | RF | Tela "Registro do sistema" (`/config/registro`): acessos para Admin e Estratégia; alterações só para Admin; 80 itens mais recentes. | `config/registro/page.js`, `components/RegistroDoSistema.js` | |
| RF-024 | RF | Mostrar o registro filtrado por cliente na ficha do cliente, com "última abertura do link pelo cliente" (data, local, aparelho). | `components/RegistroDoSistema.js` | Filtro por `entidade_id` ou `cliente_id` em antes/depois. |
| RF-025 | RF | Traduzir cada linha de auditoria em frase em português ("alterou o contrato “X”") com até 3 campos principais "campo: de → para". | `lib/registro/traduzir.js` | |
| RF-026 | RF | Registrar acesso a cada login da equipe e a cada abertura do portal (tipo, quem, cliente, usuário, cidade, região, país, aparelho, IP truncado). | `lib/registro/acesso.js`, 0071 | Cidade vem de cabeçalhos `x-vercel-ip-*`: depende da hospedagem. |
| RF-027 | RF | Painel `/hoje`: listar alertas abertos e adiados visíveis ao usuário (até 500), em blocos Atrasados, Vencem hoje, Próximos 7 dias e Adiados, com contador por bloco. | spec §16.1; `app/(app)/hoje/page.js`, `lib/alertas/agrupar.js` | |
| RF-028 | RF | Filtrar o Hoje por painel (Comercial, Operacional, Tráfego, derivado da rota) e por cliente. | `hoje/page.js`, `agrupar.js#PAINEL_DA_ROTA` | Filtro de responsável da spec não existe no Hoje (existe no quadro). |
| RF-029 | RF | Ações por alerta: Abrir (rota), Feito, Adiar (data e motivo), Dispensar (motivo). | `hoje/actions.js`, 0028 e 0030 | |
| RF-030 | RF | Criar tarefa manual: com cliente vira etapa manual da jornada mais antiga do cliente; sem cliente vira alerta `tarefa` para si, para outra pessoa ou para um papel. | `hoje/actions.js#criarTarefa`, 0049, 0050 | |
| RF-031 | RF | Reabrir tarefa avulsa concluída. | `hoje/actions.js#reabrirTarefa` | |
| RF-032 | RF | Contador na barra superior com alertas abertos já vencidos, exibindo "99+" acima de 99 e nada quando zero. | `components/ContadorHoje.js` | |
| RF-033 | RF | Quadro de tarefas `/tarefas` (Kanban e visão por prazo) unindo etapas de clientes, tarefas avulsas e reuniões; mover cartão, criar cartão rápido, editar data; Admin vê e filtra todos, demais veem só o seu. | `app/(app)/tarefas/*`, 0056 | Fronteira com o agente do Operacional: aqui só a infraestrutura de tarefas. |
| RF-034 | RF | Agenda com visões Tudo, Semana (segunda a domingo) e Mês, navegação anterior e próximo, filtros por cliente e papel, agrupada por dia de Brasília. | spec §16.4; `lib/agenda/semana.js`, `operacional/agenda/page.js` | Sem sincronização externa (decisão). |
| RF-035 | RF | Motor de alertas idempotente que cria o alerta que falta (uma vez por chave), reabre adiados vencidos e resolve sozinho os alertas gerados cuja situação deixou de existir. | spec §16.2; 0028 `gerar_alertas` | Detalhes nas RN 19 a 31. |
| RF-036 | RF | Agendador diário do motor de alertas, protegido por segredo. | `vercel.json`, `app/api/cron/alertas/route.js` | Spec pede também execução de hora em hora no horário comercial: não existe. |
| RF-037 | RF | Agendador de rascunhos do boletim (domingo e segunda), protegido por segredo, que devolve feitos, bloqueados e erros. | `app/api/cron/boletins/route.js`, `lib/boletim/gerar.js` | Regra do boletim é do agente de Tráfego; aqui só o agendamento. |
| RF-038 | RF | Selo de prazo reutilizável para etapas: Concluído, Atrasado, Vence hoje, No prazo, Aguardando o cliente (prazo pausado), Sem prazo. | spec §6.4; `lib/prazos.js` | |
| RF-039 | RF | Biblioteca única de dias e horas úteis (somar dias úteis, somar horas úteis, próximo dia útil, dias úteis entre datas) usada por API e banco. | spec P6; `lib/dias-uteis.js`, 0014, 0028 | Hoje duplicada em JS e em SQL. |
| RF-040 | RF | Adaptador de CRM isolado: com `CRM_MCP_URL` e `CRM_MCP_KEY` usa o CRM real (MCP JSON-RPC 2.0, resposta JSON ou SSE); sem eles usa mock que só simula. | spec §17.1 RF-INT-01; `lib/crm/adapter.js`, `lib/crm/mcp.js` | |
| RF-041 | RF | Enviar lead ao CRM: se já tem `crm_id` não faz nada; senão procura oportunidade pelo nome; se achou, vincula; senão cria empresa, contato (se houver telefone ou WhatsApp) e oportunidade; grava `crm_id`, `crm_estagio`, `crm_sync_em`. | `lib/crm/enviar.js`, `lib/crm/servidor.js` | |
| RF-042 | RF | Sincronizar uma etapa (Leads do dia ou Contatados) com o CRM: envia novos, atualiza alterados e ignora os sem mudança, em lotes. | `servidor.js#sincronizarEtapa` | |
| RF-043 | RF | Conferir ou enviar em lote os leads A de uma cidade ainda sem `crm_id`. | `servidor.js#loteCrm` | Cidade padrão "Toledo" fixa no código. |
| RF-044 | RF | Registrar relatório no CRM como tarefa criada e concluída na oportunidade do cliente, retomando de onde parou. | `lib/crm/mcp.js#registrarRelatorio`, 0035 | Ligado por `CRM_ENVIAR_RELATORIOS=sim`. |
| RF-045 | RF | Gravar cada operação de CRM em `crm_sync_log` (operação, lead ou cliente, status enviado ou erro, tentativas, erro legível até 500 caracteres). | spec RF-INT-02; `adapter.js#registroDeLog` | |
| RF-046 | RF | Consultar o estágio do lead no CRM (`consultarStatus`) periodicamente e sob demanda. | spec §17.1 | Divergência: só existe no mock. |
| RF-047 | RF | Receber webhook assinado do CRM para atualizar o status do lead, ignorando eventos desconhecidos. | spec §17.2 (opcional) | Não existe no legado. |
| RF-048 | RF | Criar token de integração em Meu perfil (nome mín. 2, ao menos um escopo), exibindo o token uma única vez; listar tokens próprios (nome, prefixo, criado, revogado, último uso); revogar. | `perfil/TokensApi.js`, `perfil/token-actions.js`, 0076 | |
| RF-049 | RF | `GET /api/v1/cidades`: cidades não arquivadas (id, nome, uf) por nome. | `app/api/v1/cidades/route.js` | Escopo `leads:ler`. |
| RF-050 | RF | `GET /api/v1/nichos[?cidade_id]`: nichos não arquivados (id, nome, cidade_id). | `app/api/v1/nichos/route.js` | Escopo `leads:ler`. |
| RF-051 | RF | `GET /api/v1/leads?lista=hoje\|banco&sem_exame=true&limite&pagina`: leads A não arquivados e sem cliente, com `tem_exame` e `url`. | `app/api/v1/leads/route.js` | Escopo `leads:ler`. |
| RF-052 | RF | `POST /api/v1/leads`: cria lead com validação de campos e relações, deteção de duplicado e marca `revisao = aguardando_revisao`. | `lib/api/v1.js#criarLeadApi` | Escopo `leads:escrever`. |
| RF-053 | RF | `POST /api/v1/leads/lote`: cria até 50 leads e devolve resultado por índice (201, 409 ou 422) e totais. | `app/api/v1/leads/lote/route.js` | |
| RF-054 | RF | `PATCH /api/v1/leads/{id}`: atualiza só os campos enviados. | `v1.js#atualizarLeadApi` | Escopo `leads:escrever`. |
| RF-055 | RF | `PUT /api/v1/leads/{id}/exame-pu`: grava notas P1 a P4 e U1 a U4, observações e 3 pontos; devolve índice recalculado. | `v1.js#gravarExameApi` | Escopo `exame:escrever`. |
| RF-056 | RF | `POST /api/v1/leads/{id}/prints` (multipart, campos `imagem` ou `prints`): anexa imagens ao lead. | `app/api/v1/leads/[id]/prints/route.js` | Escopo `prints:escrever`. |
| RF-057 | RF | `GET /api/v1/openapi.json` público com a documentação OpenAPI 3.0.3 da API. | `lib/api/openapi.js` | |
| RF-058 | RF | Importar o pacote JSON do artefato comercial em dois modos: conferir (só resumo de leads A/B, cidades, exames) e importar (grava e devolve contagens). | spec §17.3; `app/(app)/comercial/importar/*`, `lib/importacao/artefato.js` | Divergência: sem prints para Storage e sem importação CSV de leads (spec pede ambos). |
| RF-059 | RF | Sugerir cidades brasileiras enquanto digita (mín. 3 caracteres, até 6 resultados sem repetição de nome e UF), só para equipe logada. | `app/api/geo/cidades/route.js`, `lib/geo.js` | Não confere a segunda etapa (dívida registrada no HANDOFF). |
| RF-060 | RF | Rotina administrativa LGPD: exportar e excluir (anonimizar) os dados de um lead ou cliente, com registro em auditoria. | spec §19.5, §21.3 | Não existe no legado. |
| RF-061 | RF | Admin restaura registro arquivado. | spec §21.3 | Não existe tela genérica de restauração no legado. |
| RF-062 | RF | Endpoint de saúde `/api/health` para monitoramento. | spec §20 | Não existe no legado. |

### 3.2 Regras de negócio

| ID | Tipo | Descrição | Origem | Observação |
|---|---|---|---|---|
| RN-001 | RN | Papéis válidos: admin, comercial, estrategia, performance; uma pessoa pode ter vários; o nível num painel é o melhor entre seus papéis (completo > leitura > status). | spec §4.1; `lib/auth/papeis.js` | |
| RN-002 | RN | Acesso por painel. Comercial: admin e comercial completo, estrategia leitura. Operacional: admin e estrategia completo, performance leitura. Tráfego: admin e performance completo, estrategia leitura. Sem nível = sem acesso (volta para `/inicio`). | `papeis.js#ACESSO` | Divergência: spec dá ao Comercial "status" no Operacional; o código não dá acesso ao painel Operacional ao papel comercial (só às passagens). |
| RN-003 | RN | Financeiro (contrato, cobrança, baixa) liberado para admin, estrategia e comercial, em qualquer método; performance nunca vê valores, comissão nem contrato. | `papeis.js#podeVerFinanceiro`, `guard.js#exigirFinanceiro` | Divergência: spec §4.3 diz PULSO só Estratégia/Admin e PROVA só Comercial/Admin; `config.papel_financeiro` existe mas não é lido. |
| RN-004 | RN | Telas ocultas só escondem, nunca liberam além do papel; valores possíveis: comercial, operacional, trafego, financeiro, dashboards. | 0075; `config/actions.js` | No legado é só interface (guardas e menu), sem RLS. Na API deve ser regra de autorização. |
| RN-005 | RN | `clientes_liberados = NULL` vê todos os clientes que o papel permite; lista não vazia vê só esses; Admin ignora a restrição; marcar "só alguns" sem nenhum cliente equivale a NULL. | 0075 `cliente_liberado`, `config/actions.js` | Divergência: RLS restritiva só em `clientes` e `trafego_clientes`; tabelas filhas (jornadas, contratos, alertas, reuniões) não filtram. Na reescrita aplicar em todo agregado ligado a cliente. |
| RN-006 | RN | Só o Admin muda papéis, ativo, arquivado_em, id, telas_ocultas e clientes_liberados; a própria pessoa só muda o nome (2 a 80 caracteres). Operações de sistema sem usuário logado passam. | 0007, 0008, 0075 `proteger_perfil`; `perfil/actions.js` | |
| RN-007 | RN | O Admin não pode tirar o próprio papel admin nem se desativar. | `config/actions.js#salvarPapeis` | |
| RN-008 | RN | Usuário novo nasce sem papéis e não vê painel até o Admin liberar; usuário é desativado com `ativo = false` (nunca apagado). | 0003; spec §19.1 | |
| RN-009 | RN | Leitura de perfis: cada um lê o próprio; Admin lê e edita todos; nome de qualquer pessoa só pelo serviço de nomes. | 0001, 0041 | |
| RN-010 | RN | Mensagem de erro de login única ("E-mail ou senha incorretos.") para não revelar se o e-mail existe. | `login/actions.js` | No OIDC passa ao IdP. |
| RN-011 | RN | Código TOTP: exatamente 6 dígitos; fatores TOTP não verificados são removidos antes de novo cadastro. | `mfa-actions.js` | Spec: MFA obrigatório para Admin; legado não obriga. |
| RN-012 | RN | Configurações (`config`, `feriados`, `planos`, `regras_prazo`, `produtos`): qualquer logado lê; só Admin cria, altera ou arquiva. Mudança de produto vale para próximos clientes e relatórios. | 0001, `config/actions.js` | |
| RN-013 | RN | Checklist: código é o slug (sem acento, minúsculo, `_`, até 40 caracteres) do código informado ou do nome; código nunca muda depois de criado; recusa linha inválida, item repetido e lista vazia. | `lib/config/checklist.js` | |
| RN-014 | RN | Marca padrão quando não configurada: agência "Presencia", contato "Lucas"; o portal só recebe agência e contato. | `lib/marca.js`, 0064 | |
| RN-015 | RN | Dia útil = segunda a sexta, menos feriados da tabela, no fuso America/Sao_Paulo; somar 0 dias úteis devolve o próximo dia útil (o próprio, se útil). | spec P6; `dias-uteis.js`, 0014 | |
| RN-016 | RN | Horas úteis: abaixo de 24 h contam só dentro do expediente 8h às 18h em dias úteis (sexta 17h + 2 h = segunda 9h); 24 h ou mais viram dias úteis (cada 24 h = 1 d.u., mesmo horário; sexta 15h + 24 h = segunda 15h). | `dias-uteis.js#somarHorasUteis`; spec §23.3 | Interpretação marcada "a confirmar com o Lucas". Expediente fixo no código, não lê `config.horario_atendimento`. |
| RN-017 | RN | Selo de prazo: status feito → Concluído; sem `vence_em` → Sem prazo; vencido e `aguardando_cliente` → pausado (não conta como atraso da equipe); vencido → Atrasado; hoje → Vence hoje; futuro → No prazo. | `lib/prazos.js` | |
| RN-018 | RN | Agrupamento do Hoje (data em Brasília): adiado vai para Adiados; vence antes de hoje → Atrasados; hoje → Vencem hoje; até hoje + 7 → Próximos 7 dias; depois disso não aparece. | `lib/alertas/agrupar.js` | |
| RN-019 | RN | Painel do alerta pela rota: começa com `/trafego` → Tráfego; `/comercial` → Comercial; qualquer outra → Operacional. | `agrupar.js#PAINEL_DA_ROTA` | |
| RN-020 | RN | Adiar exige data posterior a hoje (Brasília) e motivo com 3+ caracteres; dispensar exige motivo com 3+ caracteres; quem pode: responsável nomeado, Admin ou quem tem o papel do alerta. | 0028, 0030 | |
| RN-021 | RN | Visibilidade de alertas: responsável nomeado, quem tem o papel do alerta ou Admin. Tarefa avulsa pode ser criada para si por qualquer um; para outra pessoa ou papel, só Admin ou Estratégia. Tarefa dentro de cliente: só Admin ou Estratégia e só se o cliente tem jornada. | 0001, 0049, `hoje/actions.js` | |
| RN-022 | RN | Motor: alerta é criado uma vez por `chave`; o que o usuário marcou feito, dispensado ou adiado não é recriado; alertas gerados que saíram da lista viram `feito` automaticamente; tarefas manuais (`gerado = false`) nunca são resolvidas pelo motor; adiados com `adiado_ate <= hoje` voltam a aberto. | 0028, 0049 | |
| RN-023 | RN | Alerta de etapa: etapa não feita, não arquivada, de jornada ativa, com `vence_em` até hoje + 2 dias; título "Atrasada:" ou "Vence logo:"; vence às 23h59 de Brasília; papel da etapa ou estrategia se o papel for cliente. | 0028 bloco 1, 0050 | |
| RN-024 | RN | Aprovação do cliente sem resposta: lembrete com 2 dias úteis e "Ligue para o cliente" com 5 dias úteis desde o envio; papel estrategia. | 0028 bloco 2 | |
| RN-025 | RN | Régua financeira: lembrete de D-3 a D0; contato no privado a partir de D+3; "pausar entregas (aviso no privado, nunca no grupo)" a partir de D+7; papel comercial para diagnostico, sprint, gestao, comissao e credito, senão estrategia. Crédito do Diagnóstico: alerta diário quando faltam 0 a 4 dias. | spec §16.3, §24.3; 0028 bloco 3 | Spec cita alertas D10, D12 e D14 para o crédito; código usa janela de 4 dias antes do vencimento. |
| RN-026 | RN | Vigência de contrato assinado, vigente ou vencendo: alertas nas faixas 60, 30 e 7 dias antes do fim. | 0028 bloco 4 | |
| RN-027 | RN | Tráfego no ar: planilha da semana anterior ainda aberta a partir de segunda 9h; boletim da semana anterior não enviado a partir de segunda 12h; otimização de segunda (até quarta) ou de quinta (a partir de quinta) sem registro; campanha pausada com prazo de 1 hora. Papel performance. | 0028 blocos 5 a 7 | Campanha usa 1 h corrida no SQL e 1 h útil no JS (`lib/trafego/painel.js`): divergência interna. |
| RN-028 | RN | Reuniões: reunião marcada que já passou gera "Registrar a reunião"; jornada PULSO ativa entre D0 e D90 sem próxima reunião marcada gera "Marcar a próxima reunião". | 0028 bloco 8 | |
| RN-029 | RN | Passagem com situação `nova` há mais de 2 horas gera alerta para estrategia. | 0028 bloco 9 | Spec diz 2 h úteis; código usa 2 h corridas. |
| RN-030 | RN | Fechamento PROVA com reembolsos acima de 10% das vendas brutas gera alerta para comercial. | 0028 bloco 10 | |
| RN-031 | RN | Comercial: alerta diário para lead parado em "Leads do dia" sem contato e alerta de semana sem leads às segundas 9h (chaves `dia_parado` e `semana_vazia`). | 0042 | O texto SQL não está versionado (aplicado direto no banco). Extrair do banco antes de reescrever. |
| RN-032 | RN | Rituais automáticos desligados: `agendar_rituais` devolve 0 e reuniões automáticas antigas não realizadas foram arquivadas; a equipe marca reuniões à mão. | 0051 | Spec §16.3 previa geração automática (kickoff D3, exame D8, plano D10, ritmo a cada 15 dias, check-ups D30 e D60, reexame D90). |
| RN-033 | RN | Selos da semana de tráfego: planilha ok se fechada, senão atrasada depois de segunda 9h; boletim ok se enviado, senão atrasado depois de segunda 12h; otimização de segunda atrasada a partir de terça; de quinta atrasada a partir de sexta e "futuro" antes de quinta. | `lib/agenda/semana.js#selosDaSemana` | |
| RN-034 | RN | Auditoria imutável: ninguém altera nem apaga `audit_log` pelo app; só Admin lê. Entidades auditadas hoje: acessos, alertas, anotacoes_cliente, clientes, contratos, financeiro_lancamentos, lead_pagamentos, leads, pedidos_cliente, profiles, relatorio_publicacoes, relatorios, relatorios_trafego, reunioes. | spec §19.3; 0001, 0003 | Spec exige auditar também exame final, links e permissões: `cliente_links` e exames não têm gatilho. `ip` nunca é preenchido. |
| RN-035 | RN | Tradução de auditoria ignora campos técnicos (`updated_at`, `atualizado_em`, `ultimo_acesso_em`, `equipe_visto_em`, `visto_ultimo_em`, `visto_vezes`, `editada_em`, `ip_trunc`); update sem mudança real não aparece; valores mostram "vazio", "alterado" (objeto), "preenchido" (data) ou texto até 60 caracteres. | `lib/registro/traduzir.js` | |
| RN-036 | RN | Registro de acessos: aberturas repetidas com mesmo tipo, quem, cliente, usuário, aparelho e IP truncado dentro de 30 minutos contam uma vez; falha no registro nunca derruba a tela; acessos são lidos por Admin e Estratégia; só o servidor grava. | `lib/registro/acesso.js`, 0071 | |
| RN-037 | RN | IP guardado só truncado: IPv4 `a.b.c.x`; IPv6 com os 3 primeiros grupos e `::x`; aparelho descrito como "Tipo · Navegador · Sistema" (Celular, Tablet ou Computador). | `lib/registro/ambiente.js` | |
| RN-038 | RN | Exclusão lógica: a interface nunca apaga; arquivar = preencher `arquivado_em`; FKs das entidades principais com RESTRICT; sem permissão de DELETE para usuários. | spec §21.3; 0010 e outras | |
| RN-039 | RN | Token da API: formato `pres_` + 32 bytes aleatórios em base64url; guarda-se só SHA-256 hex e o prefixo (9 caracteres); token revogado nunca volta; criar token só para Admin ou Comercial. | `lib/api/v1.js`, 0076 | |
| RN-040 | RN | Autenticação da API, na ordem: cabeçalho `Bearer` ausente → 401 `nao_autenticado`; hash desconhecido → 401 `token_invalido`; revogado → 401 `token_revogado`; dono inativo, arquivado ou sem papel admin/comercial → 403 `dono_sem_acesso`; mais de 60 requisições no minuto → 429 `limite_excedido` com `retry_after_segundos: 60`; sem escopo → 403 `sem_escopo`. Toda resposta autenticada leva `X-RateLimit-Limit` e `X-RateLimit-Remaining`; atualiza `ultimo_uso_em`. | `lib/api/v1.js#autenticar` | A contagem acontece antes da checagem de escopo (requisição sem escopo consome cota). |
| RN-041 | RN | Escopos: `leads:ler` (ler leads, cidades e nichos), `leads:escrever` (cadastrar e atualizar), `exame:escrever` (Exame P e U), `prints:escrever` (anexar prints). | `lib/api/v1.js#ESCOPOS` | |
| RN-042 | RN | Validação da API: campo desconhecido → 422 com o nome do campo; valor objeto ou lista → 422; JSON inválido → 422; `cidade_id` e `nicho_id` precisam ser UUID existentes e não arquivados; nicho precisa ser da cidade informada; `lista` só "hoje" ou "banco" (padrão banco). | `lib/api/v1.js`, `lib/api/rotas.js` | |
| RN-043 | RN | Duplicado na API: mesmo `google_place_id`, telefone/WhatsApp ou Instagram → 409 `duplicado` com `id`, `url` e lista de duplicados; no lote, cada criação entra na base de comparação dos itens seguintes. | `v1.js#MOTIVOS_API`, `leads/lote/route.js` | |
| RN-044 | RN | Lead criado ou alterado pela API fica `revisao = aguardando_revisao`; a API nunca marca "Pré-análise realizada" nem "Contatado"; o autor no rastreamento é "Agente (nome do token)". | `v1.js`, HISTORICO 09/12/2026 | |
| RN-045 | RN | Exame pela API: nota inteira de 0 a 5; exame congelado → 409 `exame_congelado`; lead inexistente ou arquivado → 404. | `v1.js#gravarExameApi` | |
| RN-046 | RN | Listagem de leads da API: só estratégia A, não arquivados, sem cliente; `lista=hoje` = etapa dia com `dia` = hoje (Brasília); limite 1 a 100 (padrão 50); página mín. 1; base lida limitada a 2000 linhas. | `app/api/v1/leads/route.js` | Paginação em memória: total nunca passa de 2000. |
| RN-047 | RN | Lote da API: de 1 a 50 leads; aceita `{ leads: [...] }` ou lista direta; resposta 200 com `total`, `criados`, `duplicados`, `invalidos` e `resultados` na ordem recebida. | `leads/lote/route.js` | |
| RN-048 | RN | CRM: repetição com 3 tentativas e espera de 300 ms, 600 ms; timeout de 60 s por chamada; erros 429, 5xx, rede e timeout são transitórios; mensagens fixas para 401, 403, 404 e 409; `isError` do MCP é falha. | spec RF-INT-02; `adapter.js`, `mcp.js` | `comRepeticao` repete qualquer erro, inclusive não transitório. |
| RN-049 | RN | CRM, lead: casa com oportunidade quando o nome normalizado (sem acento, minúsculo) tem 4+ caracteres e um contém o outro; título da oportunidade "Nome - Cidade-UF - Nicho" (até 180); chaves `externalId = erp:lead:{id}` e `idempotencyKey = erp-lead-{id}-{empresa\|contato\|oportunidade}`; etapa "Contato iniciado" se contatado, senão "Novos leads"; origem "ERP Presencia" ou "ERP Presencia · Estratégia B". | `lib/crm/enviar.js` | |
| RN-050 | RN | CRM, atualização: lead mudou se não tem `crm_id`, não tem `crm_sync_em` ou `updated_at` > `crm_sync_em` + 10 s; atualiza empresa e só avança de "Novos leads" para "Contato iniciado", nunca volta; lote de 20 por vez; base de até 500 leads. | `enviar.js`, `servidor.js` | |
| RN-051 | RN | CRM, relatório: descrição até 2000 caracteres com cabeçalho e rodapé (link e referência) reservados antes de resumir; título "Pré-análise comercial \| {empresa}" até 180; `idempotencyKey = relatorio-{id}-{versao}`; recusa link com localhost; exige responsável e oportunidade; grava `crm_task_id` antes de concluir; nunca recria tarefa já criada. | `lib/crm/mcp.js` | |
| RN-052 | RN | CRM fora do ar nunca derruba o ERP: a falha vira log e mensagem legível. | spec RF-INT-05; `servidor.js` | Divergência: spec pede fila com reenvio automático; legado só registra o erro. |
| RN-053 | RN | Importação do artefato: idempotente por `origem_id` (`artefato:{id}` para cidade e lead, `artefato:{cidade}:{nicho}` para nicho); o que já existe é mantido, nunca sobrescrito; um exame comercial por lead; nichos da A não se ligam a leads B; todo o registro original vai para `extras.artefato`; lotes de 100; falha no meio preserva o que já foi gravado. | spec §17.3; `importar/actions.js`, `artefato.js` | |
| RN-054 | RN | Mapeamento do artefato: etapa do lead contatado > dia > semana > banco; semana "AAAA-SNN" vira a segunda-feira ISO; telefone com menos de 8 dígitos vai para observações; trilha só 1, 2 ou 3. Pacote exige listas `leads`, `cidades` e `exames` e `id` em cada lead e cidade. | `lib/importacao/artefato.js` | Só Comercial com nível completo importa. |
| RN-055 | RN | Geo: só cidades do Brasil (city, town, village, municipality); UF pelo código ISO `BR-XX` ou pelo nome do estado; descarta sem nome, UF ou coordenadas válidas; sem repetição de nome e UF; consulta até 80 caracteres; cache de 24 h; falha devolve lista vazia e aviso. | `lib/geo.js`, `api/geo/cidades` | |
| RN-056 | RN | Agendamentos (UTC): alertas diário às 10h (7h de Brasília); boletins domingo 23h e segunda 11h (domingo 20h e segunda 8h de Brasília). Sem `CRON_SECRET` ou sem chave de serviço → 503; segredo errado → 401. | `vercel.json`, `app/api/cron/*` | |
| RN-057 | RN | Alertas só dentro do sistema: nenhuma mensagem sai para o cliente nem por e-mail. | spec §16 (decisão) | |
| RN-058 | RN | LGPD: lead com `fim = 'nao'` não recebe nova abordagem; leads descartados anonimizados após 12 meses; nenhum campo de saúde, queixa ou senha de plataforma de terceiros. | spec §19.3, §19.5 | Anonimização automática não existe no legado. |

### 3.3 Requisitos não funcionais

| ID | Tipo | Descrição | Origem | Observação |
|---|---|---|---|---|
| RNF-001 | RNF | Autorização aplicada no servidor (API) em toda leitura e escrita, nunca só na interface; testes automáticos por papel (permitido e negado) para cada recurso. | spec §4.2, §19.2, §21.6 | Legado dependia de RLS; testes de RLS só até a fase 15 (0028 a 0078 sem teste). |
| RNF-002 | RNF | Credenciais de serviço (banco, CRM, cron) só no servidor; nenhuma no bundle do navegador. | spec §19.2, §23.2 | |
| RNF-003 | RNF | Cabeçalhos em todo o app: `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(self), geolocation=()`, sem `X-Powered-By`; HSTS. | spec §19.4; `next.config.mjs` | |
| RNF-004 | RNF | Content-Security-Policy restritiva (fontes e domínios do IdP liberados). | spec §19.4 | Não existe no legado. |
| RNF-005 | RNF | Limite de tentativas no login e em `/c/*` (sugestão do legado: 30 req/min por IP no portal). | spec §19.1, `docs/PUBLICACAO.md` | Não existe no legado. |
| RNF-006 | RNF | Comparação de segredos (cron, webhook) em tempo constante. | `lib/seguranca.js` | |
| RNF-007 | RNF | Erros de API, cron e integração não expõem detalhe interno; detalhe só no log do servidor. | `lib/api/rotas.js`, `api/cron/*` | |
| RNF-008 | RNF | Respostas da API v1 em `application/json; charset=utf-8` com `Cache-Control: no-store`. | `lib/api/v1.js#resposta` | |
| RNF-009 | RNF | Corpo de ações de formulário até 25 MB (prints de até 8 MB, vários por vez). | `next.config.mjs` | |
| RNF-010 | RNF | Telas principais em menos de 2 s com 5.000 leads e 100 clientes; listas paginadas (120); índices nas colunas de filtro. | spec §20 | Legado: 55 FKs sem índice e listas sem paginação. |
| RNF-011 | RNF | Disponibilidade alvo de 99,5%; falha do CRM não derruba o sistema. | spec §20 | |
| RNF-012 | RNF | Somente pt-BR, moeda BRL, fuso America/Sao_Paulo, datas dd/mm/aaaa; toda regra de data calculada no fuso de Brasília, independente do fuso do servidor. | spec §20; `dias-uteis.js` | Legado tem mais de 12 variações de `hojeIso`: centralizar. |
| RNF-013 | RNF | Observabilidade: logs de erro, health check, métricas de falha do CRM e dos PDFs. | spec §20 | Só logs existem no legado. |
| RNF-014 | RNF | Regras de cálculo (dias úteis, prazos, agrupamento de alertas, tradução de auditoria, checklist, geo, API) com testes unitários reaproveitando os casos do legado (`*.test.js`). | spec §20, §21.6 | |
| RNF-015 | RNF | Migrações só aditivas (expandir, migrar, contrair); comandos destrutivos bloqueados por verificação automática; contagens antes e depois iguais ou maiores; idempotência. | spec §21.2, §21.4; `scripts/checar-migracao.js`, `scripts/contagens.js` | Adaptar ao Prisma Migrate. |
| RNF-016 | RNF | Ambientes de banco separados para teste e produção; preview sempre no teste. | spec §21.1 | Legado tem um só projeto Supabase servindo de produção. |
| RNF-017 | RNF | Backup automático, exportação semanal das tabelas críticas e teste de restauração trimestral; backup antes de toda migração em produção. | spec §19.6, §21.5 | |
| RNF-018 | RNF | Mobile primeiro para o Hoje; WCAG AA nas telas principais; navegadores Chrome, Safari e Edge atuais. | spec §20 | |
| RNF-019 | RNF | CI bloqueia merge com falha de lint, build, testes unitários, testes de autorização, checagem de migração e E2E do que mudou; `npm audit` sem críticos. | spec §21.7, §23.2 | Legado sem E2E. |
| RNF-020 | RNF | Janela de publicação em produção entre 22h e 6h de Brasília, salvo autorização do dono. | `docs/HISTORICO_E_DECISOES.md` | |
| RNF-021 | RNF | Chamadas externas com timeout (CRM 60 s) e identificação genérica de cliente HTTP (Nominatim exige User-Agent). | `lib/crm/mcp.js`, `api/geo/cidades` | Respeitar política de uso do Nominatim (1 req/s). |
| RNF-022 | RNF | Retenção do contador de uso da API (`integracao_uso`) e do `registro_acessos` com limpeza periódica. | 0076, 0071 | Legado nunca limpa: tabelas crescem sem limite. |

## 4. Endpoints e telas legadas da área

| Rota | Tipo | O que faz |
|---|---|---|
| `/` (`app/page.js`) | tela | Entrada; o proxy leva a `/login` ou `/inicio`. |
| `/login` | tela + ação `entrar` | Login por e-mail e senha, registra acesso, desvia para verificação se houver TOTP. |
| `/login/verificar` | tela + ação `verificarCodigo` | Pede o código TOTP de 6 dígitos (aal2). |
| ação `sair` | Server Action | Encerra sessão e volta ao login. |
| `/inicio` | tela | Saudação, cartões dos painéis, atrasados por painel, atalhos. |
| `/perfil` | tela + ações `salvarNome`, `iniciarMfa`, `confirmarMfa`, `removerMfa`, `criarToken`, `revogarToken` | Nome, verificação em duas etapas, tokens da API, papéis. |
| `/config` | tela + ações `salvarProduto`, `salvarMarca`, `salvarChecklist` | Configurações do Admin. |
| `/config/usuarios` | tela + ações `salvarPapeis`, `criarUsuario` | Pessoas, papéis, ativo, telas ocultas, clientes liberados, cadastro. |
| `/config/registro` | tela | Registro geral de acessos e alterações. |
| `/hoje` | tela + ações `concluirAlerta`, `adiarAlerta`, `dispensarAlerta`, `criarTarefa`, `reabrirTarefa` | Painel de alertas; chama `gerar_alertas` a cada abertura. |
| `/tarefas` | tela + ações `moverCartao`, `criarCartaoRapido` | Quadro Kanban e visão por prazo. |
| `/operacional/agenda` | tela | Agenda semana, mês e "tudo" com selos de rituais (dona funcional: Operacional). |
| `/comercial/importar` | tela + ação `importarArtefato` | Conferir e importar o JSON do artefato. |
| `GET /api/cron/alertas` | rota (Bearer `CRON_SECRET`) | Executa `gerar_alertas` com chave de serviço; devolve `{ ok, novos, em }`. |
| `GET /api/cron/boletins` | rota (Bearer `CRON_SECRET`) | Gera rascunhos de boletim da semana anterior para clientes com tráfego. |
| `GET /api/geo/cidades?q=` | rota (sessão) | Sugestão de cidades via Nominatim. |
| `GET /api/respostas/contagem` | rota (sessão) | Contador de respostas de clientes não vistas pela equipe (bolinha e som); Admin, Estratégia e Performance. |
| `GET /api/v1/cidades` | API (token, `leads:ler`) | Lista cidades. |
| `GET /api/v1/nichos` | API (token, `leads:ler`) | Lista nichos, filtro por cidade. |
| `GET /api/v1/leads` | API (token, `leads:ler`) | Leads A pendentes, filtros `lista`, `sem_exame`, paginação. |
| `POST /api/v1/leads` | API (token, `leads:escrever`) | Cria lead. |
| `POST /api/v1/leads/lote` | API (token, `leads:escrever`) | Cria até 50 leads. |
| `PATCH /api/v1/leads/{id}` | API (token, `leads:escrever`) | Atualiza campos enviados. |
| `PUT /api/v1/leads/{id}/exame-pu` | API (token, `exame:escrever`) | Grava Exame P e U. |
| `POST /api/v1/leads/{id}/prints` | API (token, `prints:escrever`) | Anexa imagens. |
| `GET /api/v1/openapi.json` | API pública | Documentação OpenAPI. |
| Funções SQL chamadas por RPC | banco | `gerar_alertas`, `adiar_alerta`, `concluir_alerta`, `agendar_rituais` (no-op), `nomes_de_perfis`, `portal_marca`, `integracao_contar`, `cliente_liberado`, `tem_papel`, `pode_editar_comercial`, `eh_dia_util`, `proximo_dia_util`, `somar_dias_uteis`, `dias_uteis_entre`, `ritual_em`. |

## 5. Sugestão de issues

1. **Configurar autenticação OIDC no BFF** (web-nodu). Atende: RF-001, RF-002, RF-003, RF-005, RN-010, RNF-002.
   - [ ] Fluxo Authorization Code + PKCE com o IdP da Presencia
   - [ ] Sessão em cookie httpOnly, Secure, SameSite=Lax, com renovação por refresh token
   - [ ] Middleware que protege rotas internas e libera `/login`, `/c/*`, `/api/cron/*`, `/api/v1/*`
   - [ ] Exigir `acr`/`amr` de segunda etapa quando o perfil a exige
   - [ ] Logout local e no IdP
   - [ ] Repassar access token à API (`api-nodu`) em cada chamada

2. **Implementar contexto de identidade e perfis** (api-nodu). Atende: RF-006, RF-007, RF-011, RF-012, RN-006, RN-008, RN-009.
   - [ ] Validar JWT do IdP (JWKS, issuer, audience)
   - [ ] Agregado `Perfil` (nome, papéis, ativo, arquivado, telas ocultas, clientes liberados, `oidc_sub`)
   - [ ] Provisionamento no primeiro acesso sem papéis
   - [ ] Endpoint "eu" e edição do próprio nome (2 a 80)
   - [ ] Endpoint de nomes por lista de ids
   - [ ] Bloqueio de perfil inativo ou arquivado

3. **Criar autorização por papel, painel e cliente** (api-nodu). Atende: RN-001, RN-002, RN-003, RN-004, RN-005, RNF-001.
   - [ ] Matriz de painéis e níveis como política de domínio
   - [ ] Guard NestJS por painel e nível; guard de financeiro
   - [ ] Filtro de `clientes_liberados` aplicado em todo repositório ligado a cliente
   - [ ] Telas ocultas aplicadas também na API
   - [ ] Decidir com o dono a regra de financeiro por método (spec x código)
   - [ ] Testes por papel, permitido e negado

4. **Construir administração de usuários e acessos** (web-nodu + api-nodu). Atende: RF-008, RF-009, RF-010, RN-007, RN-011.
   - [ ] Tela `/config/usuarios` com papéis, ativo, telas, clientes
   - [ ] Cadastro por convite no IdP (ou pré-cadastro por e-mail)
   - [ ] Impedir o Admin de tirar o próprio admin ou se desativar
   - [ ] Auditar toda mudança de permissão
   - [ ] Política de MFA obrigatório para Admin

5. **Montar shell, início e menu** (web-nodu). Atende: RF-013, RF-014, RF-032, RF-004.
   - [ ] Layout com menu por painel e item ativo por prefixo
   - [ ] Página `/inicio` com cartões e atrasados por painel
   - [ ] Contador do Hoje na barra
   - [ ] Página Meu perfil (nome, papéis, link para segurança no IdP, tokens)

6. **Implementar configurações editáveis** (api-nodu + web-nodu). Atende: RF-015, RF-016, RF-017, RF-018, RF-019, RF-021, RN-012, RN-013, RN-014.
   - [ ] Módulo `Config` com chaves tipadas (validação por chave)
   - [ ] CRUD de produtos (preço, ativo), sem exclusão
   - [ ] Identidade da agência e endpoint público para o portal
   - [ ] Checklist com parser e regras de código
   - [ ] CRUD de feriados com semente 2026 a 2028
   - [ ] Exceção de escrita de `meta_semana` para Comercial
   - [ ] Histórico de versões das configurações (spec §21.11)

7. **Unificar regras de prazo e calendário útil** (api-nodu). Atende: RF-020, RF-038, RF-039, RN-015, RN-016, RN-017, RNF-012.
   - [ ] Biblioteca de dias e horas úteis com feriados, fuso Brasília
   - [ ] Expediente lido de configuração (padrão 8h às 18h)
   - [ ] Selo de prazo como serviço de domínio
   - [ ] Decidir fonte única de prazos (`regras_prazo` x `fluxos_etapas_modelo` x valores fixos)
   - [ ] Portar os testes de `dias-uteis.test.js` e `prazos.test.js`

8. **Implementar auditoria e registro de acessos** (api-nodu + web-nodu). Atende: RF-022, RF-023, RF-024, RF-025, RF-026, RN-034, RN-035, RN-036, RN-037.
   - [ ] Interceptor/extensão Prisma que grava antes e depois nas entidades auditadas
   - [ ] Incluir `cliente_links`, exames finais e permissões na lista
   - [ ] Tabela somente inserção (sem update/delete pelo app)
   - [ ] Registro de login (callback OIDC) e de abertura do portal, com IP truncado e deduplicação de 30 min
   - [ ] Tela de registro geral e por cliente com tradução em frases

9. **Garantir exclusão lógica e restauração** (api-nodu). Atende: RF-061, RN-038.
   - [ ] Convenção `arquivadoEm` em todos os agregados e filtro padrão
   - [ ] Proibir delete físico no repositório base
   - [ ] Endpoint de restauração para Admin, auditado

10. **Portar o motor de alertas** (api-nodu). Atende: RF-035, RN-022, RN-023, RN-024, RN-025, RN-026, RN-027, RN-028, RN-029, RN-030, RN-031, RN-057.
    - [ ] Extrair do banco de produção o texto atual de `gerar_alertas` (inclui blocos 0042 e 0050)
    - [ ] Reescrever cada regra como provedor de alertas com chave estável
    - [ ] Criar, reabrir adiados e resolver gerados de forma idempotente
    - [ ] Corrigir divergências de horas úteis (passagem 2 h úteis, campanha 1 h útil) após decisão
    - [ ] Testes por regra com datas fixas

11. **Construir painel Hoje e tarefas** (web-nodu + api-nodu). Atende: RF-027, RF-028, RF-029, RF-030, RF-031, RF-033, RN-018, RN-019, RN-020, RN-021.
    - [ ] Endpoints de listar, concluir, adiar, dispensar, reabrir
    - [ ] Criar tarefa avulsa e tarefa de cliente
    - [ ] Tela `/hoje` mobile primeiro com filtros
    - [ ] Quadro `/tarefas` com colunas e cartão rápido

12. **Agendar rotinas da plataforma** (api-nodu). Atende: RF-036, RF-037, RN-056, RNF-006, RNF-022.
    - [ ] Agendador (BullMQ ou `@nestjs/schedule`) para alertas diários e boletins
    - [ ] Execução horária no horário comercial (spec §16.2)
    - [ ] Endpoints protegidos por segredo com comparação em tempo constante, se ainda houver chamada externa
    - [ ] Limpeza de `integracao_uso` e retenção de `registro_acessos`

13. **Implementar agenda** (web-nodu + api-nodu). Atende: RF-034, RN-032, RN-033.
    - [ ] Intervalos semana e mês, agrupamento por dia em Brasília
    - [ ] Selos semanais de tráfego
    - [ ] Confirmar com o dono que rituais automáticos seguem desligados

14. **Integrar CRM Presencia via MCP** (api-nodu). Atende: RF-040, RF-041, RF-042, RF-043, RF-044, RF-045, RF-046, RF-047, RN-048, RN-049, RN-050, RN-051, RN-052, RNF-011, RNF-021.
    - [ ] Porta `CrmGateway` com adaptadores MCP e mock
    - [ ] Envio, vínculo e atualização de lead com chaves idempotentes
    - [ ] Relatório como tarefa concluída retomável
    - [ ] Fila com reenvio automático (RF-INT-05) e repetição só para erros transitórios
    - [ ] Parametrizar a cidade do lote (hoje "Toledo")
    - [ ] Decidir `consultarStatus` e webhook inverso

15. **Reimplementar a API externa v1** (api-nodu). Atende: RF-048, RF-049, RF-050, RF-051, RF-052, RF-053, RF-054, RF-055, RF-056, RF-057, RN-039, RN-040, RN-041, RN-042, RN-043, RN-044, RN-045, RN-046, RN-047, RNF-008.
    - [ ] Guard de token Bearer com hash SHA-256 compatível com os tokens existentes
    - [ ] Limite de 60 req/min por token (Redis ou tabela) com cabeçalhos
    - [ ] Escopos e checagem do dono ativo com papel admin ou comercial
    - [ ] Endpoints de cidades, nichos, leads, lote, PATCH, exame, prints com os mesmos códigos de erro
    - [ ] OpenAPI gerado pelo NestJS e mantido em `/api/v1/openapi.json`
    - [ ] Tela de tokens em Meu perfil
    - [ ] Paginação no banco (remover o teto de 2000)

16. **Portar a importação do artefato** (api-nodu + web-nodu). Atende: RF-058, RN-053, RN-054.
    - [ ] Serviço de conferência e importação idempotente por `origem_id`
    - [ ] Decidir prints para storage e CSV de novos leads (spec)
    - [ ] Portar testes de `artefato.test.js`

17. **Implementar busca de cidades** (api-nodu). Atende: RF-059, RN-055.
    - [ ] Endpoint autenticado com segunda etapa
    - [ ] Cache de 24 h e limite de taxa ao Nominatim
    - [ ] Portar `geo.test.js`

18. **Endurecer segurança da aplicação** (web-nodu + api-nodu). Atende: RNF-003, RNF-004, RNF-005, RNF-007, RNF-009.
    - [ ] Cabeçalhos de segurança e HSTS
    - [ ] CSP restritiva
    - [ ] Limite de tentativas no portal e na API
    - [ ] Filtro global de exceções sem detalhe interno
    - [ ] Limite de corpo de upload 25 MB

19. **Implementar rotinas LGPD** (api-nodu). Atende: RF-060, RN-058.
    - [ ] Exportar dados de um titular (lead ou cliente)
    - [ ] Anonimizar lead descartado após 12 meses (rotina agendada)
    - [ ] Exclusão definitiva só por rotina auditada
    - [ ] Documentar operadores e procedimento de incidente

20. **Preparar observabilidade e qualidade** (api-nodu + web-nodu). Atende: RF-062, RNF-010, RNF-013, RNF-014, RNF-015, RNF-016, RNF-017, RNF-018, RNF-019, RNF-020.
    - [ ] `/api/health` e métricas de falha de CRM e PDF
    - [ ] Índices nas FKs e colunas de filtro
    - [ ] Pipeline CI com lint, build, unidade, autorização, migração e E2E
    - [ ] Bancos de teste e produção separados; backup e restauração testados

## 6. Riscos para a migração e o cutover

### 6.1 Dados a migrar do Supabase
- `auth.users` → IdP OIDC: cada `profiles.id` é o `id` do Supabase e é referenciado por `created_by`, `por`, `user_id`, `responsavel_id`, `criado_por`, `uploaded_by` em dezenas de tabelas. Manter o UUID como chave interna e guardar `oidc_sub` em coluna nova; casar por e-mail na primeira entrada. Senhas e fatores TOTP do Supabase não migram: a equipe (Lucas, Natan, César e o colega do Comercial) precisa cadastrar MFA de novo no IdP.
- `profiles` (papéis, telas_ocultas, clientes_liberados), `config` (todas as chaves, inclusive as sem tela), `feriados`, `produtos`, `planos` (legado), `regras_prazo` (vazia), `fluxos_modelo` e `fluxos_etapas_modelo`.
- `audit_log` (bigint identity, crescer sem renumerar), `registro_acessos`, `alertas` (manter `chave` e `gerado` para o motor não recriar alertas já tratados; perder isso reabre alertas dispensados), `crm_sync_log`, `relatorios_crm` (sem `crm_task_id` o relatório seria duplicado no CRM), `integracao_tokens`, `integracao_uso` (pode ser descartado).
- Colunas `leads.origem_id`, `cidades.origem_id`, `nichos.origem_id`, `leads.crm_id`, `crm_estagio`, `crm_sync_em`, `revisao`, `google_place_id`, `extras jsonb`.
- Funções SQL com lógica de negócio que não estão inteiras no repositório: `gerar_alertas` foi alterada direto no banco (0042) e por substituição de texto (0050); `salvar_boletim` e `custo_por_batimento_cliente` também (0034). Extrair `pg_get_functiondef` de produção antes de portar.

### 6.2 Compatibilidade
- Tokens da API v1: são `pres_` + base64url com hash SHA-256 hex sem sal. Para os agentes externos continuarem funcionando, a nova API precisa aceitar o mesmo algoritmo e a mesma tabela (migrar `token_hash`, `prefixo`, `escopos`, `criado_por`, `revogado_em`). A validade depende do dono continuar ativo com papel admin ou comercial: se o perfil mudar de id na migração, todos os tokens viram 403.
- Contrato da API v1: manter caminhos, códigos de erro (`nao_autenticado`, `token_invalido`, `token_revogado`, `dono_sem_acesso`, `limite_excedido`, `sem_escopo`, `validacao`, `duplicado`, `exame_congelado`, `nao_encontrado`, `falha_ao_gravar`, `erro_interno`), cabeçalhos de limite e forma do JSON. Se o domínio mudar, publicar redirecionamento ou avisar o agente.
- Sessões: as sessões Supabase (cookies `sb-*`) não valem no BFF; no cutover todos fazem login de novo. Não afeta o portal do cliente (`/c/[token]`), que não usa Supabase Auth, mas o portal usa `portal_marca` e `registrarAcesso` que dependem desta área.
- Cron: hoje é Vercel Cron com `CRON_SECRET`; se a API sair da Vercel, o agendador precisa rodar no novo servidor e o cron antigo precisa ser desligado no mesmo momento para não gerar alertas em duplicidade (a chave única evita duplicar, mas dois motores com versões diferentes resolveriam alertas um do outro).
- Geolocalização do registro de acessos depende de cabeçalhos `x-vercel-ip-*`; fora da Vercel a cidade fica vazia.
- CRM: as `idempotencyKey` e `externalId` (`erp-lead-{id}`, `erp:lead:{id}`, `relatorio-{id}-{versao}`) precisam ser idênticas para o CRM não duplicar empresas, contatos, oportunidades e tarefas.

### 6.3 Pontos em aberto
1. Regra do financeiro por método: spec (PULSO Estratégia, PROVA Comercial) x código (Admin, Estratégia e Comercial em tudo).
2. Comercial no painel Operacional: spec dá "status"; código não dá acesso.
3. Fonte única de prazos: `regras_prazo` (vazia), `fluxos_etapas_modelo` ou valores fixos do motor.
4. Horas úteis x horas corridas nos alertas de passagem (2 h) e de campanha parada (1 h); interpretação de 24 h úteis = 1 dia útil.
5. MFA obrigatório para Admin e política de sessão (expiração, logout global) agora definidos no IdP.
6. Cadastro de usuário: convite pelo IdP ou pré-cadastro no ERP; quem é dono do ciclo de vida.
7. `clientes_liberados` hoje só filtra `clientes` e `trafego_clientes`; estender a todo dado de cliente pode esconder dados que pessoas restritas veem hoje.
8. Rotinas LGPD (exportação, anonimização em 12 meses) e retenção de `registro_acessos`, `audit_log` e `integracao_uso`.
9. Integração CRM: implementar `consultarStatus`, webhook inverso e fila de reenvio, ou registrar como fora do escopo.
10. Importação: prints para storage e CSV de leads (spec) ainda não existem; confirmar se o artefato ainda será importado.
11. Feriados a partir de 2028 e feriados municipais e estaduais (hoje só nacionais).
12. Testes de autorização das migrações 0028 a 0078 inexistentes: a matriz real precisa ser levantada do banco (`pg_policies`) antes de portar.

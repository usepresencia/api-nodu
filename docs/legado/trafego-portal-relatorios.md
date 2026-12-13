# Requisitos legados: Tráfego pago, Portal do cliente e Relatórios/PDFs/Boletins

Fonte: repositório `erp-presencia` (somente leitura). Verdade de produção: código em `app/`, `lib/`, `components/` e migrações `supabase/migrations/*.sql`. Intenção: `ESPECIFICACAO.md` §13, §14, §15, §24.6 e §24.13. Divergências entre os dois estão anotadas na coluna Observação e na seção 6.

Alvo da reescrita: `api-nodu` (NestJS + DDD + Prisma) e `web-nodu` (Next.js como BFF). Equipe entra pelo login central OIDC da Presencia; o cliente final continua entrando no portal por link secreto (com senha opcional), sem login central.

---

## 1. Contexto

1. O painel **Tráfego pago** (`/trafego`) é do papel Performance: recebe clientes PULSO ou PROVA encaminhados pela Estratégia, com um retrato (snapshot) do cliente sem valores, contrato ou comissão.
2. Cada cliente de tráfego tem ficha com abas: Dados, Estratégia (versionada e aprovável), Roteiros de anúncio, Acessos e pixel, Campanhas, Otimizações, Dados da semana, Relatório semanal, Leads, Planilha e link, Boletim, Anotações, Relatórios em PDF e, na PROVA, Teste de Aval.
3. Não há integração com Meta/Google: todos os números (verba, alcance, conversas, ROAS) são digitados pela equipe.
4. O **Portal do cliente** (`/c/[token]`) é acessado sem conta, por um código de 12 caracteres (`xxxx-xxxx-xxxx`), com validade, revogação e senha opcional (bcrypt, sessão de 30 dias, bloqueio de 15 min após 5 erros).
5. O navegador nunca fala com tabelas: o servidor Next chama, com a chave pública (anon), funções `portal_*` SECURITY DEFINER que conferem o link (e a sessão, se houver senha) antes de qualquer leitura ou escrita.
6. No portal o cliente preenche a planilha semanal de leads (PULSO) ou de vendas (PROVA), fecha a semana, aprova roteiros e materiais, grava vídeos, marca tarefas, conversa com a equipe com anexos, lê relatórios publicados, documentos, atas e o relatório semanal de tráfego.
7. A planilha fechada libera o **Boletim de Pulso** (batimentos, custo por batimento, 5 sinais vitais) ou o **Boletim de Prova** (5 linhas); sem planilha fechada o boletim nasce `bloqueado`, salvo exceção justificada.
8. Um cron (domingo 20h e segunda 8h, Brasília) gera rascunhos de boletim para todos os clientes de tráfego; o envio ao WhatsApp é manual (o sistema só registra `enviado`).
9. Saídas do boletim: texto para copiar, imagem PNG 1080×1350 (next/og) e PDF opcional para histórico.
10. **Relatórios PDF** padronizados (13 tipos) são gerados com `@react-pdf/renderer` (A4, fonte Outfit), versionados (v1, v2...) e guardados no bucket privado `relatorios`; nada é apagado.
11. Admin edita modelos (seções liga/desliga, abertura, fechamento); a equipe pode anexar uma nota por cliente e tipo.
12. Versões finais podem ser liberadas ao portal (cópia sanitizada do conteúdo em `relatorio_publicacoes`, com PDF por URL assinada de 180 dias) e enviadas ao CRM como tarefa concluída (desligado por variável).
13. Atas e relatório semanal de tráfego viram PDF na hora, sem armazenar.
14. Dívidas conhecidas: token do link guardado em texto puro (`cliente_links.token`), senha do portal legível (`portal_senhas.senha_visivel`, 0068), hash SHA-256 sem pepper, sem rate limit por IP.
15. Regra do dono: nenhum cliente pode perder acesso; "clientes entram com o mesmo link e a mesma senha" após qualquer migração (`docs/HISTORICO_E_DECISOES.md`, `HANDOFF.md`).

---

## 2. Modelo de dados

### 2.1 Tabelas

| Tabela | Colunas principais | Relações | Migrações |
|---|---|---|---|
| `trafego_clientes` | id, cliente_id (unique), jornada_id, metodo (`pulso`/`prova`), nome (cópia), dados jsonb (negocio, servicos, horarios, recepcao, objetivos, responsavel), resumo jsonb (PULSO: exame_numero, exame_status, camadas, total; PROVA: placar, portoes), status, encaminhado_por/em, performance_id, no_ar_em, portal_contatos bool (padrão false), arquivado_em | clientes, jornadas | 0023, 0039, 0059 |
| `estrategias_trafego` | id, cliente_id, versao, status (`rascunho`/`aprovada`), conteudo jsonb, aprovada_em/por, created_by; unique (cliente_id, versao) | clientes | 0023 |
| `roteiros` (anúncio) | id, cliente_id, titulo, formato, objetivo, gancho, corpo, cta, legenda, quinzena (dia 1 ou 16), estado, resultado, arquivado_em | clientes | 0023 |
| `campanhas` | id, cliente_id, nome, plataforma, tipo, objetivo, status, verba_diaria ≥ 0, inicio, link, observacoes, parada_em (gatilho), arquivado_em | clientes | 0023 |
| `otimizacoes` | id, cliente_id, data, resumo, decisoes, proximo_passo, por | clientes | 0023 |
| `dados_semana` | PK (cliente_id, semana segunda-feira), verba, alcance_raio, conversas, buscas_nome, visitas_perfil, cliques_perfil, avaliacoes_novas, retorno_pct (0 a 100), vendas_brutas, reembolsos, roas, vendas_liquidas, decisao, pedido_cliente, por | clientes | 0023 |
| `trafego_checks` | PK (cliente_id, item), feito_em, feito_por, nota | clientes | 0023 |
| `tarefas` | id, cliente_id, jornada_id, papel_responsavel, titulo, vence_em, status (`a_fazer`/`feito`), concluida_em/por, origem | clientes, jornadas | 0023 (estendida em outras áreas: 0049, 0050, 0065) |
| `relatorios_trafego` | PK (cliente_id, semana), plataforma (padrão `Meta Ads`), campanha, investimento, impressoes, cliques, cliques_link, conversas, dias_veiculados (0 a 7), obs_dias, resumo, funcionou, atencao, decisoes, metricas, liberado_em, por, arquivado_em | clientes | 0073 |
| `cliente_links` | id, cliente_id, token_hash (unique, SHA-256 hex), token (texto puro), expira_em, revogado_em, criado_por/em, ultimo_acesso_em | clientes | 0024 |
| `portal_senhas` | PK cliente_id, senha_hash (bcrypt pgcrypto), senha_visivel (texto puro), atualizada_em, tentativas, bloqueado_ate. Sem políticas RLS | clientes | 0060, 0068 |
| `portal_sessoes` | id, cliente_id, codigo_hash (SHA-256 hex, unique), criado_em, expira_em. Sem políticas RLS | clientes | 0060 |
| `cliente_leads` | id, cliente_id, contato_em, nome, telefone (só dígitos), origem, campanha, servico, novo_cliente, primeira_resposta_em (≥ contato_em), status, agendamento_em, compareceu (nulo = pendente), valor_fechado, motivo_perda, observacao (≤ 200), **semana** (gerada: segunda no fuso SP), **sla_min** (gerada), atualizado_por (`cliente`/`equipe`), atualizado_em, arquivado_em | clientes | 0024, 0048 |
| `semanas` | PK (cliente_id, semana), status (`aberta`/`fechada`), sem_leads, fechada_em, fechada_por (texto: `cliente` ou uuid), reaberta_motivo, reaberta_em | clientes | 0024 |
| `boletins` | id, cliente_id, semana, tipo (`pulso`/`prova`), status, metricas jsonb, texto, liberado_excecao_motivo, enviado_em/por; unique (cliente_id, semana) | clientes | 0024, 0034 |
| `vendas_cliente` | id, cliente_id, data_venda, produto, valor_bruto ≥ 0, origem, plataforma, situacao, reembolso_em, observacao, fechamento_id, arquivado_em; checks situação/reembolso | clientes, prova_fechamento_mes | 0021 (outra área), usada por 0024 e 0025 |
| `aprovacoes` | id, jornada_id, cliente_id, etapa_codigo (`aprovacao_prototipo`/`revisao_final`), versao, material_url, material_nota, status, origem (`manual`/`link`), comentario, evidencia, decidido_em, registrado_por, rodada_extra, ip_trunc | jornadas, clientes | 0022 (outra área), 0024 |
| `pedidos_cliente` | id, cliente_id, tipo, categoria, titulo (≥ 3), descricao, url, status, comentario, enviado_em, respondido_em, ip_trunc, detalhes jsonb (itens, andamento, roteiro), anexos jsonb [{url, titulo}], historico jsonb, equipe_resposta, equipe_visto_em, numero, tema, semana_gravacao, data_gravacao, data_publicacao, liberado_em, video_gravado_url, retorno_obs, retorno_em, versao, versoes jsonb, semana_plano, arquivado_em | clientes | 0052, 0055, 0057, 0061 |
| `pedido_mensagens` | id, cliente_id, pedido_id (opcional desde 0067), autor (`cliente`/`equipe`), autor_nome, texto (≤ 3000), anexos jsonb [{nome, path, tipo}], criado_em, lida_equipe_em, lida_cliente_em | clientes, pedidos_cliente | 0061, 0067 |
| `documentos_cliente` | id, cliente_id, titulo, descricao, pasta (padrão `Geral`), arquivo_path, arquivo_nome, mime, bytes, liberado_em, arquivado_em | clientes | 0066 |
| `relatorios` | id, cliente_id, tipo (13 valores), versao, origem_chave (padrão ''), titulo, arquivo_path, tamanho_bytes, status_conteudo (`rascunho`/`final`), config jsonb (origem, portal_doc), gerado_por/em; unique (cliente_id, tipo, origem_chave, versao) | clientes | 0027 |
| `relatorio_modelos` | PK tipo, secoes_desligadas text[], abertura, fechamento, updated_at/by | (tipo lógico) | 0027 |
| `relatorio_notas` | PK (cliente_id, tipo), texto, updated_by/at | clientes | 0053 |
| `relatorio_publicacoes` | id, cliente_id, relatorio_id (unique), tipo (13 valores desde 0063), versao, titulo, doc jsonb, pdf_url (URL assinada de 180 dias), publicado_em/por, despublicado_em, visto_em, visto_ultimo_em, visto_vezes | clientes, relatorios | 0058, 0063 |
| `relatorios_crm` | PK relatorio_id, crm_task_id, sync_status (`pending`/`created`/`synced`/`erro`), erro, atualizado_em | relatorios | 0035 |
| `registro_acessos` | id, quando, tipo (`portal`/`login`), cliente_id, quem (`cliente`/`equipe`), user_id, cidade, regiao, pais, aparelho, ip_trunc | clientes, auth.users | 0071 |
| `reunioes` (colunas usadas pelo portal) | ata_liberada_em, assinada_em, status, automatico, marcada_para, realizada_em | clientes | 0054, 0069, 0070, 0072 (tabela de outra área) |
| `config` chave `marca` | {agencia, contato} | | 0064 |

Todas as tabelas usam `on delete restrict` e "arquivar em vez de apagar". Gatilho `audit_trigger` em: trafego_clientes, estrategias_trafego, campanhas, otimizacoes, dados_semana, tarefas, cliente_links, cliente_leads, semanas, boletins, relatorios, relatorio_publicacoes, relatorios_trafego, pedidos_cliente. **Sem auditoria**: roteiros, trafego_checks, pedido_mensagens, documentos_cliente.

### 2.2 Enums e estados

| Domínio | Valores |
|---|---|
| `trafego_clientes.status` | `novo` → `conferindo_acessos` → `estrategia` → `no_ar` ↔ `pausado` (transição livre pela tela, exceto `novo`) |
| `estrategias_trafego.status` | `rascunho` → `aprovada` (imutável depois) |
| `roteiros.formato` / `objetivo` / `estado` | `reels, story, estatico, carrossel` / `atencao, prova, pedido` / `ideia, roteirizado, gravado, aprovado, no_ar, pausado` |
| `campanhas.plataforma` / `tipo` / `status` | `meta, google, outra` / `raio_local, pedido, prova, presenca, descoberta, tracao, retorno` / `planejada, ativa, pausada, encerrada` |
| Itens de `trafego_checks` | `pixel, api_conversoes, utm, evento_teste, conversas_rastreadas` (lista no código) |
| `cliente_leads.origem` | `anuncio, instagram, google, indicacao, site, ja_era_cliente, outro` |
| `cliente_leads.status` | `novo, em_conversa, agendou, compareceu, faltou, fechou, perdeu` |
| `cliente_leads.motivo_perda` | `preco, familia, vou_pensar, convenio, sem_retorno, outro` |
| `semanas.status` | `aberta` ↔ `fechada` |
| `boletins.status` | `bloqueado` → `rascunho` → `revisado` → `enviado` |
| `vendas_cliente.origem` / `situacao` | `pago, organico, lista, indicacao` / `paga, reembolsada, chargeback` |
| `aprovacoes.status` | `aguardando, aprovado, ajuste_pedido` |
| `pedidos_cliente.tipo` | `aprovar, fazer, ver, gravar, checklist` |
| `pedidos_cliente.categoria` | `roteiro, video, imagem, documento, plano_acao, solicitacao, outro` |
| `pedidos_cliente.status` | `aguardando, aprovado, ajuste_pedido, feito, ajuda, visto, gravado, nao_entendi, publicado` (+ marca `detalhes.andamento`) |
| `relatorios.tipo` | `exame, plano, checkup, auditoria, trafego, boletim, diagnostico_prova, placar_prova, ficha_mapa, demonstrativo, briefing_avulso, entrega_avulso, proposta_b` |
| `relatorios.status_conteudo` | `rascunho, final` |

### 2.3 Funções SQL do portal (`portal_*`) e auxiliares do link

Todas são SECURITY DEFINER, `search_path` fixo, executáveis por `anon` e `authenticated`. O parâmetro `p_token` aceita `codigo` ou `codigo~sessao`. "Confere o link" = `cliente_do_link(p_token)`.

| Função | Recebe | Confere | Devolve / efeito |
|---|---|---|---|
| `hash_do_link(p)` (auxiliar) | texto | | `sha256(lower(replace(trim(split_part(p,'~',1)),'-','')))` em hex |
| `novo_codigo_de_link()` (auxiliar, sem anon) | | | 12 caracteres do alfabeto `abcdefghjkmnpqrstuvwxyz23456789` (`gen_random_bytes(12)`, byte % 31), com hífen após o 4º e o 8º |
| `cliente_do_link(p_token)` (auxiliar, sem anon) | código[~sessão] | parte 1 com ≥ 8 caracteres; hash existe, `revogado_em` nulo, `expira_em > now()`; se o cliente tem senha, exige sessão cujo SHA-256 exista em `portal_sessoes` não expirada | `cliente_id` ou nulo (mesma resposta para inexistente, vencido, revogado ou sem sessão); atualiza `ultimo_acesso_em` |
| `portal_precisa_senha(p_token)` | código | link válido (sem olhar sessão) | true se o cliente tem registro em `portal_senhas` |
| `portal_entrar(p_token, p_senha)` | código, senha | link válido; bloqueio vigente; `crypt(senha, hash)` | `{ok:false}`; `{ok:true, sem_senha:true}`; `{ok:false, bloqueado:true}`; `{ok:true, codigo}` (24 bytes hex, sessão de 30 dias, limpa sessões vencidas do cliente). Erro incrementa `tentativas`; ao chegar a 5 grava `bloqueado_ate = now()+15 min` |
| `portal_contexto(p_token)` | código | link | `{cliente, cliente_id, metodo (do tráfego ativo ou 'pulso'), trafego bool, contatos bool, expira_em, semana (segunda de hoje SP), semana_status, aprovacoes_pendentes, videos_pendentes}` (versão final 0071) |
| `portal_marca()` | nada | nenhum | `{agencia, contato}` de `config.marca` ou padrão Presencia/Lucas |
| `portal_leads(p_token, p_semana)` | código, segunda | link | array das linhas não arquivadas da semana, sem `cliente_id` e `atualizado_por`, por contato desc |
| `portal_semana(p_token, p_semana)` | código, segunda | link | `{status, sem_leads, leads, agendaram, compareceram, batimentos, sla_medio}` |
| `portal_salvar_lead(p_token, p_lead jsonb)` | código, linha (id opcional) | link; obrigatórios; agendamento se status ∈ {agendou, compareceu, faltou, fechou}; semana fechada (linha existente: erro; linha nova: em produção vai para a próxima semana aberta, 0037); linha pertence ao cliente | `{lead, duplicado}`; grava `atualizado_por='cliente'` |
| `portal_arquivar_lead(p_token, p_id)` | código, id | link; linha do cliente; semana não fechada | void; `arquivado_em = now()` |
| `portal_fechar_semana(p_token, p_semana, p_sem_leads)` | código, segunda, flag | link; segunda-feira; ≥ 1 linha ou flag | void; upsert `semanas` fechada, `fechada_por='cliente'`, `sem_leads = (n = 0)` |
| `portal_vendas(p_token)` | código | link | array de vendas não arquivadas com flag `fechada` (tem `fechamento_id`) |
| `portal_salvar_venda(p_token, p_venda)` | código, venda (id opcional) | link; data, valor ≥ 0, situação válida, reembolso obrigatório se não paga; venda do cliente; gatilho `bloquear_venda_fechada` | `{id}`; zera `reembolso_em` se paga; observação ≤ 200 |
| `portal_aprovacoes(p_token)` | código | link | aprovações do projeto avulso (etapa, versão, material, nota, status, comentário, produto) |
| `portal_decidir_aprovacao(p_token, p_id, p_decisao, p_comentario, p_ip)` | código, id, `aprovado`/`ajuste_pedido`, texto, IP | link; aprovação do cliente e `aguardando`; ajuste exige comentário ≥ 3 | status; aprovado conclui a etapa; ajuste volta etapa para `a_fazer` e reabre `prototipo` ou `desenvolvimento` em andamento; grava `origem='link'`, `ip_trunc` (≤ 40) |
| `portal_pedidos(p_token)` | código | link | pedidos liberados e não arquivados com todos os campos de vídeo, histórico, `msgs_total`, `msgs_novas`; ordem: esperando o cliente, número, envio desc |
| `portal_responder_pedido(p_token, p_id, p_resposta, p_comentario, p_ip)` | código, id, resposta, texto, IP | link; pedido do cliente não arquivado; transição permitida por tipo/status (RN RN-252); texto ≥ 3 para `ajuste_pedido`, `ajuda`, `nao_entendi` | resposta; grava `respondido_em`, `ip_trunc`, histórico. Obs.: a versão 0055 não filtra `liberado_em` |
| `portal_marcar_item(p_token, p_id, p_item, p_feito)` | código, id, índice, bool | link; pedido `checklist` do cliente; índice válido | `{itens, status}`; todos feitos → `feito` + histórico; marca `detalhes.andamento` (0065) |
| `portal_mover_tarefa(p_token, p_id, p_destino)` | código, id, `fazer`/`andamento`/`feito` | link; categoria `plano_acao` ou `solicitacao` | `{status, andamento, itens}`; `feito` marca todos os itens |
| `portal_enviar_gravacao(p_token, p_id, p_url, p_obs, p_ip)` | código, id, link opcional, obs | link; pedido liberado tipo `gravar` em `aprovado` ou `gravado`; URL `^https?://` | `gravado`; guarda URL, obs, `retorno_em` (só na primeira vez), histórico |
| `portal_desfazer_video(p_token, p_id)` | código, id | link; tipo `gravar` ou `aprovar` liberado | novo status (gravado → aprovado; aprovado/ajuste/nao_entendi/ajuda → aguardando); publicado não volta |
| `portal_mensagens(p_token, p_pedido)` | código, pedido | link; pedido liberado do cliente | mensagens do pedido; marca as da equipe como lidas |
| `portal_conversa(p_token)` | código | link | últimas 300 mensagens do cliente com `sobre` (pedido); marca lidas |
| `portal_conversa_novas(p_token)` | código | link | inteiro (0 se link inválido) |
| `portal_enviar_mensagem(p_token, p_pedido, p_texto, p_anexos)` | código, pedido opcional, texto, anexos | link; texto ou anexo; texto ≤ 3000; ≤ 4 anexos; `path` casa `^portal/[0-9a-zA-Z_./-]+$` sem `..` (0074); pedido liberado; ≤ 30 mensagens do cliente na última hora | `{ok}`; atualiza `respondido_em` do pedido |
| `portal_relatorios(p_token)` | código | link | publicações ativas (sem `doc`), com `resumo`, `kpis`, `visto` |
| `portal_relatorio(p_token, p_id)` | código, id | link; publicação do cliente ativa | `{id, tipo, titulo, versao, publicado_em, doc, pdf_url}`; incrementa visualização |
| `portal_documentos(p_token)` | código | link | documentos liberados e não arquivados com `path` (o servidor assina 2 h) |
| `portal_atas(p_token)` | código | link | reuniões `realizada`, liberadas, assinadas, não arquivadas |
| `portal_ata_liberada(p_token, p_id)` | código, id | link e mesmas condições | boolean (a rota gera o PDF com chave de serviço) |
| `portal_reunioes(p_token)` | código | link | reuniões `marcada`, `automatico = false`, não arquivadas, `marcada_para ≥ now() − 3 h` |
| `portal_trafego(p_token)` | código | link | semanas de `relatorios_trafego` liberadas e não arquivadas, cada uma com `anterior` (semana − 7) |

Funções da equipe ligadas ao portal (authenticated, conferem papel): `gerar_link_cliente(cliente, dias=180)`, `renovar_link_cliente(cliente, dias=180)`, `revogar_link_cliente(cliente)`, `definir_senha_portal(cliente, senha)`, `portal_tem_senha(cliente)`, `portal_ver_senha(cliente)`, `fechar_semana_equipe`, `reabrir_semana`, `salvar_boletim`, `avancar_boletim`, `custo_por_batimento_cliente`, `vendas_para_boletim`, `encaminhar_ao_trafego`, `aprovar_estrategia_trafego`, `cliente_no_trafego`, `pode_relatorio`, `pode_gerar_relatorio`, `proxima_versao_relatorio`.

### 2.4 Buckets de Storage (Supabase)

| Bucket | Público | Limite e tipos | Caminho | Quem grava | Referências no banco |
|---|---|---|---|---|---|
| `relatorios` | não | 20 MB, só `application/pdf` | `<cliente_id>/<tipo>/<tipo>-<origem8>-v<n>[-<timestamp>].pdf` | equipe autenticada (política por tipo via `storage.foldername`) | `relatorios.arquivo_path`; URLs assinadas de 180 dias em `relatorio_publicacoes.pdf_url` |
| `portal-anexos` | não | sem limite no bucket; app limita 8 MB, ≤ 3 arquivos, MIME de imagem, PDF, Office, txt, csv, zip | `portal/<pedido_id ou 'geral'>/<uuid>.<ext>` (não separa por cliente) | servidor com chave de serviço | `pedido_mensagens.anexos[].path`; URLs assinadas de 180 dias gravadas em `pedidos_cliente.anexos[].url` (`assinarLongo`) |
| `documentos-portal` | não | 50 MB, PDF, Office, CSV, imagens, txt, zip | definido pelo upload assinado da equipe | navegador via link de envio assinado | `documentos_cliente.arquivo_path` |

---

## 3. Requisitos

Legenda de Tipo: **RF** funcional, **RN** regra de negócio, **RNF** não funcional.

### 3.1 Tráfego pago

| ID | Tipo | Descrição | Origem | Observação |
|---|---|---|---|---|
| RF-196 | RF | Encaminhar ao Tráfego uma jornada PULSO ou PROVA, criando o snapshot do cliente (nome, dados do formulário de onboarding, resumo do Exame ou do Placar) e a tarefa "Conferir acessos e pixel". | §13.3 RF-TRA-01; 0023 `encaminhar_ao_trafego` | O botão fica no Operacional (outra área); o caso de uso pertence ao Tráfego. |
| RF-197 | RF | Painel `/trafego` com: lista de clientes não arquivados, filtro por método (Tudo, PULSO, PROVA), contagem de boletins da semana por estado, clientes por situação, bloco "O que pede atenção" (campanha parada, otimização atrasada, criativos em falta), novos clientes com selo de prazo e tarefas da Performance. | §13.1, §13.5; `app/(app)/trafego/page.js` | Spec pede também "acessos pendentes" no painel; está só na tela `/trafego/acessos`. |
| RF-198 | RF | Telas transversais: `/trafego/clientes` (cartões), `/trafego/campanhas` (por situação), `/trafego/criativos` (colunas por estado), `/trafego/otimizacoes` (em dia e atrasados), `/trafego/acessos` (pendentes primeiro), `/trafego/boletins` (semana navegável). | `app/(app)/trafego/*/page.js` | Não previstas na spec; existem em produção. |
| RF-199 | RF | Ficha do cliente com abas: dados, estratégia, roteiros, acessos, campanhas, otimizações, relatório semanal, leads, dados da semana, planilha e link, boletim, anotações, relatórios em PDF e, só PROVA, Teste de Aval; 5 abas principais e o resto em "Mais". | §13.2; `trafego/clientes/[id]/page.js` | Spec lista 8 abas; código tem 14. |
| RF-200 | RF | Aba Dados: mostra o snapshot só leitura, dados comerciais via `dados_comerciais_do_cliente`, ordem do balde com semáforo (PULSO) e tarefas da Performance a fazer, com botão concluir. | §13.2; page.js `Dados` | |
| RF-201 | RF | Mudar a situação do cliente para `conferindo_acessos`, `estrategia`, `no_ar` (grava `no_ar_em` = hoje SP) ou `pausado`. | `actions.js mudarStatusTrafego` | Sem máquina de estados: qualquer transição é aceita. |
| RF-202 | RF | Estratégia do tráfego em versões: formulário por método (PULSO: objetivo, raio km, cidades, público, oferta de pedido, oferta de prova, tipos de campanha, verba mensal, meta de custo por conversa, calendário de testes; PROVA: objetivo venda, público, oferta/página/checkout, verba do Aval, dias do Aval, meta de custo por sim, trilho 3 faixas, calendário), salvar e abrir nova versão copiando a anterior. | §13.3 RF-TRA-02, §13.5; `painel.js camposDaEstrategia` | Spec cita "regras de escala" e "metas" como campos; o código exibe a regra fixa `REGRA_ESCALA`. |
| RF-203 | RF | Aprovar uma versão da estratégia. | §13.4 RN-TRA-3; 0023 `aprovar_estrategia_trafego` | |
| RF-204 | RF | Roteiros de anúncio: criar (título ≥ 3, formato, objetivo, gancho, corpo, CTA, legenda, quinzena), atualizar estado e resultado, arquivar. | §13.3 RF-TRA-03; tabela `roteiros` | Faltam do spec: responsável, campanha vinculada, arquivos. Coexiste com "roteiros de vídeo" do portal (`pedidos_cliente` categoria `roteiro`): unificar na reescrita é decisão pendente. |
| RF-205 | RF | Preencher roteiro a partir de modelo por objetivo (atenção, prova, pedido) com gancho, corpo e CTA de exemplo, sem IA. | RF-TRA-03; `modeloDeRoteiro` | |
| RF-206 | RF | Acessos e pixel: marcar acesso como conferido (data e quem) ou com problema (nota obrigatória); checklist de rastreamento de 5 itens alternável (data e quem). | RF-TRA-05; `conferirAcesso`, `problemaNoAcesso`, `alternarRastreamento` | Tabela `acessos` é de outra área (0015). |
| RF-207 | RF | Campanhas: criar (nome ≥ 2, plataforma, tipo, objetivo, status inicial, verba diária, início, link, observações) e mudar status. | RF-TRA-06 | |
| RF-208 | RF | Registrar otimização (data, resumo ≥ 3, decisões, próximo passo). | RF-TRA-07 | Sem edição nem exclusão. |
| RF-209 | RF | Dados da semana: formulário por método (PULSO: verba, alcance no raio, conversas, buscas pelo nome, visitas ao perfil, cliques, avaliações novas, retorno %; PROVA: verba, vendas brutas, reembolsos, ROAS, vendas líquidas) com decisão da semana e pedido ao cliente; upsert por semana. | RF-TRA-08, §13.5 | Na PROVA, vendas_brutas/reembolsos/roas/vendas_liquidas digitados **não** alimentam o boletim (calculado das vendas); só `verba` e `decisao` são usados. |
| RF-210 | RF | Teste de Aval (PROVA): Performance lança números diários (verba, cliques, checkouts, vendas, reembolsos) por rodada. | §13.5; `lancarNumerosAval`; RLS 0023 | Tabelas `aval_rodadas`/`aval_dias` são da área PROVA. |
| RF-211 | RF | Relatório semanal de tráfego: lançar números e textos (resumo, o que funcionou, atenção, decisões, métricas não atingidas), liberar ou esconder no portal, arquivar e baixar PDF. | 0073; `relatorio-actions.js`; `/api/trafego/relatorio/[cliente]/[semana]` | Não existe na spec; criado em dezembro/2026. |
| RF-212 | RF | "Atualização a qualquer momento": texto parcial do boletim da semana corrente, sem salvar nem travar. | `atualizacaoRapida` | |
| RF-213 | RF | Excluir do Tráfego (arquivar), só nível de acesso completo, com confirmação. | 0039; `arquivarNoTrafego` | |
| RF-214 | RF | Performance vê e atualiza (situação, evidência, bloqueio) as ações do Plano de camadas L e S dos clientes encaminhados. | 0023 RLS `acoes_performance_*` | |
| RF-215 | RF | Performance lê portões e rodadas do Aval dos clientes PROVA encaminhados. | 0023 RLS | |
| RF-216 | RF | Exibir alerta de segurança da verba (PROVA) na aba Dados da semana. | §13.5; `alertaDeVerba` | Ver RN-224. |
| RF-217 | RF | Sessão de gravação e entrega de criativos a cada 15 dias aparecem como rituais da agenda (`gravacao`, `criativos`). | RF-TRA-04; 0028/0029 `agendar_rituais` | Spec pede checklist de gravação e lista de roteiros do dia: não implementado. Agenda é de outra área. |
| RN-214 | RN | Encaminhar exige papel Admin ou Estratégia, jornada não arquivada de método `pulso` ou `prova`, produto com `config.inclui_trafego = true` (semente: `tracao`, `escala`, `prova_sprint`, `prova_gestao`) e cliente ainda não encaminhado (unique por cliente). | 0023 | Reencaminhar um cliente arquivado no Tráfego é impossível (unique continua). |
| RN-215 | RN | Na PROVA o encaminhamento exige portão V `aprovado`. | §13.5; 0023 | Spec exige também "Teste de Aval liberado": não conferido. |
| RN-216 | RN | Prazo de conferência de acessos e pixel = próximo dia útil após o encaminhamento (pula sábado, domingo e feriados). | RF-TRA-01; `prazoConferencia`; `somar_dias_uteis` | |
| RN-217 | RN | Snapshot imutável para a Performance: gatilho recusa mudança de `cliente_id`, `nome`, `dados`, `resumo`, `metodo`, `jornada_id` por quem não é Admin nem Estratégia. Snapshot não é atualizado depois do encaminhamento. | 0023 `proteger_snapshot_trafego` | Dados podem ficar desatualizados (Exame final posterior não atualiza `resumo`). |
| RN-218 | RN | Performance nunca vê contrato, mensalidade, vencimento, comissão nem valores da PROVA: custo por batimento vem pronto de `custo_por_batimento_cliente`; vendas vêm de `vendas_para_boletim` com só data, valor, origem, situação e reembolso. | RN-TRA-1, RN-TRA-5; 0024, 0025 | |
| RN-219 | RN | Aprovar estratégia: Admin ou Performance; PULSO exige Exame não comercial `final` e não arquivado; PROVA exige portão V aprovado; versão já aprovada não aprova de novo; ao aprovar, cliente em `novo` ou `conferindo_acessos` passa a `estrategia`. | RN-TRA-3; 0023 | |
| RN-220 | RN | Versão aprovada não pode ser editada (checagem só na ação do servidor); nova versão = maior versão + 1 copiando o conteúdo. | `salvarEstrategia`, `novaVersaoEstrategia` | No banco a RLS permite UPDATE de versão aprovada: levar a trava para o domínio. |
| RN-221 | RN | Campanha: ao entrar em `pausada` grava `parada_em = now()`; ao sair, limpa. Prazo de resposta = 1 hora útil a partir de `parada_em` (horário de atendimento, feriados). | RN-TRA-2; 0023 gatilho; `campanhaParadaAtrasada` | Divergência: o alerta SQL (0028) usa `parada_em + 1 hora` corrida; a tela usa hora útil. |
| RN-222 | RN | Otimização de segunda e quinta: pendente se não há registro com data ≥ último dia de otimização já passado. Alerta: dia devido = quinta se hoje é quinta ou depois, senão segunda; só clientes `no_ar` com `no_ar_em ≤` dia devido e hoje > dia devido. | RF-TRA-07; `otimizacaoPendente`; 0028 item 6 | Tela e alerta calculam de jeitos diferentes. |
| RN-223 | RN | Meta de criativos: 3 por quinzena (quinzenas começam nos dias 1 e 16); contam roteiros não arquivados com `quinzena` igual à atual e estado `aprovado` ou `no_ar`. | RF-TRA-03; `criativosDaQuinzena` | |
| RN-224 | RN | Segurança da verba PROVA: alerta se ROAS < 1,5 ou se a verba subiria mais de 20% em 3 dias; limites padrão `roasMin 1,5`, `subidaMax 0,2`. | §13.5; `alertaDeVerba` | Divergência: a tela só passa o ROAS da última semana digitada; "7 dias seguidos" e "20% em 3 dias" não são avaliados; limites não são configuráveis. |
| RN-225 | RN | Regra do balde: L só escala com S e U no verde (camada ≥ 14 de 20, `config.limiar_balde`). Informativa, não bloqueia. | §13.2; `escalaLiberadaNoResumo` | |
| RN-226 | RN | Permissões: leitura de todas as tabelas do painel por Admin, Performance e Estratégia; inserção e atualização por Admin e Performance; Comercial sem acesso; `trafego_clientes` só nasce pela função de encaminhamento; `relatorios_trafego` também gravável pela Estratégia. | 0023, 0073 | Estratégia vê o painel em modo leitura (`nivel` ≠ `completo`). |
| RN-227 | RN | Dados da semana: `semana` deve ser segunda-feira (ISO dow 1); números ≥ 0; `retorno_pct` entre 0 e 100; uma linha por cliente e semana. | 0023 checks | |
| RN-228 | RN | Relatório semanal: semana segunda-feira, `dias_veiculados` 0 a 7, plataforma padrão `Meta Ads`; o portal vê só semanas com `liberado_em` e não arquivadas; arquivar também tira a liberação; comparação com a semana − 7. | 0073; `relatorio-actions.js` | |
| RN-229 | RN | Relatório semanal: custo por conversa = investimento ÷ conversas (sem conversa, não calcula); variação = (atual − anterior) ÷ anterior × 100, "igual ao período anterior" se \|p\| < 0,05%; não compara se anterior é 0 ou nulo. | `lib/trafego/relatorio-semanal.js` | |
| RN-230 | RN | Teste de Aval: Performance só insere/atualiza dias de rodada `em_andamento` de cliente encaminhado; a leitura do Aval (D7/D8) é da Estratégia. | §13.5; 0023 | |
| RN-231 | RN | Performance, nas ações do Plano, só muda situação, evidência e bloqueio (gatilho recusa título, descrição, camada, mês, tipo, responsável, prazo, plano, justificativa, arquivamento). | 0023 `restringir_acao_performance` | |
| RN-232 | RN | Arquivar no Tráfego grava `arquivado_em` e `status = 'pausado'`; cliente arquivado no Operacional também sai do Tráfego. Arquivados somem de painel, listas e portal (`portal_contexto` filtra `arquivado_em`). | 0039; CHANGELOG | O cron de boletins filtra só `status <> 'pausado'`, não `arquivado_em`. |
| RN-233 | RN | PROVA: a conta de anúncios é do cliente; o sistema nunca guarda senha de plataforma, só o registro do acesso. | RN-TRA-4 | |
| RNF-055 | RNF | Sem integração automática com Meta, Google ou outras plataformas na v1: números digitados. | RF-TRA-06 | Candidato a evolução. |
| RNF-056 | RNF | Todas as datas de referência ("hoje", segunda da semana, quinzena) calculadas no fuso `America/Sao_Paulo`. | `hojeSP`, `segundaDaSemana` | `segundaDaSemana` usa `Date` local do servidor (Vercel gru1): validar fuso no novo stack. |
| RNF-057 | RNF | Auditoria de inserções e atualizações nas tabelas do painel. | 0023 | `roteiros` e `trafego_checks` não são auditados. |

### 3.2 Portal do cliente

| ID | Tipo | Descrição | Origem | Observação |
|---|---|---|---|---|
| RF-218 | RF | Equipe gera o link do cliente (código `xxxx-xxxx-xxxx`), com validade padrão de 180 dias; gerar um novo invalida o anterior. | §14.5; 0024 `gerar_link_cliente`; `link-actions.js` | Spec: 32 bytes base64url, 90 dias. |
| RF-219 | RF | Equipe estende a validade (+180 dias a partir de agora) sem trocar o endereço. | 0024 `renovar_link_cliente` | |
| RF-220 | RF | Equipe revoga o link na hora ("Cancelar o acesso do cliente"). | §14.5; `revogar_link_cliente` | |
| RF-221 | RF | Cartão "Link do cliente" na ficha: URL completa (`APP_URL/c/<token>`), dias restantes, selo vencido/≤ 15 dias, último acesso e botão "Copiar mensagem para o grupo" com texto pronto. | `components/LinkDoCliente.js` | Depende do token em texto puro. |
| RF-222 | RF | Equipe define, troca ou remove a senha do portal e consegue ver a senha atual para reenviar. | 0060, 0068; `portal-actions.js`; `SenhaDoPortalForm.js` | Spec §14.5 previa só PIN opcional na fase 2. |
| RF-223 | RF | Portal mostra tela de senha quando o link é válido e o cliente tem senha; senha certa cria sessão e redireciona para `/c/<token>`. | 0060; `entrarNoPortal`; `SenhaDoPortal.js` | |
| RF-224 | RF | Tela de link inválido única ("Este link não está abrindo") para inexistente, vencido ou revogado. | §14.5; `page.js LinkInvalido` | |
| RF-225 | RF | Início do portal: contadores ("para fazer agora", conteúdos gravados, tarefas feitas, mensagens novas), lista "Para fazer agora" (até 5), gráficos de conteúdos e tarefas, próximas reuniões (até 4), tira da semana com gravar/publicar por dia, próximas tarefas (3), relatórios (3) e documentos (3). | `app/c/[token]/page.js` | Não previsto na spec (spec: só planilha). |
| RF-226 | RF | Abas dinâmicas: Início; Contatos (PULSO) ou Vendas (PROVA) se o cliente está ativo no Tráfego e a equipe liberou; Relatórios, Tráfego, Conteúdos, Atividades, Documentos e Aprovações quando houver itens; Conversa sempre. Bolinhas de pendência por aba; "Mais" quando há mais de 5 abas. | `page.js`; 0059 | |
| RF-227 | RF | Planilha de leads editável na linha com salvamento automático (1,1 s após parar de digitar), nova linha, colar várias linhas do Excel/Sheets, aviso de duplicado, resumo da semana, navegação entre semanas e seletor de semana. | §14.3; `components/portal/Planilha.js`; `lerLinhasColadas` | Colar aceita ordem fixa de 9 colunas (data, nome, telefone, origem, novo, status, 1ª resposta, agendamento, compareceu). |
| RF-228 | RF | Guardar no aparelho (localStorage) as linhas que não foram salvas por falha de rede e reenviar depois. | `Planilha.js`; `mensagemParaOCliente` | |
| RF-229 | RF | Cliente arquiva uma linha da planilha. | `portal_arquivar_lead` | |
| RF-230 | RF | Cliente fecha a semana, com opção "Sem leads nesta semana". | §14.3 item 4; `portal_fechar_semana` | |
| RF-231 | RF | Planilha de vendas PROVA: listar, criar e editar vendas (data, produto, valor, origem, plataforma, situação, data do reembolso, observação). | §14.6; `portal_vendas`, `portal_salvar_venda`; `VendasEAprovacoes.js` | Spec cita importação CSV de Hotmart/Kiwify/Eduzz: não implementado no portal. |
| RF-232 | RF | Aprovações do projeto avulso pelo link: ver material (URL e nota) e decidir Aprovar ou Pedir ajuste com texto. | §14.7; `portal_aprovacoes`, `portal_decidir_aprovacao` | Spec previa rota `/c/[token]/aprovar/[id]`; código usa a aba Aprovações. |
| RF-233 | RF | Pedidos ao cliente (aprovar, fazer, ver): listar os liberados e responder com os botões do tipo (Aprovar, Pedir ajuste, Não entendi, Já fiz, Preciso de ajuda, Vi). | 0052, 0055; `Pedidos.js` | |
| RF-234 | RF | Conteúdos (roteiros de vídeo): ver roteiro em blocos, aprovar/pedir ajuste/não entendi, avisar que gravou (link opcional e observação), desfazer um passo, ver versões anteriores e histórico, filtros por contadores e por semana de gravação. | 0057, 0067; `Videos.js` | |
| RF-235 | RF | Atividades (plano de ação e solicitações) agrupadas por semana: marcar subtarefas e mover a tarefa entre A fazer, Em andamento e Feito. | 0055, 0061, 0065 | |
| RF-236 | RF | Conversa geral e por item: ler, escrever texto, anexar até 3 arquivos e ligar a mensagem a um vídeo, tarefa ou aprovação; abrir marca como lidas as mensagens da equipe. | 0061, 0067, 0074; `actions.js`; `ConversaLados.js` | |
| RF-237 | RF | Relatórios publicados: lista com selo "novo" e página do relatório renderizada em HTML (`DocumentoWeb`) com botão "Baixar em PDF (opcional)". | 0058; `app/c/[token]/relatorio/[id]/page.js` | |
| RF-238 | RF | Aba Tráfego: semanas liberadas do relatório semanal, com comparação com a semana anterior e PDF gerado na hora (`/c/[token]/trafego/[semana]`). | 0073; `RelatorioTrafego.js` | |
| RF-239 | RF | Documentos: biblioteca por pasta com download por link assinado de 2 h; atas liberadas e assinadas aparecem na pasta "Atas de reunião" com PDF gerado na hora (`/c/[token]/ata/[id]`). | 0066, 0069, 0070 | |
| RF-240 | RF | Próximas reuniões marcadas pela equipe (título e data/hora em pt-BR). | 0072 | |
| RF-241 | RF | Nome e contato da agência configuráveis exibidos no portal. | 0064 `portal_marca` | Para revenda (multiagência futura). |
| RF-242 | RF | Registrar cada abertura do portal: cliente ou equipe logada, quando, cidade/região/país aproximados, aparelho, IP truncado. | 0071; `lib/registro/acesso.js` | Leitura só Admin e Estratégia. |
| RF-243 | RF | Equipe libera ou esconde "Meus contatos/Minhas vendas" do portal (padrão escondido). | 0059; `liberarContatosNoPortal` | |
| RF-244 | RF | Equipe vê a planilha do cliente (cartões), ajusta linhas, fecha a semana pelo cliente, reabre com motivo e exporta CSV (`;`, BOM UTF-8, por semana ou tudo). | §14.4 RN-PLA-5; 0048; `TrafegoPlanilhaBoletim.js`; `/api/export/leads/[cliente]` | |
| RF-245 | RF | Alerta de respostas do cliente para a equipe: contador de pedidos respondidos e não vistos, urgentes (ajuste, ajuda, não entendi), último item; tela `/respostas`; marcar vista uma ou todas. | `app/api/respostas/contagem`; `app/(app)/respostas/page.js`; `pedido-actions.js` | |
| RF-246 | RF | Aviso fixo de privacidade nas abas Contatos e Vendas ("Não escreva dados de saúde..."). | §14.3 item 5 | |
| RN-234 | RN | Conferência do link: normaliza o código (trim, minúsculas, sem hífens, parte antes de `~`), exige ≥ 8 caracteres, compara SHA-256 hex com `token_hash`, exige `revogado_em` nulo e `expira_em > now()`; atualiza `ultimo_acesso_em`. | 0024, 0060 `cliente_do_link` | Spec: HMAC-SHA256 com `CLIENT_LINK_PEPPER`. Código: SHA-256 puro. |
| RN-235 | RN | Só um link ativo por cliente: gerar revoga todos os ativos anteriores. | 0024 | |
| RN-236 | RN | Validade do link entre 1 e 730 dias; padrão 180 na geração e na renovação; renovar exige link ativo ("Gere um link"). | 0024; `link-actions.js` | Spec: padrão 90 dias. |
| RN-237 | RN | Código do link: 12 caracteres de `abcdefghjkmnpqrstuvwxyz23456789` (sem i, l, o, 0, 1), formato `xxxx-xxxx-xxxx`, aceito com ou sem hífens e em qualquer caixa. | 0024 `novo_codigo_de_link` | ~59 bits de entropia, com leve viés (byte % 31). |
| RN-238 | RN | Senha do portal: mínimo 4 caracteres após trim; vazio remove a senha; guardada em bcrypt (`gen_salt('bf')`, custo padrão 6) e em texto (`senha_visivel`); definir, trocar ou remover apaga todas as sessões do cliente e zera tentativas e bloqueio. | 0060, 0068 | Custo 6 é baixo. |
| RN-239 | RN | Bloqueio de senha: cada erro soma 1 em `tentativas`; ao atingir 5, `bloqueado_ate = now() + 15 min`; durante o bloqueio nem a senha certa entra; acerto zera. O contador não volta a zero ao fim do bloqueio, então cada novo erro depois disso bloqueia de novo por 15 min. | 0060 `portal_entrar` | Bloqueio é por cliente, não por IP: quem tem o link pode bloquear o cliente legítimo. |
| RN-240 | RN | Sessão do portal: código aleatório de 24 bytes (hex), guardado como SHA-256 com validade de 30 dias; cookie `pp_<token sem símbolos, até 40>` httpOnly, Secure, SameSite=Lax, path `/`, 30 dias; enviado ao banco como `token~sessao`. | 0060; `lib/portal/anon.js` | Sessão é por cliente, não por link: vale com qualquer link ativo do cliente. |
| RN-241 | RN | Com senha definida, toda função `portal_*` (exceto `portal_precisa_senha`, `portal_entrar`, `portal_marca`) responde como link inválido sem sessão válida. | 0060 | |
| RN-242 | RN | Gerar, renovar, revogar link, definir e ver senha: Admin, Estratégia, Performance. Saber se tem senha: também Comercial. | 0024, 0060, 0068 | |
| RN-243 | RN | Lead válido: contato (data e hora), nome, origem e "novo cliente" obrigatórios; status ≥ `agendou` (agendou, compareceu, faltou, fechou) exige data do agendamento; 1ª resposta ≥ contato; telefone guardado só com dígitos; observação ≤ 200 caracteres; valor fechado ≥ 0. | §14.2; 0024 | Spec: "Compareceu obrigatório após a data do agendamento": não validado. |
| RN-244 | RN | Semana do lead = segunda-feira da data do contato no fuso `America/Sao_Paulo` (coluna gerada); SLA em minutos = (1ª resposta − contato) ÷ 60, inteiro; meta ≤ 5 min. | §14.2; 0024 | Spec: "no horário de atendimento"; código não desconta fora do expediente. |
| RN-245 | RN | Semana fechada trava edição e arquivamento de linhas daquela semana pelo cliente; contato novo com data numa semana fechada é gravado na próxima semana aberta (de 7 em 7 dias). | §14.3 item 4; 0024; 0037 | 0037 foi aplicada direto no banco (arquivo tem só `select 1`): a função de produção diverge do arquivo 0024. Extrair a definição real. |
| RN-246 | RN | Fechar semana: semana deve ser segunda; exige ≥ 1 linha não arquivada ou "sem leads"; grava `sem_leads = (linhas = 0)`, `fechada_em`, `fechada_por` (`cliente` ou uuid da equipe). Reabrir: só equipe, motivo ≥ 3 caracteres. | §14.3; 0024 | |
| RN-247 | RN | Duplicidade: aviso (não bloqueia) quando os dígitos do telefone repetem em outra linha não arquivada da mesma semana e cliente. | RN-PLA-3; 0024 | |
| RN-248 | RN | Toda edição registra `atualizado_por` (`cliente` pelo portal, `equipe` pelo painel) e entra no log de auditoria. | RN-PLA-4; 0024, 0048 | `atualizado_por = 'equipe'` não identifica a pessoa (só o log). |
| RN-249 | RN | Resumo da semana: leads = linhas não arquivadas; agendaram = status ∈ {agendou, compareceu, faltou, fechou}; compareceram = `compareceu = true`; **Batimento** = `novo_cliente` e `compareceu = true` e status ∈ {agendou, compareceu, fechou}; SLA médio arredondado. Sem custos. | §14.2, §14.3; 0024 `portal_semana`; `ehBatimento` | Spec: "status ≥ Agendou" (incluiria faltou e perdeu na ordem); código exclui faltou e perdeu. |
| RN-250 | RN | O portal abre na semana atual; se ela já está fechada, abre na seguinte; o cliente navega para semanas passadas e para a próxima. | `page.js`; CHANGELOG | |
| RN-251 | RN | Venda: data e valor ≥ 0 obrigatórios; situação `paga`, `reembolsada` ou `chargeback`; não paga exige data de reembolso ≥ data da venda; paga zera o reembolso; observação ≤ 200; venda ligada a fechamento não muda (gatilho); vendas nunca são apagadas e o cliente não arquiva pelo portal. | §14.6; 0021, 0024 | Cliente não vê comissão (só demonstrativo enviado, não implementado no portal). |
| RN-252 | RN | Transições de pedido pelo cliente: `aprovar` e `gravar` em `aguardando` → `aprovado`, `ajuste_pedido`, `nao_entendi`; `gravar` em `aprovado` → `gravado` ou `ajuda`; `fazer` em `aguardando` → `feito`, `ajuda`, `nao_entendi`; `ver` em `aguardando` → `visto`, `nao_entendi`; `checklist` em `aguardando` → `ajuda`, `nao_entendi`. `ajuste_pedido`, `ajuda`, `nao_entendi` exigem texto ≥ 3. Cada resposta grava `respondido_em`, IP truncado e histórico. | 0055 `portal_responder_pedido` | |
| RN-253 | RN | Gravação: só pedido `gravar` em `aprovado` ou `gravado`; link opcional deve começar com `http://` ou `https://`; reenviar link é permitido; `retorno_em` fica com a primeira data. | 0057, 0067 | |
| RN-254 | RN | Desfazer: `gravado` → `aprovado`; `aprovado`, `ajuste_pedido`, `nao_entendi`, `ajuda` → `aguardando`; `publicado` não volta; só tipos `gravar` e `aprovar`. | 0067 | |
| RN-255 | RN | Checklist: marcar todos os itens conclui (`feito`, histórico "Marcou todos os itens"); desmarcar reabre (`aguardando`); marcar qualquer item põe "Em andamento". Mover para `feito` marca todos os itens; `fazer`/`andamento` reabre. Só categorias `plano_acao` e `solicitacao` são movidas. | 0055, 0065 | |
| RN-256 | RN | Conversa: texto ≤ 3000; até 4 anexos no banco (3 no app), 8 MB cada, tipos permitidos (png, jpg, webp, gif, pdf, doc, docx, xls, xlsx, ppt, pptx, txt, csv, zip); caminho do anexo deve começar com `portal/` e não conter `..`; máximo 30 mensagens do cliente por hora; pedido referido precisa estar liberado; o servidor confere o link antes de gravar o arquivo. | 0061, 0067, 0074; `lib/portal/anexos.js` | Caminho não inclui o cliente: um `path` de outro cliente em `portal/` passaria (mitigado por UUID). |
| RN-257 | RN | Itens com `liberado_em` nulo (rascunho) e itens arquivados nunca aparecem no portal; roteiros importados ou criados nascem rascunho; editar o texto de um roteiro já liberado exige motivo, cria nova versão e volta para `aguardando`. | 0057; `roteiro-actions.js` | |
| RN-258 | RN | Relatório no portal: só publicações não despublicadas; abrir soma `visto_vezes` e grava `visto_em` (primeira) e `visto_ultimo_em`. | 0058 | |
| RN-259 | RN | Atas no portal: só reunião `realizada`, liberada, **assinada** e não arquivada. | 0069, 0070 | |
| RN-260 | RN | Reuniões no portal: status `marcada`, criada pela equipe (`automatico = false`), não arquivada, `marcada_para ≥ now() − 3 h`. | 0072 | |
| RN-261 | RN | Abas Contatos/Vendas só aparecem com cliente ativo no Tráfego e `portal_contatos = true` (padrão falso); método do portal = método do tráfego ativo, senão `pulso`. | 0059 | |
| RN-262 | RN | Bolinhas: aprovações pendentes = aprovações `aguardando` + pedidos liberados não roteiro em `aguardando` (ou `gravar` em `aprovado`); vídeos pendentes = roteiros liberados em `aguardando` ou `aprovado`; conversa = mensagens da equipe não lidas; relatórios = publicações não vistas. | 0057, 0067; `page.js` | |
| RN-263 | RN | Aprovação avulsa pelo link: só `aguardando`; ajuste exige texto ≥ 3; aprovado conclui a etapa da jornada; ajuste volta a etapa a `a_fazer` e reabre `prototipo` (se protótipo) ou `desenvolvimento` (se revisão final) em andamento; grava `origem='link'`, data e IP truncado. | §14.7; 0024 | Spec: "pedir ajuste cria a próxima versão": o código não cria versão. Alertas de 2 e 5 dias úteis estão no motor de alertas (0028). |
| RN-264 | RN | IP gravado truncado: IPv4 sem o último octeto, IPv6 só 3 grupos, com sufixo `…`; máximo 40 caracteres. | `app/c/[token]/actions.js ipTruncado` | Vem de `x-forwarded-for`. |
| RN-265 | RN | A equipe edita linhas da planilha do cliente mesmo com a semana fechada. | 0048 RLS; `editarLinhaPlanilha` | Diverge da regra "semana fechada trava": decidir. |
| RNF-058 | RNF | O anônimo não lê nem grava tabelas: só executa funções `portal_*` SECURITY DEFINER com `search_path` fixo; demais funções e gatilhos sem execução para `anon`; novas funções nascem sem acesso do anon. | §14.5; 0031, 0032, 0060, 0078 | Na reescrita: casos de uso da API atrás de um guard de link. |
| RNF-059 | RNF | Respostas em `/c/*`: `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex, nofollow, noarchive`, `Cache-Control: no-store, max-age=0`, `X-Frame-Options: DENY`; metadata `robots` noindex/nocache; PDFs com `Cache-Control: private, no-store`. | §14.5; `next.config.mjs` | |
| RNF-060 | RNF | Rate limit por IP e por token no portal. | §14.5 | **Não implementado**: só bloqueio de senha e 30 mensagens/hora. |
| RNF-061 | RNF | Guardar só o hash do link (HMAC com pepper) e nunca o token puro. | §14.5; HANDOFF §4 | **Divergência**: `cliente_links.token` em texto puro e SHA-256 sem pepper; senha legível em `senha_visivel`. |
| RNF-062 | RNF | Mensagens ao cliente em português simples, sem jargão; erros técnicos traduzidos ("Não consegui salvar agora..."). | `mensagemParaOCliente` | |
| RNF-063 | RNF | Arquivos privados entregues só por URL assinada temporária: anexos da conversa 2 h, documentos 2 h. | `anexos.js`; `page.js` | Exceções de 180 dias gravadas no banco (RNF-066). |
| RNF-064 | RNF | Portal "premium" no celular e no computador; abas curtas com "Mais" no celular. | HISTORICO; CHANGELOG | |
| RNF-065 | RNF | IP sempre truncado e sem dados de saúde (LGPD). | §14.2, §19; 0071 | |
| RNF-066 | RNF | URLs assinadas longas (180 dias) gravadas em `relatorio_publicacoes.pdf_url` e em `pedidos_cliente.anexos[].url`. | `relatorios/actions.js`; `anexos.js assinarLongo` | Contraria RF-REL-04; quebram ao trocar de Storage. |
| RNF-067 | RNF | Funções `portal_*` podem ser chamadas diretamente no PostgREST com a chave pública, sem passar pelo servidor Next (ex.: `p_ip` informado pelo chamador, `portal_contexto` devolve `cliente_id`). | arquitetura atual | Fechar no cutover. |
| RNF-068 | RNF | Upload pelo servidor limitado a 25 MB por requisição (server actions); documentos da equipe sobem direto ao bucket por URL de envio assinada (até 50 MB). | `next.config.mjs`; 0066 | |

### 3.3 Relatórios, PDFs e boletins

| ID | Tipo | Descrição | Origem | Observação |
|---|---|---|---|---|
| RF-247 | RF | Gerar nova versão numerada de um relatório de qualquer dos 13 tipos, com origem opcional (exame, ciclo, boletim, fechamento, jornada), guardando o PDF no bucket `relatorios` e registrando em `relatorios`. | §15.2 RF-REL-01, RF-REL-02; `relatorios/actions.js gerarRelatorio` | |
| RF-248 | RF | Pré-visualizar o PDF sem salvar (`/api/relatorios/previa`) e ver o "relatório MODELO" com dados de amostra e marca MODELO (`modelo=1`). | RF-REL-01; `gerar.js prepararModelo`; `amostras.js` | |
| RF-249 | RF | Baixar ou abrir uma versão guardada por redirecionamento a URL assinada temporária. | RF-REL-04; `/api/relatorios/[id]` | Validade 300 s (comentário no código diz 2 min). |
| RF-250 | RF | Marca d'água "RASCUNHO" em todas as páginas quando o conteúdo é rascunho. | RF-REL-03; `documento.jsx` | |
| RF-251 | RF | Admin edita modelos por tipo: liga/desliga seções, texto de abertura e fechamento; restaurar padrão. Tela `/operacional/modelos`. | RF-REL-05; `salvarModelo`, `restaurarModelo` | |
| RF-252 | RF | Nota da equipe por cliente e tipo, exibida como "Nota da equipe" no PDF, na prévia e nas próximas versões. | 0053; `salvarNotaRelatorio` | |
| RF-253 | RF | Liberar uma versão final ao portal, "Gerar e liberar" em um clique, e esconder/mostrar de novo. | 0058, 0063; `liberarVersaoNoPortal`, `gerarELiberar`, `mudarVisibilidadeNoPortal` | |
| RF-254 | RF | Registrar versão final no CRM como tarefa concluída na oportunidade, com estado de sincronização e reenvio. | 0035; `docs/INTEGRACAO_RELATORIOS_CRM_PRESENCIA.md`; `reenviarRelatorioAoCrm` | Ligado só com `CRM_ENVIAR_RELATORIOS=sim` (hoje desligado). |
| RF-255 | RF | Lista "Boletins e relatórios" por cliente (aba Relatórios no Operacional e no Tráfego, este filtrado para `boletim` e `trafego`), com versões, status, publicação e CRM. | §15.1; `components/Relatorios.js`, `RelatorioCard.js`, `RelatoriosParaEnviar.js` | |
| RF-256 | RF | Estrutura comum do PDF: capa (ou cabeçalho compacto nos tipos de 1 página), resumo em cartão BOOM, KPIs, seções do modelo, próximos passos, nota da equipe, rodapé por método ("PULSO · Grupo Presencia", "PROVA · Grupo Presencia", "Grupo Presencia") com numeração, A4, fonte Outfit. | §15.2; `documento.jsx`, `modelos.js` | Spec cita slide 16:9 para Auditoria: não implementado. |
| RF-257 | RF | Montar conteúdo de cada tipo a partir dos dados (coletores e construtores): Exame, Plano, Check-up, Auditoria (16 ferramentas + plano 90 dias), Estratégia de tráfego, Boletim, Diagnóstico PROVA, Placar PROVA, Ficha e Mapa, Demonstrativo, Briefing avulso, Entrega avulso, Proposta B. | §15.1, §15.5, §15.6; `coletores.js`, `construtores.js` | Coletores leem tabelas de outras áreas. |
| RF-258 | RF | Gerar ou regerar o rascunho do boletim da semana de um cliente, com opção de incluir os 5 sinais vitais e com exceção justificada. | §15.3; `gerarBoletim` | |
| RF-259 | RF | Gerar rascunhos de todos os clientes (botão e cron domingo 20h e segunda 8h). | RF-BOL-01; `vercel.json`; `/api/cron/boletins`; `gerarRascunhosDeTodos` | |
| RF-260 | RF | Editar o texto do boletim enquanto `bloqueado`, `rascunho` ou `revisado`. | `salvarTextoBoletim`; `BoletimTexto.js` | |
| RF-261 | RF | Avançar o boletim (rascunho → revisado → enviado), registrando data e quem enviou. | §15.3; `avancar_boletim` | |
| RF-262 | RF | Copiar o texto do boletim e baixar a imagem PNG 1080×1350 com identidade Presencia. | §15.3 saídas 1 e 2; `/api/boletim/[id]/imagem` | |
| RF-263 | RF | PDF do boletim (tipo `boletim`) a partir de um boletim não bloqueado. | §15.3 saída 3; `coletores.js` | |
| RF-264 | RF | Histórico de boletins por cliente com gráfico de barras das últimas 8 semanas de BPS. | RF-BOL-03; `serieDeBatimentos`; `TrafegoPlanilhaBoletim.js` | Linha de meta sempre nula (sem fonte de meta). |
| RF-265 | RF | Painel de boletins da semana (`/trafego/boletins` e bloco em `/trafego`) com contagem por estado (sem rascunho, bloqueado, rascunho, revisado, enviado) e aviso "vencem segunda, 12h". | RF-BOL-02 | |
| RF-266 | RF | Boletim de Prova no formato fixo de 5 linhas mais Placar PROVA. | §15.4, §24.13; `textoBoletimProva` | |
| RF-267 | RF | PDF gerado na hora (sem guardar) para ata de reunião e relatório semanal de tráfego, para equipe e portal. | `/c/[token]/ata/[id]`, `/c/[token]/trafego/[semana]`, `/api/trafego/relatorio/...` | |
| RF-268 | RF | Baixar modelo CSV ou JSON para importar roteiros de vídeo em lote. | `/api/roteiros/modelo`; `lib/roteiros/importar.js` | |
| RN-266 | RN | Versão = maior versão + 1 por (cliente, tipo, origem_chave); arquivos nunca sobrescritos (`upsert: false`; nome repetido ganha sufixo de timestamp); versões antigas nunca apagadas. | §15.2; 0027 | |
| RN-267 | RN | Permissão por tipo: Admin tudo; `demonstrativo` e `proposta_b` só Comercial; `boletim` e `trafego` gera Performance e Estratégia, lê Estratégia; `placar_prova`, `diagnostico_prova`, `ficha_mapa` gera Estratégia, lê Comercial; demais Estratégia. Vale para tabela e bucket (pelo 2º nível do caminho). | 0027 `pode_relatorio`, `pode_gerar_relatorio` | |
| RN-268 | RN | Só versão `final` vai ao CRM e ao portal; rascunho é recusado. | `gerarRelatorio`, `liberarVersaoNoPortal` | |
| RN-269 | RN | Liberar nova versão despublica a versão anterior do mesmo tipo no portal do cliente; versão sem `config.portal_doc` (antiga) não pode ser liberada. | `liberarVersaoNoPortal` | |
| RN-270 | RN | Conteúdo publicado é sanitizado: só blocos `texto, lista, kv, tabela, barras, destaque, swot, pestel, porter, jornada, matriz, mono`; textos ≤ 6000 caracteres; documento ≤ 400 KB. | `lib/relatorios/publicar.js` | |
| RN-271 | RN | Relatório sem nenhuma seção com dados não é gerado (mensagem `FALTA_DADOS` por tipo); seções desligadas no modelo e seções vazias são omitidas; ao menos uma seção ligada no modelo; abertura e fechamento ≤ 1200; nota ≤ 4000. Mudança de modelo vale só para próximos PDFs. | `modelos.js`; `actions.js` | |
| RN-272 | RN | Estados do boletim: `bloqueado` → `rascunho` → `revisado` → `enviado`; `bloqueado` não avança; boletim `revisado` ou `enviado` não é regerado (nem pelo cron); envio ao WhatsApp é manual. | §15.3; 0024 | |
| RN-273 | RN | Liberação do boletim: PULSO pronto se a semana está `fechada` e tem ≥ 1 linha ou `sem_leads`; PROVA pronto se a semana está `fechada`; senão `bloqueado`, a não ser que haja justificativa ≥ 3 caracteres (gravada em `liberado_excecao_motivo`). | RN-PLA-2; 0024 `salvar_boletim` | PROVA usa a mesma tabela `semanas` (de leads): só a equipe consegue fechar, marcando "sem leads". Spec: "planilha de vendas desatualizada". |
| RN-274 | RN | Gerar e avançar boletim: Admin e Performance (e `service_role` para o cron). | 0024, 0034 | Spec permite a Estratégia gerar PDF do boletim (o PDF sim, o boletim não). |
| RN-275 | RN | BPS = número de linhas "é Batimento" (RN-249) da semana. | §15.3 | |
| RN-276 | RN | Custo por batimento = (verba + mensalidade × 12 ÷ 52) ÷ BPS, 2 casas; mensalidade = `passagens.valor` mais recente da jornada PULSO; BPS = 0 não divide. | §15.3; 0024 `custo_por_batimento_cliente` | Texto mostra "sem clientes novos" (spec: "sem batimentos"). |
| RN-277 | RN | Sinais vitais: P = buscas pelo nome; U = cliques ÷ visitas × 100 (visitas > 0); L = alcance e custo por conversa = verba ÷ conversas (conversas > 0); S = SLA médio e % agendamento = agendaram ÷ leads × 100; O = avaliações novas; 2 casas. | §15.3 | Spec pede "% dentro de 5 min" no S: calculado no resumo, mas não sai no texto. |
| RN-278 | RN | Leitura da semana: variação relativa de cada sinal contra a semana anterior (ignora nulos e anterior 0), invertida para custo por conversa e SLA; se o pior cair mais de 0,1%: "O sinal que mais caiu foi X"; senão "Nada piorou. O que mais subiu foi Y"; sem semana anterior: "Primeira semana". Delta de BPS em texto ("+2 vs semana anterior", "igual", "primeira semana"). | §15.3; `leituraDaSemana` | |
| RN-279 | RN | Texto padrão do Boletim de Pulso é o **simples** ("Resumo da semana", "Clientes novos que vieram", "Custo por cliente novo", decisão e pedido); o completo (24.6 com sinais e leitura) só com a opção marcada. | `textoBoletimPulso`; HISTORICO (pedido do dono) | Diverge de §24.6 (título "Boletim de Pulso", emojis fixos). Decisão do dono prevalece. |
| RN-280 | RN | Boletim de Prova: vendas da semana (segunda a domingo) e do mês até o fim da semana; líquida = venda não "reduzida" (reembolso dentro de 7 dias); custo por sim = verba ÷ vendas `paga` de origem `pago`; ROAS = soma das vendas `paga` (todas as origens) ÷ verba; reembolsos = quantidade, valor e % sobre o número de vendas; selo de atenção acima de 10%; sem vendas pagas: "sem vendas". | §15.4, §24.13; `metricasProva` | Divergências: vendas ainda na janela de 7 dias contam como líquidas (spec: só após 7 dias); % de reembolso por quantidade (spec ambíguo). |
| RN-281 | RN | Semana alvo do cron e do painel = segunda da semana de (hoje − 7) no fuso SP. | `gerarRascunhosDeTodos` | **Bug**: no domingo 20h isso aponta para a semana anterior à que está terminando; só a execução de segunda 8h acerta. O cron ignora `arquivado_em`. |
| RN-282 | RN | Alertas: planilha da semana anterior ainda aberta a partir de segunda 9h e boletim não `enviado` a partir de segunda 12h, só para clientes `no_ar` com `no_ar_em` antes da semana. | RN-PLA-1; 0028 `gerar_alertas` itens 5 | Motor de alertas é de outra área. |
| RN-283 | RN | Imagem do boletim: remove emojis, as 2 primeiras linhas "campo: valor" viram cartões grandes, o resto vira lista; assinatura "Presencia · Performance". | `/api/boletim/[id]/imagem` | Depende do texto livre: frágil. |
| RN-284 | RN | Bucket `relatorios`: só PDF, até 20 MB, caminho `<cliente>/<tipo>/...`. | 0027 | |
| RN-285 | RN | Demonstrativo mensal PROVA: fluxo `calculado → conferido → enviado → pago`, até o dia 5 calcula, vence dia 10; cliente recebe só versão `enviada`. | §15.5 | Cálculo é da área PROVA; o portal hoje não mostra demonstrativo (só se publicado como relatório). |
| RNF-069 | RNF | PDF gerado no servidor Node com `@react-pdf/renderer` (`renderToBuffer`), fontes Outfit 400/500/600/700 lidas de `node_modules/@fontsource/outfit`, sem hifenização. | `documento.jsx`; HANDOFF | |
| RNF-070 | RNF | Imagem gerada por `next/og` (`ImageResponse`, Satori) com o símbolo da marca lido de `public/brand`. | `/api/boletim/[id]/imagem` | |
| RNF-071 | RNF | Cron autenticado por `Authorization: Bearer CRON_SECRET` comparado em tempo constante; usa chave de serviço; `maxDuration` 60 s. | `/api/cron/boletins`; `lib/seguranca.js` | Sequencial por cliente: pode estourar 60 s com muitos clientes. |
| RNF-072 | RNF | Bucket privado; download só por URL assinada; rotas exigem login e segunda etapa (`faltaSegundaEtapa`). | RF-REL-04; rotas `/api/*` | Exceção: `pdf_url` de 180 dias. |
| RNF-073 | RNF | Auditoria de `relatorios`, `relatorio_publicacoes`, `boletins`. | 0024, 0027, 0058 | |
| RNF-074 | RNF | Testes unitários das funções puras (boletim, painel, relatório semanal, construtores, publicar, ata, importação de roteiros). | `*.test.js` (Vitest) | Reaproveitar como casos de teste na reescrita. |

---

## 4. Endpoints e telas legadas

### 4.1 Telas da equipe (login)

| Rota | Conteúdo |
|---|---|
| `/trafego` | Painel (RF-197), filtro `?m=pulso|prova`, botão gerar todos os rascunhos |
| `/trafego/clientes`, `/trafego/campanhas`, `/trafego/criativos`, `/trafego/otimizacoes`, `/trafego/acessos`, `/trafego/boletins?s=AAAA-MM-DD` | Visões transversais |
| `/trafego/clientes/[id]?aba=dados|estrategia|roteiros|acessos|campanhas|otimizacoes|relatorio|leads|semana|planilha|boletim|anotacoes|relatorios|aval` (+ `v`, `modelo`, `s`, `u=1`) | Ficha do cliente de tráfego |
| `/respostas` | Respostas de clientes a pedidos (RF-245) |
| `/operacional/modelos` | Modelos de relatório (Admin) |
| Cartões "Portal do cliente", "Relatórios" em `/operacional/clientes/[id]` | Link, senha, contatos liberados, pedidos, roteiros, relatórios (componentes `LinkDoCliente`, `SenhaDoPortalForm`, `Relatorios`, `RoteirosDoCliente`, `PedidosAoCliente`) |

### 4.2 Rotas HTTP

| Método e rota | Auth | Função |
|---|---|---|
| `GET /api/relatorios/previa?tipo&cliente&origem&modelo` | login + 2ª etapa + perfil ativo | PDF de prévia ou modelo |
| `GET /api/relatorios/[id]?ver=1` | login + 2ª etapa | 302 para URL assinada (300 s) |
| `GET /api/boletim/[id]/imagem` | login + 2ª etapa | PNG 1080×1350 |
| `GET /api/trafego/relatorio/[cliente]/[semana]` | login + 2ª etapa | PDF do relatório semanal |
| `GET /api/roteiros/modelo?formato=json` | login + 2ª etapa | Modelo CSV/JSON de roteiros |
| `GET /api/respostas/contagem` | login (papéis admin/estratégia/performance) | `{n, urgentes, ultimo}` |
| `GET /api/export/leads/[cliente]?semana` | login + 2ª etapa | CSV da planilha |
| `GET /api/cron/boletins` | Bearer `CRON_SECRET` | Rascunhos de todos (cron `0 23 * * 0` e `0 11 * * 1` UTC) |
| `GET /c/[token]?aba&semana` | link (+ sessão) | Portal |
| `GET /c/[token]/relatorio/[id]` | link | Relatório publicado em HTML |
| `GET /c/[token]/trafego/[semana]` | link | PDF do relatório semanal liberado |
| `GET /c/[token]/ata/[id]` | link | PDF da ata liberada e assinada |

### 4.3 Server actions (viram endpoints da API)

* Tráfego (`app/(app)/trafego/clientes/[id]/actions.js`): `mudarStatusTrafego`, `concluirTarefa`, `salvarEstrategia`, `aprovarEstrategia`, `novaVersaoEstrategia`, `criarRoteiro`, `atualizarRoteiro`, `arquivarRoteiro`, `criarCampanha`, `mudarStatusCampanha`, `registrarOtimizacao`, `salvarDadosSemana`, `alternarRastreamento`, `lancarNumerosAval`, `conferirAcesso`, `problemaNoAcesso`, `arquivarNoTrafego`.
* Boletim (`boletim-actions.js`): `editarLinhaPlanilha`, `gerarBoletim`, `gerarTodosOsRascunhos`, `salvarTextoBoletim`, `avancarBoletimAcao`, `fecharSemanaEquipe`, `reabrirSemana`.
* Relatório semanal (`relatorio-actions.js`): `salvarRelatorioSemanal`, `liberarRelatorioSemanal`, `arquivarRelatorioSemanal`.
* Relatórios (`app/(app)/relatorios/actions.js`): `gerarRelatorio`, `gerarELiberar`, `liberarVersaoNoPortal`, `mudarVisibilidadeNoPortal`, `salvarNotaRelatorio`, `salvarModelo`, `restaurarModelo`, `reenviarRelatorioAoCrm`.
* Link e senha (`link-actions.js`, `portal-actions.js`): `gerarLink`, `renovarLink`, `revogarLink`, `liberarContatosNoPortal`, `definirSenhaDoPortal`.
* Roteiros de vídeo e pedidos (`roteiro-actions.js`, `pedido-actions.js`, `conversa-actions.js`): `importarRoteiros`, `salvarRoteiro`, `definirDatasRoteiro`, `liberarRoteiro`, `liberarTodosRoteiros`, `liberarSemanaRoteiros`, `marcarPublicado`, `arquivarRoteiro`, `criarPedido`, `enviarPlanoComoTarefas`, `responderEReenviar`, `marcarRespostaVista`, `marcarTodasVistas`, `arquivarPedido`, `editarPedido`, `liberarPedido`, `liberarTarefasEmLote`, `listarConversaEquipe`, `listarConversaGeralEquipe`, `enviarConversaGeralEquipe`, `enviarConversaEquipe`.
* Portal (`app/c/[token]/actions.js`, sem login): `salvarLead`, `arquivarLead`, `fecharSemana`, `salvarVenda`, `responderPedido`, `enviarGravacao`, `desfazerVideo`, `marcarItemPedido`, `moverTarefa`, `decidirAprovacao`, `entrarNoPortal`, `listarMensagens`, `listarConversaGeral`, `enviarMensagemGeral`, `enviarMensagem`.

---

## 5. Sugestão de issues

| # | Título | Repo | IDs atendidos | Checklist |
|---|---|---|---|---|
| 1 | Modelar o esquema Prisma de Tráfego, Portal e Relatórios | api-nodu | Seção 2; RNF-057; RNF-073 | [ ] tabelas da 2.1 com enums da 2.2 · [ ] constraints de checagem (semana segunda, faixas, situação/reembolso) · [ ] colunas geradas `semana` e `sla_min` (ou cálculo no domínio) · [ ] auditoria genérica (incluir roteiros e checks) · [ ] script de carga a partir do Postgres atual com contagem por tabela |
| 2 | Implementar o encaminhamento e o ciclo do cliente no Tráfego | api-nodu | RF-196, RF-200, RF-201, RF-213, RF-214, RF-215; RN-214, RN-215, RN-216, RN-217, RN-226, RN-230, RN-231, RN-232 | [ ] caso de uso EncaminharAoTrafego · [ ] snapshot e tarefa com prazo em dia útil · [ ] política de leitura sem valores · [ ] transições de status · [ ] arquivar · [ ] acesso PROVA a portões e Aval |
| 3 | Implementar a estratégia do tráfego versionada | api-nodu | RF-202, RF-203; RN-218, RN-219, RN-220, RN-225 | [ ] esquemas de campos por método · [ ] salvar rascunho e nova versão · [ ] aprovar com regras do Exame e portão V · [ ] trava de versão aprovada no domínio |
| 4 | Implementar roteiros de anúncio, campanhas, otimizações, acessos e rastreamento | api-nodu | RF-204, RF-205, RF-206, RF-207, RF-208, RF-217; RN-221, RN-222, RN-223, RN-233 | [ ] CRUD com arquivamento · [ ] `parada_em` e prazo em hora útil · [ ] regra de otimização única (tela e alerta) · [ ] meta de criativos por quinzena · [ ] decidir unificação com roteiros de vídeo |
| 5 | Implementar dados da semana, Teste de Aval e alerta de verba | api-nodu | RF-209, RF-210, RF-216; RN-224, RN-227 | [ ] upsert por semana · [ ] lançamentos do Aval só em rodada em andamento · [ ] limites configuráveis de ROAS e subida · [ ] avaliar 7 dias e 3 dias de fato |
| 6 | Implementar o relatório semanal de tráfego | api-nodu | RF-211; RN-228, RN-229; RF-238 | [ ] upsert, liberar, arquivar · [ ] comparação com semana anterior · [ ] PDF sob demanda |
| 7 | Implementar o acesso ao portal por link com compatibilidade total | api-nodu | RF-218, RF-219, RF-220, RF-221, RF-222, RF-223, RF-224; RN-234, RN-235, RN-236, RN-237, RN-238, RN-239, RN-240, RN-241, RN-242; RNF-058, RNF-061, RNF-067 | [ ] `PortalLinkGuard` que aceita `codigo` e `codigo~sessao` · [ ] hash SHA-256 legado idêntico (normalização) · [ ] gerar, renovar, revogar · [ ] senha bcrypt compatível com `$2a$` do pgcrypto e rehash com custo ≥ 10 no login · [ ] bloqueio 5 erros/15 min (corrigir reset do contador) · [ ] sessões de 30 dias · [ ] decidir destino de `token` e `senha_visivel` |
| 8 | Implementar rate limit e endurecimento do portal | api-nodu | RNF-059, RNF-060, RNF-065; RN-264 | [ ] limite por IP e por token · [ ] IP real no servidor (não do chamador) · [ ] não expor `cliente_id` · [ ] bloqueio por IP além de por cliente |
| 9 | Implementar a planilha de leads e as semanas | api-nodu | RF-227, RF-229, RF-230, RF-244; RN-243, RN-244, RN-245, RN-246, RN-247, RN-248, RN-249, RN-250, RN-265 | [ ] salvar lead com validações · [ ] semana fechada e "próxima semana aberta" (pela definição real do banco) · [ ] duplicidade · [ ] fechar e reabrir · [ ] edição da equipe (decidir trava) · [ ] exportação CSV |
| 10 | Implementar as vendas PROVA no portal | api-nodu | RF-231; RN-251 | [ ] criar e editar com validações · [ ] trava de venda fechada · [ ] decidir fechamento de semana PROVA |
| 11 | Implementar pedidos, conteúdos, atividades e aprovações do portal | api-nodu | RF-232, RF-233, RF-234, RF-235; RN-252, RN-253, RN-254, RN-255, RN-257, RN-262, RN-263 | [ ] máquina de estados por tipo · [ ] gravação e desfazer · [ ] checklist e mover tarefa · [ ] aprovação avulsa com efeito nas etapas · [ ] contadores de pendência |
| 12 | Implementar a conversa do portal com anexos | api-nodu | RF-236, RF-245; RN-256; RNF-063 | [ ] upload validado (tipo, 8 MB, 3 arquivos) · [ ] caminho por cliente · [ ] 30 mensagens/hora · [ ] lidas e não lidas · [ ] contagem de respostas para a equipe |
| 13 | Implementar documentos, atas, reuniões, marca e registro de acesso no portal | api-nodu | RF-225, RF-226, RF-237, RF-239, RF-240, RF-241, RF-242, RF-243; RN-258, RN-259, RN-260, RN-261 | [ ] consultas do Início · [ ] URLs assinadas curtas · [ ] PDF de ata sob demanda · [ ] registro de acesso com IP truncado e geolocalização |
| 14 | Implementar o motor do boletim | api-nodu | RF-258, RF-259, RF-260, RF-261, RF-263, RF-264, RF-265, RF-266; RN-272, RN-273, RN-274, RN-275, RN-276, RN-277, RN-278, RN-279, RN-280, RN-281, RN-282 | [ ] portar `lib/boletim/boletim.js` com testes · [ ] estados e liberação com exceção · [ ] custo por batimento sem expor mensalidade · [ ] corrigir semana do cron de domingo · [ ] job agendado (domingo 20h, segunda 8h SP) |
| 15 | Implementar a geração de PDF e o versionamento de relatórios | api-nodu | RF-247, RF-248, RF-249, RF-250, RF-251, RF-252, RF-256, RF-257, RF-267, RF-268; RN-266, RN-267, RN-270, RN-271, RN-284; RNF-069, RNF-072 | [ ] portar `documento.jsx` (TSX, fontes Outfit embutidas) · [ ] coletores e construtores por tipo · [ ] modelos e notas · [ ] storage com URL assinada curta · [ ] prévia e modelo · [ ] testes de snapshot do PDF |
| 16 | Implementar a publicação de relatórios no portal e o envio ao CRM | api-nodu | RF-253, RF-254; RN-268, RN-269, RN-270; RNF-066 | [ ] sanitização do doc · [ ] despublicar anterior · [ ] PDF do portal por endpoint estável (não URL gravada) · [ ] integração CRM atrás de flag |
| 17 | Migrar os arquivos do Storage do Supabase | api-nodu | Seção 2.4; RNF-066 | [ ] copiar 3 buckets preservando caminhos · [ ] conferir contagem e hash · [ ] reescrever `pdf_url` e `anexos[].url` para endpoints estáveis · [ ] manter Supabase em leitura até o fim da janela |
| 18 | Construir o painel de Tráfego e as visões transversais | web-nodu | RF-197, RF-198; RF-265 | [ ] cartões e filtros · [ ] "O que pede atenção" · [ ] boletins da semana · [ ] modo leitura para Estratégia |
| 19 | Construir a ficha do cliente de tráfego | web-nodu | RF-199, RF-200, RF-201, RF-202, RF-203, RF-204, RF-205, RF-206, RF-207, RF-208, RF-209, RF-210, RF-211, RF-212, RF-216; RF-244; RF-258, RF-260, RF-261, RF-262, RF-264 | [ ] abas e "Mais" · [ ] formulários em janela · [ ] planilha da equipe · [ ] boletim com copiar, imagem e gráfico de 8 semanas |
| 20 | Construir o portal do cliente sem login central | web-nodu | RF-223, RF-224, RF-225, RF-226, RF-227, RF-228, RF-229, RF-230, RF-231, RF-232, RF-233, RF-234, RF-235, RF-236, RF-237, RF-238, RF-239, RF-240, RF-241, RF-242, RF-243, RF-246; RNF-059, RNF-062, RNF-064; RN-250 | [ ] rota `/c/[token]` idêntica · [ ] BFF fora do OIDC com cookie `pp_*` · [ ] tela de senha e de link inválido · [ ] todas as abas e bolinhas · [ ] rascunho local da planilha · [ ] cabeçalhos de segurança |
| 21 | Construir a gestão de link e senha do portal na ficha | web-nodu | RF-218, RF-219, RF-220, RF-221, RF-222, RF-243 | [ ] cartão de link com mensagem pronta · [ ] senha (definir, trocar, remover, ver conforme decisão) · [ ] liberar contatos/vendas |
| 22 | Construir as telas de relatórios e modelos | web-nodu | RF-248, RF-249, RF-251, RF-252, RF-253, RF-255 | [ ] lista de versões · [ ] prévia, gerar, gerar e liberar · [ ] notas · [ ] `/operacional/modelos` |
| 23 | Gerar a imagem do boletim no novo stack | web-nodu | RF-262; RN-283; RNF-070 | [ ] rota de imagem com Satori no BFF ou na API · [ ] gerar a imagem a partir das métricas estruturadas, não do texto |

---

## 6. Riscos para a migração e o cutover

### 6.1 Links e senhas do portal (requisito do dono: "mesmo link e mesma senha")

1. **Mesmo endereço**: os links já enviados no WhatsApp têm o domínio atual (`APP_URL`, hoje `erp-presencia.vercel.app`) e o caminho `/c/<codigo>`. Manter o caminho `/c/[token]` no `web-nodu` e, se o domínio mudar, deixar redirecionamento 301 permanente do domínio antigo para o novo preservando o caminho e a query (`?aba=`, `?semana=`). Sem isso, todos os clientes perdem acesso.
2. **Mesmo hash**: migrar `cliente_links` (token_hash, expira_em, revogado_em, ultimo_acesso_em) sem regerar códigos. O guard novo precisa reproduzir exatamente `sha256(lower(remove('-', trim(split('~')[0]))))` em hex. Se a equipe quiser HMAC com pepper (spec), fazer em duas etapas: guardar os dois hashes, aceitar o legado e regravar no primeiro acesso.
3. **Token em texto puro**: a tela atual depende de `cliente_links.token` para mostrar e copiar o link. Opções: (a) migrar como está e cifrar em repouso (KMS); (b) parar de mostrar o link e exigir "trocar o link" para reenviar (quebra a regra do dono). Decisão pendente com o dono.
4. **Mesma senha**: `portal_senhas.senha_hash` é bcrypt do pgcrypto (`$2a$06$...`, custo 6); as bibliotecas `bcrypt`/`bcryptjs` do Node validam esse formato. Migrar o hash, validar no Node e regravar com custo ≥ 10 no primeiro login certo. `senha_visivel` (texto puro): decidir entre manter cifrada ou descartar (a equipe perderia o "ver senha").
5. **Sessões**: migrar `portal_sessoes` (hash e validade) mantém clientes logados **só se o cookie continuar válido**: o cookie `pp_<token>` é do domínio atual. Mudando de domínio, quem tem senha terá de digitar de novo (aceitável se comunicado; a equipe pode reenviar a senha). Manter o nome do cookie e o formato `codigo~sessao` facilita.
6. **Bloqueios em andamento**: migrar `tentativas` e `bloqueado_ate` ou zerá-los na virada (preferível zerar).
7. **Acesso direto via PostgREST**: hoje qualquer um com a chave anon chama `portal_*`. Após o cutover, revogar `anon` das funções e desligar a URL pública do Supabase para o portal, para não existirem dois caminhos de escrita.
8. **Drift de funções**: a 0037 (e o ajuste "0026 no banco") foram aplicados direto em produção; os arquivos não são a verdade. Antes de portar regras, extrair `pg_get_functiondef` de todas as `portal_*`, `salvar_boletim`, `gerar_alertas` etc. do banco de produção e comparar.

### 6.2 Arquivos no Storage do Supabase

1. Três buckets privados a migrar: `relatorios` (PDFs versionados, caminho com cliente e tipo), `portal-anexos` (prints e arquivos da conversa, caminho `portal/<pedido|geral>/<uuid>`), `documentos-portal` (até 50 MB por arquivo). Preservar os caminhos (são chaves em `relatorios.arquivo_path`, `pedido_mensagens.anexos[].path`, `documentos_cliente.arquivo_path`).
2. **URLs gravadas no banco**: `relatorio_publicacoes.pdf_url` e `pedidos_cliente.anexos[].url` guardam URLs assinadas do Supabase válidas por 180 dias. Elas param de funcionar quando o Storage for desligado (e já vencem sozinhas). Reescrever para um endpoint estável (`/c/[token]/relatorio/[id]/pdf`, `/api/arquivos/[id]`) que assina na hora.
3. Janela de convivência: copiar tudo, conferir contagem e checksum, manter o Supabase em leitura até validar; uploads novos só no novo Storage a partir da virada.
4. `portal-anexos` não separa por cliente: na migração, considerar reorganizar para `<cliente_id>/...` e mapear os caminhos antigos.

### 6.3 Geração de PDF e imagem no novo stack

1. `documento.jsx` usa `@react-pdf/renderer` com JSX e fontes lidas de `node_modules/@fontsource/outfit/files/*.woff`. No NestJS: compilar TSX, embutir as fontes no artefato (o caminho `process.cwd()/node_modules` pode não existir no container) e travar a versão da biblioteca; renderização é síncrona e pesada: rodar em fila/worker para não bloquear a API.
2. PDFs antigos não são regerados: são arquivos. Novos PDFs devem sair visualmente iguais; criar testes de snapshot (texto extraído e número de páginas) com as amostras de `lib/relatorios/amostras.js`.
3. A imagem do boletim usa `next/og` (Satori) e lê o PNG da marca em `public/brand`; ela interpreta o **texto** livre do boletim (as 2 primeiras linhas com ":"), então qualquer mudança de texto muda a imagem. Na reescrita, gerar a partir das métricas estruturadas.
4. Atas e relatório semanal de tráfego são gerados na hora a cada download do portal: na API nova, prever cache ou limite para não abrir vetor de abuso (rota pública por link).

### 6.4 Regras e dados

1. **Cron de boletins**: a execução de domingo 20h calcula a semana errada (RN-281) e o cron ignora `arquivado_em`. Corrigir na reescrita e documentar a mudança para a Performance; não rodar os dois crons (Vercel e novo) ao mesmo tempo na virada para não gerar boletins duplicados (o unique por cliente e semana segura, mas o status pode ser sobrescrito).
2. **Divergências que mudam números**: batimento (exclui `faltou`), vendas líquidas (contam as que estão na janela de 7 dias), ROAS (todas as origens) e custo por batimento (mensalidade × 12 ÷ 52). Portar o comportamento atual e levar as divergências ao dono antes de "corrigir", senão os boletins novos não batem com o histórico.
3. **Fuso horário**: semanas, SLA e datas dependem de `America/Sao_Paulo`; a coluna gerada `semana` usa o fuso do banco. Garantir o mesmo cálculo no Prisma/domínio e testar viradas de domingo para segunda.
4. **Permissões**: hoje estão na RLS e em gatilhos (snapshot, ações da Performance, venda fechada). Ao sair do Supabase, toda essa proteção precisa existir nos casos de uso da API, com testes de permissão por papel (Admin, Estratégia, Performance, Comercial).
5. **Roteiros duplicados**: `roteiros` (anúncio) e `pedidos_cliente` categoria `roteiro` (vídeo do portal) modelam quase a mesma coisa; decidir antes de modelar o Prisma.
6. **Volume de JSON**: `pedidos_cliente.historico`, `versoes`, `detalhes` e `relatorios.config.portal_doc` (até 400 KB) migram como JSON; validar tamanho e esquema na carga.

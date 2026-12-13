# Levantamento de requisitos: Painel Operacional (PULSO, PROVA, Avulsos, Financeiro, Tarefas, Reuniões, Documentos, Conversa)

Fonte: repositório legado `erp-presencia` (somente leitura). Código e migrações são a verdade de produção; a ESPECIFICACAO.md é a intenção. Divergências estão anotadas na coluna Observação. Destino: `api-nodu` (NestJS + DDD + Prisma) e `web-nodu` (Next.js BFF), login central OIDC da Presencia.

Convenções deste documento: "d.u." = dias úteis (segunda a sexta, exceto feriados da tabela `feriados`); fuso America/Sao_Paulo; "legado" = código em produção.

---

## 1. Contexto

1. O Operacional é o "coração do cliente depois do sim": recebe a passagem do Comercial, confirma o D0 e conduz a entrega até a renovação. Dono: Estratégia; Admin vê tudo.
2. Um Cliente pode ter várias Jornadas; cada jornada é um produto contratado (PULSO Visão/Tração/Escala, PROVA Diagnóstico/Sprint/Gestão/Criação, Avulso Site/Landing) com D0 e fluxo próprios.
3. O fluxo de cada produto é dado (tabelas `fluxos_modelo` e `fluxos_etapas_modelo`) e vira, no D0, a lista de tarefas do cliente (`jornada_etapas`) com prazos em dias úteis ou corridos.
4. D0 só existe com contrato assinado e 1º pagamento confirmado (Diagnóstico PROVA dispensa contrato). Contrato tem dupla conferência por outra pessoa.
5. PULSO: Exame de Pulso de 5 camadas (P, U, L, S, O) com 20 critérios de nota 0 a 5, Índice PULSO /100, check-ups, reexame, ciclo de 90 dias, Plano de Tratamento (até 9 ações) e regra do balde (S → U → O → P → L; escala bloqueada sem S e U em 14/20).
6. PULSO também tem 16 ferramentas de análise (concorrentes, SWOT, Porter, Pareto etc.) com versões e rótulo de certeza, e recomendações que viram ação do Plano.
7. PROVA: 5 portões (P, R, O, V, A) com critério travado antes do teste, Placar 0 a 5, Regra do segundo não implementada no banco, Teste de Aval com meta travada e leitura só a partir do D7, trava de produção do VSL.
8. PROVA Gestão: vendas do cliente, fechamento do mês com janela de 7 dias, comissão 20% ou 30%, demonstrativo, crédito de R$ 497 por 14 dias.
9. Avulsos: quadro de projetos, briefing, versões de protótipo com aprovação do cliente (rodada extra a partir da v4), checklist de publicação obrigatório e pausa de prazo.
10. Financeiro do cliente: contratos, lançamentos (mensalidades, avulso, diagnóstico, sprint, gestão, comissão, crédito), régua D-3/D+3/D+7 e alertas de vigência 60/30/7. O sistema só avisa; não cobra nem assina.
11. Tarefas: etapas do fluxo + tarefas avulsas (tabela `alertas` tipo `tarefa`) num Kanban; Quadro de prazos com datas editáveis; Agenda semanal/mensal.
12. Reuniões: marcar, registrar ata, assinar (trava), liberar ao portal e PDF. O agendamento automático de rituais foi DESLIGADO em produção (0051).
13. Documentos: documentos nomeados (bucket `documentos`), biblioteca do cliente com pastas e liberação ao portal (`documentos-portal`, até 50 MB), contrato PDF (`contratos`).
14. Conversa e pedidos ao cliente: a equipe publica no portal roteiros, aprovações, plano de ação, solicitações e conversa com anexos; o portal (outro agente) consome via funções `portal_*`.
15. Interfaces: Comercial (passagem, fila `/passagens`), Tráfego (`encaminhar_ao_trafego`, anotações, alertas de boletim), Portal (`pedidos_cliente`, `documentos_cliente`, atas, reuniões), PDFs (relatórios do Exame, Plano, Auditoria, Placar, ata).

---

## 2. Modelo de dados

### 2.1 Tabelas da área

| Tabela | Colunas principais | Relações | Migrações |
|---|---|---|---|
| `clientes` | id, nome, razao_social, documento (só dígitos, 11 ou 14), responsavel, email, telefone, whatsapp_decisor, cidade, uf, status (`cliente_status_t`), metodos (`metodo_t[]`), estrategista_id, performance_id, risco (normal, atencao, alto), extras jsonb, arquivado_em | índices únicos parciais em documento e lower(email) | 0012, 0053 (auditoria), 0075 (restrição por usuário) |
| `contatos_cliente` | id, cliente_id, nome, cargo, telefone, whatsapp, email, observacao, created_by, arquivado_em | N:1 clientes | aplicada direto no banco; NÃO existe arquivo de migração (0053 só comenta) |
| `produtos` | id (texto: visao, tracao, escala, landing, site, prova_diagnostico, prova_sprint, prova_gestao, prova_criacao), nome, metodo, tipo (unico, mensal), preco, ordem, ativo, config jsonb (`inclui_trafego`), fluxo_modelo_id | 1:N jornadas | 0012, 0014, 0023 |
| `planos` | id, nome, preco, tipo, inclui_trafego, camadas, recomendado | legado da 0001, substituído na prática por `produtos` | 0001 |
| `jornadas` | id, cliente_id, produto_id, metodo, d0, status (`jornada_status_t`), responsavel_id, origem_jornada_id, jornada_pai_id, fluxo_versao, arquivado_em | N:1 clientes, produtos; auto-relação pai | 0012, 0014 |
| `passagens` (interface Comercial) | lead_id, cliente_id, jornada_id, produto_id, valor, dia_vencimento (1 a 28), forma_pagamento, documento, responsavel, email, decisor_whatsapp, prometido, frases_dor, extras, situacao (nova, aceita, devolvida), devolucao_motivo | único (lead_id, produto_id) | 0012, 0044, 0046 |
| `fluxos_modelo` | id, codigo (único), nome, metodo, versao, ativo | 1:N etapas modelo | 0014, 0017 |
| `fluxos_etapas_modelo` | fluxo_id, codigo, ordem, nome, papel_responsavel (admin, comercial, estrategia, performance, cliente), ancora (d0, etapa_anterior), deslocamento, unidade (dias_uteis, dias_corridos), exige_aprovacao_cliente, entregavel, texto_guia, ativo | únicos (fluxo, codigo) e (fluxo, ordem) | 0014, 0017, 0053 |
| `jornada_etapas` (tarefas do cliente) | jornada_id, etapa_modelo_id, codigo, ordem, nome, papel_responsavel, exige_aprovacao_cliente, status (a_fazer, em_andamento, aguardando_cliente, feito, bloqueado), vence_em (date), concluida_em, responsavel_id, notas, texto_guia, criada_manual, arquivado_em | único (jornada, codigo) | 0014, 0017, 0050 |
| `jornada_dados` | (jornada_id, chave) PK, conteudo jsonb (briefing, materiais, entrega, publicacao) | N:1 jornadas | 0022 |
| `jornada_pausas` | jornada_id, motivo, inicio, fim, dias_uteis_deslocados | N:1 jornadas | 0022 |
| `aprovacoes` (avulsos) | jornada_id, cliente_id, etapa_codigo (aprovacao_prototipo, revisao_final), versao, material_url, material_nota, status (aguardando, aprovado, ajuste_pedido), origem (manual, link), comentario, evidencia, decidido_em, rodada_extra | único (jornada, etapa, versao) | 0022 |
| `contratos` | cliente_id, jornada_id, tipo (mensal, trimestral, unico), valor, assinatura_em, vigencia_inicio, vigencia_fim, renovacao_automatica, status, arquivo_path, garantia_execucao_ate, regua jsonb ({lembrete_dias:3, contato_dias:3, pausa_dias:7}), observacoes, exige_conferencia, pronto_conferir_em/por, conferido_em/por, conferencia_nota | N:1 jornadas | 0015, 0045, 0046 |
| `financeiro_lancamentos` | cliente_id, jornada_id, tipo (diagnostico, sprint, gestao, comissao, mensalidade_pulso, avulso, credito), competencia, vencimento, valor, status (previsto, enviado, pago, atrasado, pausado, cancelado), pago_em, observacao | único parcial (jornada_id, competencia) para mensalidade_pulso | 0014, 0015, 0044, 0046 |
| `acessos` | cliente_id, plataforma (meta_business, conta_anuncios, instagram, google_perfil, site, whatsapp, pixel, api_conversoes, outro), identificador, forma_acesso, status (pendente, liberado, conferido, problema), liberado_em, conferido_em, conferido_por, nota | N:1 clientes | 0015 |
| `onboarding_formularios` | cliente_id PK, respostas jsonb (formulário de onboarding + público e posicionamento) | 1:1 clientes | 0015, 0017 |
| `anotacoes_cliente` | cliente_id, texto, fixada, autor_id, arquivado_em | N:1 clientes | 0053 |
| `exames` | lead_id, cliente_id, jornada_id, tipo (`exame_tipo_t`: comercial, completo, checkup, reexame), numero, ciclo_id, origem, status (rascunho, final), camadas_avaliadas, responsavel_id, realizado_em, congelado, arquivado_em | um comercial por lead | 0004, 0012, 0018 |
| `exame_notas` | (exame_id, criterio ^[PULSO][1-4]$) PK, nota 0 a 5 ou nulo, observacao, print_id | N:1 exames | 0004, 0018 |
| `exame_pontos` | exame_id, tipo (positivo, oportunidade), camada, texto, ordem (0 positivo, 1 e 2 oportunidades) | único (exame, ordem) | 0004, 0005 |
| `exame_extras` | exame_id PK, oculto_contato_em, oculto_resposta_em, roteiro_acolheu, roteiro_perguntou, roteiro_dois_horarios, houve_followup, oculto_nota, dados_contas | 1:1 exames | 0018 |
| `ciclos` | cliente_id, jornada_id, numero, inicio, fim, status (planejado, ativo, encerrado), indice_inicial, indice_final, case_autorizado, marcos jsonb | único (jornada, numero) | 0018, 0038 (sem SQL no repo), 0053 |
| `planos_tratamento` | ciclo_id, versao, status (rascunho, apresentado, aprovado), apresentado_em, aprovado_em, resumo | único (ciclo, versao) | 0018 |
| `acoes` | plano_id, cliente_id, titulo, descricao, camada, mes (1 a 3), tipo (correcao, escala, rotina, entrega_cliente), ordem_balde, responsavel_papel, prazo, status (`acao_status_t`), evidencia_url, depende_de, bloqueio_motivo, excecao_justificativa, concluida_em, origem_analise_id, arquivado_em | N:1 planos; FK análise | 0018, 0019 |
| `analises` | cliente_id, ciclo_id, tipo (14 valores), versao, status (rascunho, final), conteudo jsonb | único (cliente, tipo, versao) | 0019 |
| `concorrentes` / `concorrente_snapshots` | nome, tipo (local, nacional, referencia), instagram, site, google_url, cidade, posicionamento, anuncios_ativos, link_biblioteca_anuncios / coletado_em, seguidores, reels_lidos, mediana_views, posts_por_semana, google_nota (0 a 5), google_avaliacoes | concorrente N:1 cliente; snapshot N:1 concorrente | 0019 |
| `portoes` | cliente_id, portao (P, R, O, V, A), status (aprovado, ajustar, parado, a_testar), falhas, criterio_escrito, criterio_travado_em, evidencia, aprovado_em | único (cliente, portao): POR CLIENTE, não por jornada | 0020 |
| `portao_tentativas` | cliente_id, portao, numero, passou, variavel (publico, dor, promessa, preco, gancho), evidencia, por | N:1 cliente | 0020 |
| `portao_dados` | (cliente_id, chave) PK, conteudo (ficha, conversas, mapa, promessa, teste5s, valor, provas, vsl) | N:1 cliente | 0020 |
| `aval_rodadas` / `aval_dias` | numero, modelo (pre_venda, lista_espera, aplicacao), meta_texto, meta_numero, verba_prevista, anuncio_inicio, travada_em, aprovacao_verba_extra, status (em_andamento, aprovada, reprovada), sins_pagos, verba_gasta, decisao / dia, verba, cliques, checkouts, vendas, reembolsos | rodada único (cliente, numero); dia único (rodada, dia) | 0020 |
| `producao_itens` | (cliente_id, item) PK, feito_em, feito_por, nota | N:1 cliente | 0020 |
| `prova_gestao` | cliente_id PK, mensalidade (1500), faixa_comissao (0.20 ou 0.30), iniciou_em | 1:1 cliente | 0021 |
| `prova_fechamento_mes` | cliente_id, competencia (dia 1), corte, vendas_incluidas, vendas_brutas, reembolsos, vendas_liquidas, faixa_comissao, comissao, mensalidade, total, verba_anuncio, taxas, lucro_cliente, status (calculado, conferido, enviado, pago) e datas | único (cliente, competencia); checks de consistência | 0021 |
| `vendas_cliente` | cliente_id, data_venda, produto, valor_bruto, origem (pago, organico, lista, indicacao), plataforma, situacao (paga, reembolsada, chargeback), reembolso_em, fechamento_id | N:1 fechamento | 0021, 0025 (portal) |
| `reunioes` | cliente_id, jornada_id, tipo (13 valores), titulo, marcada_para, status (marcada, realizada, cancelada), realizada_em, automatico, ordem, responsavel_papel, participantes, pauta, ata, andou, travou, decisoes, pedidos jsonb [{texto, prazo}], proxima_id, cancelada_motivo, assinada_em/por/por_nome, assinatura_codigo, editada_em, ata_liberada_em, arquivado_em | auto-relação próxima | 0028, 0051, 0054, 0069, 0070, 0072 |
| `alertas` (inclui tarefas avulsas) | tipo, titulo, cliente_id, lead_id, papel, responsavel_id, vence_em, status (aberto, feito, adiado, dispensado), regra, rota, adiado_motivo, adiado_ate, chave (única), gerado, coluna_kanban (em_andamento, aguardando_cliente, bloqueado) | | 0001, 0028, 0049, 0056 |
| `tarefas` (Tráfego) | cliente_id, jornada_id, papel_responsavel, titulo, vence_em, status (a_fazer, feito), origem | criada por `encaminhar_ao_trafego` | 0023 |
| `pedidos_cliente` | cliente_id, tipo (aprovar, fazer, ver, gravar, checklist), categoria (roteiro, video, imagem, documento, plano_acao, solicitacao, outro), titulo, descricao, url, status (aguardando, aprovado, ajuste_pedido, feito, ajuda, visto, gravado, nao_entendi; o código também usa publicado), comentario, detalhes jsonb, anexos, historico, equipe_resposta, equipe_visto_em, liberado_em, semana_plano, campos de roteiro (numero, tema, semana_gravacao, data_gravacao, data_publicacao, video_gravado_url, versao, versoes) | N:1 cliente | 0052, 0055, 0057, 0061, 0065, 0067 |
| `pedido_mensagens` | cliente_id, pedido_id (opcional desde 0067), autor (cliente, equipe), autor_nome, texto (até 3000), anexos jsonb, lida_equipe_em, lida_cliente_em | N:1 pedido | 0061, 0067 |
| `documentos_cliente` | cliente_id, titulo, descricao, pasta (padrão Geral), arquivo_path, arquivo_nome, mime, bytes, liberado_em, arquivado_em | N:1 cliente | 0066 |
| `arquivos` (documentos nomeados) | cliente_id ou lead_id, categoria (documento), titulo, caminho, nome, mime, bytes, uploaded_by, arquivado_em | | 0001, 0047 |
| `config` (chaves da área) | limiar_balde {S:14,U:14}, horario_atendimento {08:00,18:00}, papel_financeiro, checklist_publicacao, marca | | 0001, 0022, 0064 |
| `audit_log` | user_id, origem (usuario, cliente_link, cron, integracao), entidade, entidade_id, acao, antes, depois | gatilho `audit_trigger` em quase todas as tabelas acima | 0003 em diante |
| Buckets de Storage | `contratos` (15 MB, pdf/png/jpeg), `documentos` (20 MB), `documentos-portal` (50 MB, pdf, office, imagens, csv, txt, zip), `portal-anexos` (8 MB por arquivo no código) | privados | 0016, 0047, 0061, 0066 |

### 2.2 Enums principais

- `metodo_t`: pulso, prova, avulso.
- `cliente_status_t`: passagem, contrato_cobranca, aguardando_d0, onboarding, exame, plano, execucao, ritmo, reexame, pausado, encerrado.
- `jornada_status_t`: ativa, pausada, concluida, cancelada (no legado só `ativa` é usado; arquivar substitui os demais).
- `camada_t`: P, U, L, S, O. `exame_tipo_t`: comercial, completo, checkup, reexame. `acao_status_t`: a_fazer, em_andamento, feito, bloqueado.
- `papel_t`: admin, comercial, estrategia, performance (+ "cliente" como responsável de etapa ou ação).
- Tipos de reunião: kickoff, exame, plano, ritmo, checkup30, checkup60, reexame, gravacao, criativos, entrega_diagnostico, decisao_diagnostico, revisao_prova, outra.
- Tipos de análise: contexto, publico_oferta, canais, consistencia, padroes_mercado, conteudo, premissas, swot, porter, pestel, jornada, hipoteses, recomendacoes, limitacoes (concorrentes e matriz são ferramentas especiais sem linha em `analises`).

### 2.3 Máquinas de estado (como o legado faz)

| Entidade | Transições implementadas | Observação |
|---|---|---|
| Cliente (status) | passagem → contrato_cobranca (aceite da passagem) → onboarding (confirmar D0, aceito também a partir de passagem e aguardando_d0); cadastro direto nasce onboarding; cancelar plano → encerrado | Spec 10.10 prevê exame → plano → execucao → ritmo → reexame → (renovado → ritmo ou encerrado) e pausado (régua D+7). Nenhuma dessas transições existe no código; `aguardando_d0` nunca é gravado. |
| Jornada | d0 nulo → d0 preenchido (confirmar_d0 ou cadastro direto ou inclusão de avulso); arquivada | Status PROVA da spec 11.10 (diagnostico, sprint, gestao) não implementados. |
| Etapa (`jornada_etapas`) | livre entre a_fazer, em_andamento, aguardando_cliente, bloqueado, feito (feito grava concluida_em e responsavel_id); avulsos: enviar material → aguardando_cliente; aprovado → feito; ajuste → a_fazer e etapa anterior em_andamento | publicação de avulso só vai a feito com checklist completo |
| Contrato | rascunho → enviado (só a partir de rascunho) → assinado (exige data; aceito de rascunho/enviado/assinado) → vigente (no D0) | `vencendo` e `encerrado` nunca são gravados. Conferência: pronto_conferir → conferido; alterar valor/tipo/vigência/arquivo derruba a conferência; enviado/assinado exige conferido quando `exige_conferencia` |
| Lançamento | previsto, enviado, pago (com pago_em), pausado, cancelado, editáveis manualmente | `atrasado` é só situação exibida (calculada), nunca gravada pelo app |
| Exame | rascunho ↔ final (reabrir); comercial congelado após passagem | finalizar não exige 20 notas |
| Ciclo | planejado (antes do D0, 0038) → ativo → encerrado (novo ciclo) | SQL da 0038 não está no repositório |
| Plano de Tratamento | rascunho → apresentado (exige 1 ação) → aprovado; qualquer transição manual entre os 3 | |
| Ação | a_fazer, em_andamento, feito, bloqueado (exige motivo) | escala bloqueada pela regra do balde |
| Análise | rascunho ↔ final (final trava o conteúdo) | |
| Portão | a_testar → aprovado; a_testar/ajustar (falhas 0) → ajustar (falhas 1); ajustar (falhas ≥ 1) → parado e o anterior volta a ajustar; aprovar o anterior devolve o seguinte parado a a_testar | Regra do segundo não |
| Rodada de Aval | em_andamento → aprovada ou reprovada (no máximo 2 rodadas) | |
| Fechamento do mês | calculado → conferido → enviado → pago | recálculo só em calculado |
| Aprovação (avulso) | aguardando → aprovado ou ajuste_pedido | nova versão só sem outra aguardando |
| Reunião | marcada → realizada (ata obrigatória) ou cancelada (motivo); realizada → assinada (trava) → ata liberada/escondida no portal | |
| Pedido ao cliente | ver RN-206 | |
| Alerta/tarefa avulsa | aberto ↔ adiado (data futura + motivo); aberto → feito ou dispensado (motivo) | gerados se resolvem sozinhos quando a condição some |

### 2.4 Funções de banco com regra de negócio (a portar para casos de uso)

`decidir_passagem`, `confirmar_d0`, `iniciar_jornada`, `somar_dias_uteis`, `dias_uteis_entre`, `proximo_dia_util`, `cadastrar_cliente_direto`, `contrato_pronto_conferir`, `contrato_conferir`, `balde_situacao`, `regras_da_acao` (gatilho), `garantir_ciclo`, `criar_exame_seguinte`, `iniciar_novo_ciclo`, `bloquear_analise_final` (gatilho), `garantir_portoes`, `travar_criterio`, `registrar_tentativa_portao`, `criar_rodada_aval`, `fechar_rodada_aval`, `trava_de_producao` (gatilho), `bloquear_meta_aval` (gatilho), `bloquear_venda_fechada` (gatilho), `proteger_faixa_comissao` (gatilho), `avancar_fechamento`, `enviar_material`, `decidir_aprovacao`, `marcar_rodada_extra` (gatilho), `exigir_checklist_publicacao` (gatilho), `iniciar_pausa`, `encerrar_pausa`, `incluir_avulso_no_plano`, `adiar_alerta`, `concluir_alerta`, `gerar_alertas`, `agendar_rituais` (hoje retorna 0), `reunioes_travar_ata` (gatilho), `impedir_tirar_do_operacional` (gatilho), `encaminhar_ao_trafego` (Tráfego).

---

## 3. Requisitos

### 3.1 Cliente e jornadas

| ID | Tipo | Descrição | Origem | Observação |
|---|---|---|---|---|
| RF-114 | RF | Listar clientes do Operacional (não arquivados e com status fora de passagem, contrato_cobranca e aguardando_d0) com busca instantânea, filtros por método, etapa e risco e indicação de etapas atrasadas e próximos vencimentos. | Spec 10.1; `operacional/clientes/page.js`, `ListaClientes.js` | Legado limita 300 clientes; prever paginação. |
| RF-115 | RF | Exibir o painel `/operacional` com filtro de método (todos, PULSO, PROVA, Avulsos) e os indicadores: etapas atrasadas (exceto aguardando_cliente), que vencem hoje, nos próximos 7 dias, passagens novas, cobranças atrasadas, valor a receber em 7 dias, reuniões da semana, clientes por status e por método, top 6 clientes com mais etapas atrasadas e 6 clientes mais recentes. | Spec 10.1, 11.1; `operacional/page.js` | Divergência: spec pede colunas por etapa (Passagem até Reexame; Venda até Gestão na PROVA) e cartões de risco específicos (plano não aprovado > 2 d.u., boletim não enviado, vigência a vencer, Sprint > 30 h, crédito a vencer). Legado entrega painel agregado. Decidir. |
| RF-116 | RF | Avisar no painel os clientes em contrato_cobranca ou aguardando_d0 que já podem ter o D0 confirmado, com botão para quem tem nível completo. | `AvisoD0.js`, `lib/passagem/pendentesD0.js` | |
| RF-117 | RF | Exibir o Cliente 360 com cabeçalho (nome, responsável, e-mail, métodos, status, D0, etapas feitas/total e atrasadas), seletor de jornada quando houver mais de uma e navegação por cartões: Resumo, Dados e contrato, Tarefas e reuniões, Exame e análises (PULSO) ou Relatórios, Método (PROVA) ou Projeto (avulso), Portal do cliente, Tráfego, Anotações, Histórico. | Spec 10.2, 11.2; `clientes/[id]/page.js` | Abas visíveis dependem do método da jornada e do papel (RN-105, RN-106). |
| RF-118 | RF | Editar dados cadastrais do cliente (nome, razão social, documento, responsável, e-mail, telefone, WhatsApp do decisor, cidade, UF) e propagar a mudança de nome a leads vinculados (somente se o nome do lead era igual ao antigo) e ao cliente do Tráfego. | `clientes/[id]/actions.js#editarDadosDoCliente` | |
| RF-119 | RF | Cadastrar, editar e arquivar contatos adicionais do cliente (nome, cargo, telefone, WhatsApp, e-mail, observação). | `actions.js#salvarContatoDoCliente` | Tabela `contatos_cliente` sem migração no repo: extrair DDL do banco. |
| RF-120 | RF | Editar, a partir do Operacional, os dados comerciais do lead vinculado (telefone, WhatsApp, e-mail, Instagram, site, Google, YouTube, Facebook, TikTok, endereço, decisor, observações), propagando o WhatsApp do decisor a `clientes` e `passagens`. | `actions.js#editarDadosComerciais` | Interface com Comercial (tabela leads). |
| RF-121 | RF | Cadastrar diretamente cliente que já está na carteira (nome, produto com fluxo, D0 opcional, responsável, e-mail, WhatsApp), criando cliente, jornada e etapas do fluxo sem passagem, contrato ou pagamento. | 0062; `operacional/actions.js#cadastrarClienteDireto` | Fura a regra do D0 (RN-100) por decisão do dono. Útil para a migração. |
| RF-122 | RF | "Excluir" cliente: arquivar cliente, jornadas e passagens, pausar e arquivar o cliente do Tráfego e arquivar reuniões, com confirmação. | `operacional/actions.js#arquivarCliente` | Exclusão sempre lógica (RNF-040). |
| RF-123 | RF | Cancelar o plano do cliente informando motivo e confirmação: grava anotação "Plano cancelado...", cancela lançamentos previstos/enviados/atrasados, muda status para encerrado e arquiva o cliente. | `operacional/actions.js#cancelarPlanoDoCliente` | Spec prevê "não renovou + motivo" (RF-OP-04); legado só tem cancelamento. |
| RF-124 | RF | Aceitar ou devolver uma passagem (devolução com motivo) e arquivar passagem na fila compartilhada `/passagens`. | Spec 9.2, 9.3; `operacional/actions.js` | Interface com Comercial; `/operacional/passagens` redireciona para `/passagens`. |
| RF-125 | RF | Exibir o histórico do cliente como linha do tempo legível a partir da auditoria (quem, quando, o que mudou). | Spec 10.2; `HistoricoDoCliente.js`, `LinhaDoTempo.js` | |
| RF-126 | RF | Criar, fixar e arquivar anotações do cliente, visíveis no Operacional e no Tráfego. | 0053; `anotacao-actions.js` | |
| RF-127 | RF | Registrar acessos do cliente por plataforma (identificador, forma de acesso, nota) e mudar a situação (pendente, liberado, conferido, com problema), com texto de ajuda sobre acesso por parceiro/gerente. | Spec RF-OP-07; `actions.js#criarAcesso`, `lib/onboarding/acessos.js` | |
| RF-128 | RF | Preencher o formulário de onboarding (negócio, serviços e valores, horários, recepção, concorrentes citados, objetivos de 90 dias) e o formulário de público-alvo e posicionamento (4 perguntas de público + 4 de posicionamento; PROVA acrescenta "10 pessoas reais com nome"), mostrando andamento (feitos/total). | Spec RF-OP-08; 0017; `lib/onboarding/boasvindas.js`, `publico.js` | Campos fixos no código; spec pede configuráveis. |
| RF-129 | RF | Gerar textos para copiar: boas-vindas completa e curta, nome do grupo "[Cliente] · Presencia", mensagem do formulário de público com perguntas numeradas e data limite. | Spec RF-OP-06; `boasvindas.js`, `publico.js`, `MensagemInicialD0.js` | O sistema nunca envia mensagens. |
| RF-130 | RF | Encaminhar o cliente ao Tráfego a partir da jornada (botão visível só quando o produto inclui tráfego). | Spec RF-OP-17; `trafego-actions.js`, 0023 | Interface com Tráfego (ver RN-113). |
| RN-099 | RN | Status do cliente segue as transições da seção 2.3: aceite da passagem leva passagem → contrato_cobranca; confirmar D0 leva {passagem, contrato_cobranca, aguardando_d0} → onboarding; cancelamento → encerrado; cadastro direto nasce em onboarding. | 0012, 0015, 0062 | Divergência grave com spec 10.10 (exame, plano, execucao, ritmo, reexame, pausado, renovado). Decidir se o novo sistema deriva status das etapas/ciclo ou mantém manual. |
| RN-100 | RN | D0 só é confirmado com contrato da jornada não arquivado, com `assinatura_em` e status assinado ou vigente, e com pelo menos um lançamento pago com `pago_em`. Exceção: produto prova_diagnostico dispensa contrato. Mensagens: "Falta o contrato assinado para confirmar o D0." e "Falta o 1º pagamento confirmado para confirmar o D0.". | Spec 10.10; 0015 `confirmar_d0` | Spec: "Nada começa sem contrato assinado e pagamento confirmado." |
| RN-101 | RN | Data do D0 = maior entre a data de assinatura e a data do primeiro pagamento (sem contrato, a data do primeiro pagamento). | 0015 | |
| RN-102 | RN | Confirmar D0 é tentado automaticamente ao marcar contrato assinado, registrar 1º pagamento ou marcar lançamento pago; erros "Falta o", "já foi confirmado" e falta de papel são silenciados. Confirmar duas vezes é recusado ("O D0 desta jornada já foi confirmado."). | `clientes/[id]/actions.js#tentarD0` | |
| RN-103 | RN | Ao confirmar D0: instancia as etapas do fluxo (RN-180), contrato vai a vigente com vigencia_inicio = D0 e vigencia_fim = D0 + 3 meses (se vazios) e garantia_execucao_ate = D0 + 30 dias; ciclo planejado vira ativo com datas D0 a D0 + 90. | 0015, 0038 | Vigência padrão de 3 meses não está na spec. SQL da 0038 não versionado. |
| RN-104 | RN | Confirmar D0 é permitido a Admin, Estratégia e Comercial; mas a instanciação interna exige Admin ou Estratégia, então o Comercial recebe erro silenciado e a Estratégia confirma depois pelo botão. | 0044; comentário em `tentarD0` | Bug latente no legado: no novo sistema decidir explicitamente quem confirma D0. |
| RN-105 | RN | Comercial (sem Admin ou Estratégia) só vê cliente com status passagem, contrato_cobranca ou aguardando_d0, jornadas com d0 nulo, e suas passagens, contratos, lançamentos e documentos até o D0; no Cliente 360 vê só Entrega, Contrato e Documentos. | 0046; `clientes/[id]/page.js` | |
| RN-106 | RN | Performance tem leitura no Operacional e nunca vê contrato, valores, lançamentos, vendas ou comissão. | 0015, 0021, 0046; `lib/auth/papeis.js` | |
| RN-107 | RN | Um usuário com `clientes_liberados` preenchido só enxerga esses clientes (Admin vê todos); `telas_ocultas` esconde telas (nunca libera além do papel). | 0075 | |
| RN-108 | RN | Cliente é único por documento (só dígitos, 11 ou 14) ou e-mail (minúsculas); um cliente existente recebe nova jornada e acumula o método em `metodos`. | Spec RN-PAS-2; 0012 `enviar_passagem` | Interface com Comercial. |
| RN-109 | RN | Acessos nunca guardam senha: identificador, forma de acesso e nota são recusados se casarem com "senha/password/passwd/pwd/pass" seguido de separador opcional e 3 ou mais caracteres, "minha senha" ou "senha do/da/de". Mensagem orienta acesso por parceiro, gerente ou convidado. | Spec RF-OP-07; `lib/onboarding/acessos.js` | |
| RN-110 | RN | Situação de acesso liberado grava liberado_em = hoje; conferido grava conferido_em = hoje e conferido_por = usuário. Admin e Estratégia criam; Admin, Estratégia e Performance atualizam. | 0015; `actions.js#atualizarAcesso` | |
| RN-111 | RN | Data limite do formulário e dos acessos = D0 + 3 d.u. | Spec 10.4; `boasvindas.js` | |
| RN-112 | RN | Edição de dados do cliente exige nome com 2 ou mais caracteres, UF com 2 letras e e-mail no formato x@y.z; contato adicional exige nome com 2 ou mais caracteres e ao menos telefone, WhatsApp ou e-mail. | `actions.js` | |
| RN-113 | RN | Encaminhar ao Tráfego exige jornada PULSO ou PROVA, produto com `config.inclui_trafego = true` (tracao, escala, prova_sprint, prova_gestao), cliente ainda não encaminhado e, na PROVA, portão V aprovado; cria `trafego_clientes` com dados do onboarding e resumo (Exame: pontos por camada e total só com 20 notas; PROVA: Placar e status dos portões) e a tarefa "Conferir acessos e pixel" para Performance em 1 d.u. | Spec RF-OP-17; 0023 | Spec usa `plano.inclui_trafego`; legado usa `produtos.config`. Spec também prevê gerar link seguro e notificar; verificar com o agente de Tráfego. |
| RN-114 | RN | Passagem devolvida exige motivo com 3 ou mais caracteres e gera alerta ao vendedor; só Estratégia e Admin aceitam ou devolvem. | Spec RN-PAS-4; 0012 | Interface Comercial. |

### 3.2 PULSO

| ID | Tipo | Descrição | Origem | Observação |
|---|---|---|---|---|
| RF-131 | RF | Registrar o Exame de Pulso completo: nota 0 a 5 (ou vazia) e observação por critério nos 20 critérios, salvar tudo ou só um pilar, 1 ponto positivo e 2 oportunidades, finalizar e reabrir. | Spec RF-OP-09, 24.1; `exame-actions.js#salvarExame`, `lib/pulso/criterios.js` | Print por critério existe no schema (`print_id`), uso no Operacional a confirmar. |
| RF-132 | RF | Registrar o cliente oculto (horário do contato e da 1ª resposta em horário de Brasília, acolheu, perguntou, ofereceu 2 horários, houve follow-up, nota) e os dados das contas (texto da Performance). | Spec RF-OP-09; 0018 `exame_extras` | Spec pede campo estruturado de importação de números para L3/L4; legado é texto livre. |
| RF-133 | RF | Exibir o resultado do exame: pontos por camada /20, total /100, faixa com texto, barra com marcas em 39/69/89, semáforo da ordem de conserto e leitura automática em linguagem PULSO. | Spec RF-OP-09, RF-OP-15; `lib/pulso/exame.js`, `ExamePlano.js` | |
| RF-134 | RF | Abrir check-up ou reexame a partir do último exame finalizado e exibir comparativo (antes, depois e delta por camada e no total) com o exame anterior. | Spec RF-OP-10, RF-OP-11; `criar_exame_seguinte`, `comparativo()` | |
| RF-135 | RF | Exibir gráfico de linha do Índice PULSO total e por camada ao longo dos exames. | Spec RF-OP-12 | Não encontrado no legado. Decidir se entra. |
| RF-136 | RF | Abrir o ciclo de 90 dias, ajustar datas de início e fim, ver progresso (dia X de 90, percentual, fase) e marcos D30, D60 e D90 com registro de resultado (passou, não passou, pendente). | Spec RF-OP-13, RF-OP-16; `exame-actions.js#abrirCiclo`, `ajustarCiclo`, `registrarMarcoCiclo` | |
| RF-137 | RF | Iniciar novo ciclo após o reexame finalizado, registrando se o case do ciclo foi autorizado. | Spec RF-OP-11; `iniciar_novo_ciclo` | Conversa de renovação e resultado (renovou, upgrade, não renovou) não existem. |
| RF-138 | RF | Montar o Plano de Tratamento do ciclo: adicionar, editar, mudar situação, arquivar ações (título, descrição, camada, mês, tipo, responsável, prazo, evidência, motivo de bloqueio); listar ordenado; mudar status do plano e registrar resumo. | Spec RF-OP-14; `exame-actions.js` | `depende_de` existe no schema sem uso na tela. |
| RF-139 | RF | Guardar cada edição de texto da ação no histórico e permitir que o Admin restaure uma versão anterior. | `exame-actions.js#editarAcao`, `restaurarAcao` | Depende de `audit_log.antes`. |
| RF-140 | RF | Exibir o painel "Ordem de conserto" (S → U → O → P → L) com nota e semáforo e o cartão BOOM da regra do balde quando a escala está bloqueada. | Spec RF-OP-15; `ExamePlano.js` | |
| RF-141 | RF | Enviar as ações do Plano ao portal como tarefas do cliente (uma solicitação por ação, com descrição, prazo e conversa), sem duplicar ao repetir (atualiza as já enviadas). | `pedido-actions.js#enviarPlanoComoTarefas` | Interface com Portal. |
| RF-142 | RF | Preencher as 16 ferramentas de análise (14 formulários + Concorrentes + Matriz), com versões por ferramenta, salvar, finalizar, reabrir e abrir nova versão copiando a anterior. | Spec 10.7, 24.5; `analises-actions.js`, `lib/analises/ferramentas.js` | Spec pede validação Zod do conteúdo; legado valida só tipos de campo. |
| RF-143 | RF | Cadastrar concorrentes (nome, tipo, Instagram, site, Google, cidade, posicionamento, anúncios ativos, biblioteca de anúncios, observações), registrar coletas datadas (seguidores, reels lidos, mediana de views, posts por semana, nota e avaliações do Google) e arquivar. | Spec 10.7 item 5; `analises-actions.js` | Spec RN-AN-5 (prints anexados por concorrente) não implementado. |
| RF-144 | RF | Transformar uma recomendação (ferramenta 15) em ação do Plano com um clique. | Spec RN-AN-4; `virarAcaoDoPlano` | |
| RF-145 | RF | Gerar, a partir das análises, o PDF "Auditoria e Estratégia de Presença Digital" e os PDFs do Exame, Check-up e Plano. | Spec RN-AN-6, 15 | Fora do escopo (agente de PDFs); registrar dependência dos dados. |
| RN-115 | RN | Índice PULSO = 5 camadas × 4 critérios × nota 0 a 5. Camada completa só com as 4 notas; total /100 só existe com as 5 camadas completas, senão o exame é "parcial" e o total é nulo. | Spec 3.1, RF-OP-09; `lib/pulso/calculos.js` | |
| RN-116 | RN | Faixas: 0 a 39 Ritmo baixo ("Vazamentos graves. O plano começa por estabilizar."); 40 a 69 Ritmo irregular ("A base existe, falta constância."); 70 a 89 Ritmo forte ("Hora de acelerar alcance e órbita."); 90 a 100 Ritmo de referência ("Vira case e prova para o comercial."). | Spec 24.1; `calculos.js` | |
| RN-117 | RN | Leitura automática: só com as 5 camadas medidas; aponta as 2 camadas mais baixas (empate pela ordem do balde), a ordem de conserto (camadas abaixo do limiar, na ordem S, U, O, P, L) e o aviso "Primeiro tape os furos..." quando S ou U estão abaixo do limiar; sem camadas completas, lista o que falta. | Spec RF-OP-09; `exame.js#leituraAutomatica` | |
| RN-118 | RN | Limiar do balde vem de `config.limiar_balde` (padrão S = 14 e U = 14, de 20). | 0001; `balde_situacao` | |
| RN-119 | RN | Escala liberada só quando o último exame não comercial (maior número) tem as 4 notas de S e as 4 de U e S ≥ limiar_S e U ≥ limiar_U; sem exame, bloqueia ("sem_exame"). | Spec RF-OP-15; 0018 `balde_situacao` | |
| RN-120 | RN | Ação de tipo escala não pode ir a em_andamento ou feito sem liberação do balde; erro "Primeiro tape os furos: S e U ainda não estão no verde.". Exceção: `excecao_justificativa`, que só o Admin pode gravar. | Spec RF-OP-15; 0018 `regras_da_acao` | Spec fala em "camada L, tipo escala"; legado bloqueia qualquer camada com tipo escala. |
| RN-121 | RN | Plano de Tratamento aceita no máximo 9 ações não arquivadas (vale também ao desarquivar). Erro "O Plano de Tratamento aceita no máximo 9 ações.". | Spec RF-OP-14; 0018 | |
| RN-122 | RN | `ordem_balde` = posição da camada em [S, U, O, P, L] (1 a 5), calculada pelo banco; ações ordenadas por mês, depois ordem_balde, depois criação. | Spec RF-OP-15; 0018; `exame.js#ordenarAcoes` | |
| RN-123 | RN | Ação de tipo entrega_cliente exige prazo; título com 3 ou mais caracteres; mês 1 a 3; status bloqueado exige motivo; status feito grava concluida_em (sair de feito limpa). | Spec RF-OP-14; `exame-actions.js`, 0018 | Spec amarra prazo a "responsável cliente", legado ao tipo. |
| RN-124 | RN | Plano só vai a apresentado com pelo menos 1 ação; apresentado grava apresentado_em; aprovado grava aprovado_em. | `exame-actions.js#mudarPlano` | Spec: reunião de 60 min até D10, cliente aprova em 2 d.u., ligação em 48 h; legado só via etapas e alertas genéricos. |
| RN-125 | RN | Exame #1 (comercial, P e U) fica congelado após a passagem: notas, pontos e extras não podem ser inseridos, alterados ou apagados. Exame #2 (completo) nasce na passagem copiando notas e observações de P e U do #1. | Spec RN-PAS-3; 0004, 0012 | Interface com Comercial. |
| RN-126 | RN | Check-up e reexame: só tipos checkup e reexame; recusa se houver exame não comercial em rascunho ("Finalize o exame em andamento antes de abrir outro.") ou se o anterior não estiver final; novo exame recebe número + 1, as notas do anterior sem observações e o ciclo ativo. | Spec RF-OP-10; 0018 `criar_exame_seguinte` | |
| RN-127 | RN | Ciclo: só jornada PULSO; ciclo 1 vai de D0 a D0 + 90 e nasce com Plano v1; exames completos sem ciclo são vinculados; antes do D0 o ciclo nasce planejado (0038). | Spec RF-OP-13; 0018 `garantir_ciclo`, 0038 | No repo `garantir_ciclo` ainda recusa sem D0 ("O D0 ainda não foi confirmado."): a versão de produção difere do arquivo. Extrair do banco. |
| RN-128 | RN | Novo ciclo exige reexame final vinculado ao ciclo ativo; encerra o ciclo com indice_final = soma das notas do reexame e case_autorizado; novo ciclo começa hoje, termina em hoje + 90, indice_inicial = indice_final, com Plano v1. | Spec RF-OP-11; 0018 `iniciar_novo_ciclo` | Soma das notas mesmo se o reexame estiver incompleto. |
| RN-129 | RN | Progresso do ciclo: dia = hoje menos início, limitado a 0 e 90; percentual = dia/90; fase: dia ≤ 0 "Semana 0 · Exame", ≤ 30 "Mês 1 · Estabilizar", ≤ 60 "Mês 2 · Ritmar", acima "Mês 3 · Acelerar"; marcos em início + 30, + 60 e + 90 dias corridos. | Spec RF-OP-13, RF-OP-16; `exame.js#progressoDoCiclo` | Marcos fixos D15 (Código de Presença) e campanhas 5 d.u. ficam nas etapas do fluxo. |
| RN-130 | RN | Marco do ciclo com resultado "passou" conclui a etapa correspondente (checkup_d30, checkup_d60, reexame_d90); "pendente" remove o registro. | `exame-actions.js#registrarMarcoCiclo` | |
| RN-131 | RN | SLA do cliente oculto = minutos entre contato e 1ª resposta (nulo se faltar horário ou se der negativo); exibido como "X min" abaixo de 60, senão "H h M min". | Spec RF-OP-09; `exame.js#slaEmMinutos` | Spec 24.1 S1: bom até 5 min, ruim acima de 2 h (o legado não sugere nota automática). |
| RN-132 | RN | Custo por batimento = (verba semanal + mensalidade × 12 ÷ 52) ÷ batimentos, arredondado a 2 casas; sem batimentos, nulo. | Spec 3.1; `calculos.js#custoPorBatimento` | Calculado no Tráfego/boletim (`custo_por_batimento_cliente`). |
| RN-133 | RN | Finalizar o exame grava status final, realizado_em = hoje e responsável; não exige as 20 notas. Só Admin e Estratégia editam exames não comerciais. | `exame-actions.js`, 0018 | Spec diz "camadas sem todas as notas não fecham o total"; avaliar bloquear finalizar incompleto. |
| RN-134 | RN | Análise final não aceita alteração de conteúdo ("Análise final: reabra ou abra uma nova versão para alterar."); cada (cliente, ferramenta, versão) é único; ao salvar, vincula o ciclo ativo; nova versão copia o conteúdo da última e começa em rascunho. | Spec RN-AN-1; 0019 | |
| RN-135 | RN | Todo item que afirma algo carrega certeza ∈ {a_testar, apoiada, parcial, refutada} (padrão a_testar). Limites de itens: canais 10, consistência 12, padrões 10, conteúdo 15, premissas 12, Porter 5, jornada 5, hipóteses 10, recomendações 8, limitações 10. | Spec RN-AN-2, 24.5; `ferramentas.js` | Linhas vazias ou só com valor padrão de select são descartadas. |
| RN-136 | RN | Cálculos das análises: mediana (média dos dois centrais com 1 casa quando par); Pareto top 3 = soma das 3 maiores views ÷ total × 100 (1 casa); % da base = mediana de views ÷ seguidores × 100 (1 casa); matriz x = log10(seguidores), y = mediana de views, só com os dois números. | Spec RN-AN-3; `ferramentas.js` | |
| RN-137 | RN | Virar ação exige camada e mês sugerido na recomendação, ciclo ativo e plano no ciclo (usa a versão mais recente); a ação nasce tipo correcao, responsável estrategia, com origem_analise_id; recusa duplicata (mesma análise e mesmo título). | Spec RN-AN-4; `analises-actions.js` | Sujeita ao limite de 9 ações. |
| RN-138 | RN | Coleta de concorrente: data obrigatória, números ≥ 0, nota do Google 0 a 5; números em formato pt-BR (ponto de milhar, vírgula decimal). | 0019; `analises-actions.js` | |

### 3.3 PROVA

| ID | Tipo | Descrição | Origem | Observação |
|---|---|---|---|---|
| RF-146 | RF | Exibir o painel dos 5 portões com status, evidência, critério travado, ferramentas de cada portão, lista de verificação do critério, Placar PROVA (aprovados/5) e próximo portão. | Spec 11.4, 11.5, 24.11; `ProvaOperacional.js`, `lib/prova/portoes.js` | |
| RF-147 | RF | Preencher as ferramentas: Ficha do Público (7 campos + 10 nomes), Conversas (até 10), Mapa de Dores (até 15: frase, vezes, dor/desejo, sem sugestão), Promessa e formato (fórmula montada), Teste dos 5 segundos (5 pessoas), Preço e garantia, Banco de Provas (até 12). | Spec 11.4; `FERRAMENTAS_PORTAO` | |
| RF-148 | RF | Escrever e travar o critério de passagem dos portões P, R, O e V antes do teste. | Spec 11.4; `travar_criterio` | |
| RF-149 | RF | Registrar tentativa de portão (passou ou não passou), com variável alterada e evidência, exibindo o aviso retornado. | Spec 11.5; `registrar_tentativa_portao` | |
| RF-150 | RF | Abrir rodada do Teste de Aval (modelo, público, número da meta, verba, dia do anúncio, confirmação de verba extra na 2ª), lançar números diários (verba, cliques, checkouts, vendas, reembolsos) e fechar com sins pagos, verba gasta e decisão. | Spec 11.4 Portão A; `portoes-actions.js` | Spec diz que Performance estima e lê junto; no legado só Admin/Estratégia gravam aval_dias (Tráfego lança "números do Aval" em outra tela, verificar). |
| RF-151 | RF | Exibir o calendário e a fase do Aval (antes, aprendizado, público certo, parcial, final) e gerar o texto para o grupo com meta, resultado, custo por sim e decisão (1º não, 2º não, aprovado). | Spec 11.4, 11.5; `calendarioDoAval`, `textoDoGrupoAval` | |
| RF-152 | RF | Editar o roteiro do VSL em 7 blocos (com tempo, o que dizer e cuidado) e mostrar as 3 dores mais repetidas e a promessa como apoio; checklist de produção com 12 itens (roteiro, revisão, gravação, página final, checkout, pixel, teste de compra, 5 automações) e as 8 seções da página. | Spec 11.6; `VSL_BLOCOS`, `ITENS_PRODUCAO` | Spec: editor "puxa automaticamente" dores, promessa e provas; legado mostra como apoio. |
| RF-153 | RF | Configurar a Gestão (R$ 1.500 + 20% ou R$ 750 + 30%, data de início), exibir Trilho de 3 faixas e checklist dos primeiros 30 dias (Ligar, Ler, Ajustar, Firmar). | Spec 11.7; `gestao-actions.js#iniciarGestao`, `GESTAO_SEMANAS` | Percentuais do trilho fixos no código; spec pede editáveis. |
| RF-154 | RF | Registrar vendas do cliente (data, produto, valor bruto, origem, plataforma, situação, data de reembolso, observação), marcar reembolso ou chargeback e arquivar venda. | Spec 14.6; `gestao-actions.js` | Cliente também lança pelo portal (outro agente). |
| RF-155 | RF | Calcular o fechamento do mês (competência, verba de anúncio, taxas), exibir alertas, avançar o status e gerar o demonstrativo em texto. | Spec RF-FIN-B1, 15.5; `calcularFechamento`, `avancarFechamento`, `demonstrativoEmTexto` | PDF do demonstrativo é do agente de PDFs. |
| RF-156 | RF | Sugerir mudança de faixa de comissão com base nos 2 últimos fechamentos e permitir que o Admin aplique. | Spec 11.7; `sugestaoDeFaixa`, `aplicarFaixaSugerida` | |
| RF-157 | RF | Registrar a entrega do Diagnóstico (gera crédito de R$ 497), mostrar contador e aplicar o crédito no Sprint ou cancelá-lo. | Spec 11.8; `registrarEntregaDiagnostico`, `resolverCredito` | |
| RN-139 | RN | Portões são únicos por cliente (P, R, O, V, A) e criados sob demanda em a_testar. | 0020 `garantir_portoes` | Divergência: spec trata portões por jornada (Diagnóstico revisado no Sprint, Revisão PROVA a cada 90 dias). Decidir modelagem. |
| RN-140 | RN | Ordem P → R → O → V → A; registrar tentativa de um portão exige o anterior aprovado ("Pular portão é bloqueado: aprove o portão X antes."); portão já aprovado não aceita tentativa. | Spec 24.11; 0020 | |
| RN-141 | RN | Critério de P, R, O e V deve ter 10 ou mais caracteres e, uma vez travado, não muda ("O critério está travado..."); o critério do portão A é a meta do Aval. Tentativa sem critério travado é recusada. | Spec 11.4; 0020 | |
| RN-142 | RN | Regra do segundo não (P a V): passou → aprovado com evidência obrigatória; 1º não (falhas 0) → ajustar, falhas = 1; não com falhas ≥ 1 → parado, falhas + 1, e o portão anterior volta a ajustar (falhas ≥ 1); nova tentativa com falhas ≥ 1 exige variável em {publico, dor, promessa, preco, gancho}. Aviso: "Dois nãos seguidos são um aviso, não falta de verba.". | Spec 11.5; 0020 | |
| RN-143 | RN | Portão parado (exceto P) recusa tentativa até o anterior ser refeito; ao aprovar um portão, o seguinte que estava parado volta a a_testar com falhas 0. | 0020 | Portão P parado pode ser testado de novo (não há anterior). |
| RN-144 | RN | Lista de verificação para aprovar (o app recusa sem ela): P: 10 nomes; R: ≥ 5 conversas com nome e ao menos uma dor com vezes ≥ 5 e "sem sugestão = sim"; O: promessa com público, resultado, prazo, mecanismo, sacrifício e formato + teste dos 5 s com ≥ 5 linhas e ≥ 4 acertos; V: preço > 0, "caro mas pagaria" ≥ 3, ≥ 1 prova descrita, garantia preenchida e segura, data da aprovação do cliente. | Spec 11.4; `criteriosDoPortao` | A checagem está só no app, não no banco: mover para o domínio. |
| RN-145 | RN | Garantia segura: não pode conter faturament, faturar, enriquec, "ganhar R$", "renda garantida", cura, curar, emagrec, "resultado de/em saúde". | Spec 11.4 Portão V; `garantiaSegura` | |
| RN-146 | RN | Placar PROVA = quantidade de portões com status aprovado (0 a 5); próximo portão = primeiro não aprovado na ordem. | Spec 11.5; `placar`, `proximoPortao` | |
| RN-147 | RN | Abrir rodada de Aval exige P, R, O e V aprovados, modelo válido, meta com 15 ou mais caracteres, número da meta > 0 e verba > 0; recusa se houver rodada em andamento, se A já foi aprovado ou se já houve 2 rodadas; a 2ª rodada exige confirmação por escrito da verba extra (5 ou mais caracteres). | Spec 11.5; 0020 `criar_rodada_aval` | |
| RN-148 | RN | Meta do Aval é montada como "Pelo menos N pessoas de [público] vão [pagar / entrar na lista / aplicar] em 5 dias, com R$ V de verba." e fica travada: modelo, meta, número, verba e início do anúncio não mudam (mudar exige nova rodada). Metas típicas: pré-venda 3, lista de espera 30, aplicação 5. | Spec 11.4; `metaDoAval`, `bloquear_meta_aval` | |
| RN-149 | RN | Fechar a rodada só a partir de anuncio_inicio + 3 d.u. (D7): "Nunca julgue o teste antes do D7...". Passou se sins pagos ≥ meta; registra tentativa do portão A; aprovado ou falhas + 1 (1 → ajustar, 2 → parado). Custo por sim = verba ÷ sins (2 casas; nulo sem sins). | Spec 11.4; 0020 `fechar_rodada_aval` | |
| RN-150 | RN | Calendário do Aval a partir do dia do anúncio (D4), em d.u.: D4 e D5 aprendizado, D6 público certo, D7 leitura parcial, D8 leitura final. | Spec 11.4; `calendarioDoAval` | |
| RN-151 | RN | Trava de produção: itens gravacao_vsl, pagina_final e checkout só podem ser marcados feitos com o portão A aprovado. | Spec 11.5; 0020 `trava_de_producao` | |
| RN-152 | RN | Gestão: mensalidade 1500 com faixa 0,20 ou 750 com 0,30; só o Admin muda a faixa de comissão. | Spec 11.7, 24.12; 0021 | |
| RN-153 | RN | Sugestão de faixa: considera os 2 últimos fechamentos com lucro informado e meses consecutivos; de 20% para 30% se lucro > R$ 3.000 nos dois; de 30% para 20% se lucro < R$ 1.500 nos dois; a decisão é do Admin. | Spec 11.7; `sugestaoDeFaixa` | |
| RN-154 | RN | Fechamento: entram vendas sem fechamento, não arquivadas e com data ≤ fim do mês; venda paga entra só quando o corte > data + 7 dias corridos; reembolso até data + 7 reduz a venda líquida; reembolso depois do 7º dia não reduz (alerta "confirmar com o contador"); vendas na janela ficam para o próximo fechamento. | Spec 11.8; `lib/prova/comissao.js#fecharMes` | |
| RN-155 | RN | Contas em centavos: líquidas = brutas − reembolsos; comissão = arredondar(líquidas × faixa); total = mensalidade + comissão; lucro do cliente = líquidas − verba − taxas − total (só com verba e taxas). O banco confere as três igualdades. | Spec 11.8; 0021 checks | |
| RN-156 | RN | Alertas do fechamento: reembolso > 10% das brutas; verba > R$ 5.000 (rever mensalidade); vendas com reembolso tardio; vendas ainda na janela. | Spec 11.7, 11.8; `fecharMes` | |
| RN-157 | RN | Fechamento é único por cliente e competência (dia 1); recalcular só em calculado (solta as vendas e refaz); exige Gestão configurada. Status calculado → conferido → enviado → pago; ao ir a enviado cria lançamentos gestao (mensalidade) e comissao (se > 0) com vencimento no dia 10 do mês seguinte e status enviado; ao ir a pago marca esses lançamentos pagos. | Spec 11.8; 0021 `avancar_fechamento` | Prazo de cálculo (dia 5) só informativo. |
| RN-158 | RN | Venda vinculada a fechamento que já saiu de calculado não muda valor, data, situação, reembolso nem arquivamento. Venda não paga exige reembolso_em ≥ data_venda. | 0021 | |
| RN-159 | RN | Crédito do Diagnóstico: R$ 497, vence em entrega + 14 dias corridos, um por cliente (não cancelado); estados ativo, vence_em_breve (≤ 3 dias) e vencido; Sprint com crédito = R$ 2.403; aplicar = pago hoje; cancelar = "Crédito vencido sem Sprint". | Spec 11.8, 24.12; `gestao-actions.js`, `creditoDoDiagnostico` | Spec diz abatimento automático; legado é manual. |
| RN-160 | RN | Permissões PROVA: `prova_gestao` e `prova_fechamento_mes` só Admin e Comercial; vendas Admin, Comercial e Estratégia; portões, aval e produção gravam Admin e Estratégia; leitura de portões por quem lê o Comercial. | 0020, 0021 | Spec 11.8: financeiro sempre com o Comercial. |
| RN-161 | RN | Status da jornada PROVA (diagnostico: venda → aguardando_pagamento → d0 → em_entrega → entregue → decisao_14d → fechou_sprint ou encerrado_sem_sprint; sprint: ... → parado_credito_60d; gestao: contrato → campanhas_no_ar → ritmo → revisao_90d → renovado ou encerrado). | Spec 11.10 | Não implementado no legado. Também faltam: crédito de 60 dias após 2º não, 2ª parcela do Sprint no D10, alerta "Sprint acima de 30 h", pausa de relógio por atraso do cliente na PROVA (função existe, sem tela). |
| RN-162 | RN | Textos-guia: Performance e Estratégia não falam de valores no grupo ("O Comercial te chama no privado hoje."). | Spec 11.8; `TEXTO_GUIA_VALORES` | |

### 3.4 Avulsos (Site e Landing)

| ID | Tipo | Descrição | Origem | Observação |
|---|---|---|---|---|
| RF-158 | RF | Exibir o quadro `/operacional/projetos` com as colunas Reunião, Briefing, Protótipo, Aprovação, Desenvolvimento, Revisão final, Publicado e a lista de projetos aguardando D0. | Spec 12.5; `operacional/projetos/page.js`, `lib/avulsos/projeto.js` | |
| RF-159 | RF | Preencher na jornada avulsa: Briefing (objetivo, público, serviços, referências, escopo, domínio, cores e tom), Materiais (até 20: tipo, descrição, link, recebido) e Entrega (endereço publicado, painel, treino em, suporte até, observações). | Spec 12.5; `FERRAMENTAS_AVULSO`, `salvarDadosJornada` | Spec pede briefing configurável. |
| RF-160 | RF | Registrar nova versão de protótipo ou versão final (link e nota) e gerar a mensagem de aprovação para copiar, com prazo de resposta. | Spec 12.4, 14.7; `enviar_material`, `mensagemDeAprovacao` | Aprovação pelo link do portal é do agente de Portal (`portal_decidir_aprovacao`). |
| RF-161 | RF | Registrar manualmente a resposta do cliente (aprovado ou ajuste pedido) com comentário e evidência. | Spec 12.4; `decidir_aprovacao` | |
| RF-162 | RF | Marcar itens do checklist de publicação (lista editável pelo Admin em Configurações) e concluir a publicação. | Spec 12.4; `salvarChecklistPublicacao`, `concluirPublicacao`, `config/actions.js#salvarChecklist` | |
| RF-163 | RF | Pausar e retomar o prazo da jornada por atraso do cliente, informando motivo e datas. | Spec 11.3, 12.4; `iniciarPausa`, `encerrarPausa` | Tela só no Projeto avulso. |
| RF-164 | RF | Incluir Site ou Landing em uma jornada de plano (PULSO ou PROVA) como jornada avulsa vinculada, sem cobrança. | Spec 12.2; `incluir_avulso_no_plano` | |
| RN-163 | RN | Coluna do projeto = primeira etapa não feita (por ordem): reuniao → Reunião; briefing → Briefing; estrutura e prototipo → Protótipo; aprovacao_prototipo → Aprovação; desenvolvimento → Desenvolvimento; revisao_final → Revisão final; publicacao e pos_entrega → Publicado. Tudo feito = Publicado e concluído. | `colunaDoProjeto` | |
| RN-164 | RN | Nova versão: só jornada avulsa, etapa aprovacao_prototipo ou revisao_final, link com 4 ou mais caracteres, sem versão aguardando e sem versão já aprovada; versão = maior + 1; a etapa vai a aguardando_cliente. A partir da versão 4 é rodada extra (v1 + 2 ajustes incluídos). | Spec 12.4; 0022 | |
| RN-165 | RN | Decisão: só versão aguardando; manual exige evidência (print ou ata) com 3 ou mais caracteres; ajuste exige comentário com 3 ou mais caracteres; aprovado → etapa feito; ajuste → etapa volta a a_fazer e a anterior (prototipo ou desenvolvimento) vai a em_andamento. | Spec 12.4; 0022 | |
| RN-166 | RN | Cliente sem responder: lembrete com ≥ 2 d.u. e "ligue para o cliente" com ≥ 5 d.u. desde o envio; prazo de resposta = envio + 2 d.u. | Spec 16.5; `respostaDoCliente`, `gerar_alertas` | Spec 16.5 também pede "etapa parada há mais de 3 d.u." e "entrega D-2": não implementados. |
| RN-167 | RN | A etapa publicacao de jornada avulsa só vai a feito com todos os itens de `config.checklist_publicacao` marcados (padrão: domínio, SSL, WhatsApp no topo, serviços e endereço, formulário testado, pixel e analytics, velocidade no celular); erro lista os que faltam. | Spec 12.4; 0022 `exigir_checklist_publicacao` | |
| RN-168 | RN | Pausa: motivo com 3 ou mais caracteres, uma pausa aberta por jornada; ao encerrar (fim ≥ início), n = d.u. entre início e fim, e todas as etapas não feitas com prazo andam n d.u.; n fica registrado. | Spec 11.3, 12.4; 0022 | |
| RN-169 | RN | Incluir avulso no plano: produto site ou landing, pai PULSO ou PROVA não arquivado, sem o mesmo produto já incluído; D0 = hoje; nenhum lançamento financeiro é criado. | Spec 12.2, 12.6; 0022 | Spec 12.6: item incluso "valor zero e vínculo com o plano"; legado não cria lançamento algum. |
| RN-170 | RN | Fluxo semente Landing/Site (d.u. salvo indicado): reunião D1; briefing (cliente) D3; estrutura D5 / D7; protótipo D6 / D9; aprovação do protótipo (cliente) +2 após a anterior; desenvolvimento +3 / +7; revisão final (cliente) +2; publicação +1; pós-entrega +15 dias corridos. | Spec 12.4; 0014 | |

### 3.5 Financeiro do cliente

| ID | Tipo | Descrição | Origem | Observação |
|---|---|---|---|---|
| RF-165 | RF | Cadastrar e editar contrato por jornada (tipo mensal, trimestral ou único, valor, vigência início e fim, renovação automática, observações) e marcar enviado e assinado (com data). | Spec RF-OP-01; `clientes/[id]/actions.js`, `ContratoPainel.js` | Cláusulas de régua editáveis por contrato existem no schema (`regua`) sem tela. |
| RF-166 | RF | Anexar o PDF ou imagem do contrato assinado (até 15 MB) em armazenamento privado e abri-lo por URL assinada de 120 segundos. | Spec RF-OP-01; `anexarContrato` | |
| RF-167 | RF | Fazer a dupla conferência do contrato: quem fez marca "pronto para conferir"; outra pessoa confere marcando 5 itens (valor, tipo, datas, cliente, arquivo) e nota opcional. | 0046; `contratoProntoConferir`, `conferirContrato` | Não está na spec; pedido do dono. |
| RF-168 | RF | Registrar o 1º pagamento da jornada (valor, data, observação), com o tipo de lançamento derivado do produto. | Spec 10.10; `registrarPrimeiroPagamento` | |
| RF-169 | RF | Listar mensalidades e cobranças da jornada com situação e próxima ação da régua; mudar situação (previsto, enviado, pago com data, pausado, cancelado) e editar vencimento e valor. | Spec RF-OP-02, RF-OP-03; `atualizarMensalidade`, `editarLancamento` | |
| RF-170 | RF | Exibir `/financeiro` com todas as cobranças de todos os clientes e filtros. | `financeiro/page.js` | Bloqueado a quem não vê financeiro ou tem a tela oculta. |
| RF-171 | RF | Exibir texto padrão da garantia de execução de 30 dias e a data limite. | Spec RF-OP-05; `GARANTIA_TEXTO` | |
| RF-172 | RF | Registrar o resultado da conversa de renovação (renovou, upgrade, não renovou + motivo) e o case com autorização. | Spec RF-OP-04 | Não implementado (só `case_autorizado` no novo ciclo). |
| RN-171 | RN | Tipo do 1º lançamento por produto: visao, tracao, escala → mensalidade_pulso (competência = 1º dia do mês pago); landing, site → avulso; prova_diagnostico → diagnostico; prova_sprint → sprint; prova_gestao → gestao. Mensalidade é única por jornada e competência ("Já existe lançamento para esse mês."). | `actions.js#TIPO_LANCAMENTO`, 0015 | prova_criacao sem tipo (erro "Produto sem tipo de lançamento."). |
| RN-172 | RN | No D0 de produto PULSO mensal, gera mensalidades previstas: n = meses inteiros entre D0 e vigencia_fim (mínimo 1); cria n − 1 lançamentos a partir do mês seguinte, vencimento no dia min(dia_vencimento da passagem ou dia do D0, 28), valor da passagem ou do contrato. | Spec RF-OP-02; 0015; `vencimentosDasMensalidades` | Com vigência padrão de 3 meses, cria 2. Spec: "geradas todo mês"; renovação não gera novas. Decidir. |
| RN-173 | RN | Régua por lançamento em aberto: vence em 0 a 3 dias → lembrete; atraso de 1 a 2 dias → atrasada; atraso ≥ 3 → contato gentil no privado; atraso ≥ 7 → pausar entregas e avisar no privado, nunca no grupo; pausado → combinar retomada. O sistema só alerta. | Spec RF-OP-03, 11.8; `lib/financeiro/regua.js`, `gerar_alertas` | Contrato tem `regua` configurável, mas `gerar_alertas` usa 3 e 7 fixos. Crédito não entra na régua. |
| RN-174 | RN | Situação exibida "atrasado" = lançamento não pago, não cancelado, não pausado e com vencimento anterior a hoje (não é gravada). | `situacaoDaMensalidade` | |
| RN-175 | RN | Alerta de vigência para contratos assinados, vigentes ou vencendo: degraus 60, 30 e 7 dias antes do fim (um alerta por degrau). | Spec RF-OP-04; `alertaDeVigencia`, `gerar_alertas` | Abrir "Conversa de renovação" no D90 não existe. |
| RN-176 | RN | Contrato: enviado só a partir de rascunho; assinado exige data; contrato novo (exige_conferencia = true) só vai a enviado ou assinado depois de conferido; alterar valor, tipo, vigência ou arquivo após a conferência apaga a conferência. | 0046; `actions.js` | |
| RN-177 | RN | Conferência exige arquivo anexado e "pronto para conferir"; quem criou ou marcou pronto não pode conferir, salvo Admin. | 0046 | |
| RN-178 | RN | Permissão financeira: Admin e Estratégia sempre; Comercial só em jornadas sem D0 e em lançamentos de comissão; Performance nunca. | 0044, 0046 | Spec 4.2 previa PULSO = Estratégia e PROVA = Comercial; o legado unificou. |
| RN-179 | RN | Vigência: vigencia_fim ≥ vigencia_inicio; valores ≥ 0; números aceitos em pt-BR. | 0015; `actions.js#dinheiro` | |

### 3.6 Tarefas, fluxos e quadro de prazos

| ID | Tipo | Descrição | Origem | Observação |
|---|---|---|---|---|
| RF-173 | RF | Exibir as tarefas do cliente (etapas da jornada) em lista e Kanban, com selo de prazo, responsável e texto-guia; mudar situação. | Spec 10.4, 12.3; `EtapasKanban.js`, `operacional/actions.js#atualizarEtapa` | |
| RF-174 | RF | Criar tarefa manual na jornada (nome, responsável, prazo, texto-guia), editar nome, responsável e prazo, e arquivar. | 0050; `criarEtapa`, `editarEtapa`, `arquivarEtapa` | |
| RF-175 | RF | Transformar uma tarefa em reunião (data e hora, pauta), arquivando a tarefa. | `transformarEtapaEmReuniao` | |
| RF-176 | RF | Exibir `/tarefas` como quadro com colunas A fazer, Em andamento, Aguardando o cliente, Bloqueado, Feito, reunindo etapas dos clientes, tarefas avulsas e reuniões (estas sem arrastar); arrastar muda a situação; criar cartão rápido (só título, prazo hoje). | 0056; `tarefas/page.js`, `tarefas/actions.js` | |
| RF-177 | RF | Exibir o Quadro de prazos com tudo que tem data (etapas, reuniões marcadas, cobranças previstas/enviadas, fim de vigência, ações do plano, tarefas avulsas) agrupado por quando vence, e ajustar a data no cartão. | `operacional/quadro/page.js`, `quadro-actions.js` | |
| RF-178 | RF | Gerar alertas do Operacional por job e exibi-los na tela Hoje, com adiar (nova data e motivo), concluir e dispensar (motivo). | Spec 16.1, 16.2; 0028 `gerar_alertas`, `adiar_alerta`, `concluir_alerta` | Tela Hoje e motor podem ser de outro agente; aqui as regras do Operacional. |
| RF-179 | RF | Exibir `/dashboards` e `/inicio` com contadores de clientes, etapas em aberto, cobranças e vigências e atrasos por setor. | `dashboards/page.js`, `inicio/page.js` | |
| RF-180 | RF | Permitir ao Admin editar fluxos modelo (etapas, prazos, âncoras, aprovação do cliente, texto-guia, ativo) com versionamento. | Spec 12.3 | Não há tela no legado (só SQL). Decidir prioridade. |
| RF-181 | RF | Manter a biblioteca de ações-modelo por camada e mês e "adicionar ação-modelo" no Plano. | Spec RF-OP-14 | Não implementado; `/operacional/modelos` hoje é de modelos de relatório PDF. |
| RN-180 | RN | Instanciar jornada: lê as etapas ativas do fluxo do produto em ordem; âncora d0 usa o D0; etapa_anterior usa o prazo calculado da etapa anterior; unidade dias_uteis usa somar_dias_uteis, dias_corridos soma dias; grava fluxo_versao; recusa jornada já iniciada ou produto sem fluxo. | Spec 12.3; 0014, 0017, 0053 | |
| RN-181 | RN | Somar d.u.: avança dia a dia contando só segunda a sexta fora de `feriados`; com 0 d.u., se a data não é útil, vai ao próximo dia útil. | 0014 `somar_dias_uteis` | |
| RN-182 | RN | Mudanças no fluxo modelo valem só para jornadas novas: as etapas já instanciadas são cópias (nome, papel, prazo, texto-guia) e não mudam. Etapa modelo é desligada por `ativo`, nunca apagada. | Spec 12.3; 0053 | Versão do fluxo é um inteiro no modelo, sem histórico das versões anteriores. |
| RN-183 | RN | Fluxo semente PULSO (Tração/Escala; Visão = sem etapas da Performance), após ajustes de 0053: boas-vindas D0, contrato arquivado D0, formulário e acessos D0, cliente libera acessos D3, kickoff D3, cliente oculto D5, dados das contas D5 (Performance), conferir acessos D4 (Performance), exame completo D8, reunião do Plano D10, aprovação do plano +2 d.u. (cliente, exige aprovação), campanhas +5 d.u. (Performance), Código de Presença D15, check-ups D30 e D60 e reexame D90 corridos. | Spec 10.4, 24.3; 0014, 0017, 0053 | 0053 desligou lembrete D2, ligação D3 e formulários separados e criou etapas novas aplicadas direto no banco: extrair o fluxo de produção. |
| RN-184 | RN | Fluxos semente PROVA: Diagnóstico (formulário D1, documento P/R/O D5, call de entrega D7 Comercial, fim do crédito +14 corridos); Sprint (kickoff D1, acessos e pixel D2, Portão V D3 com aprovação, página do Aval D4, leituras D7 e D8, gravação D9, entrega D10, revisão +3 d.u.); Gestão (campanhas D3, Revisão PROVA 90 e 180 corridos). | Spec 11.3, 24.8; 0014, 0017 | |
| RN-185 | RN | Selo do prazo: feito = Concluído; sem prazo = Sem prazo; vencido e aguardando_cliente = "Aguardando o cliente (prazo pausado)"; vencido = Atrasado; hoje = Vence hoje; senão No prazo. Contagem de atrasadas ignora aguardando_cliente. | Spec 6.4; `lib/prazos.js` | |
| RN-186 | RN | Etapa: status em {a_fazer, em_andamento, aguardando_cliente, feito, bloqueado}; feito grava concluida_em e responsavel_id; criar, editar e arquivar só Admin e Estratégia; tarefa manual exige nome com 3 ou mais caracteres, responsável em {estrategia, performance, comercial, cliente, admin} e prazo; recebe código "manual-xxxxxxxx" e ordem = última + 1. | 0050; `actions.js` | |
| RN-187 | RN | Tarefa avulsa é um alerta tipo tarefa, gerado = false, sem chave; cria quem é responsável por ela, Admin ou Estratégia; mover para Feito conclui; mover para outra coluna reabre e grava coluna_kanban (A fazer = nulo). O motor nunca resolve tarefa manual. | 0049, 0056; `tarefas/actions.js` | |
| RN-188 | RN | Quadro de tarefas: cada pessoa vê o que é dela (responsável ou papel); só o Admin vê e filtra a equipe toda. | `tarefas/page.js` | |
| RN-189 | RN | Ajustar data no Quadro: etapa (vence_em), cobrança (vencimento), contrato (vigencia_fim), ação (prazo) recebem a nova data; reunião mantém a hora e troca o dia; quem pode é decidido pela autorização ("Seu papel não pode mudar esta data."). | `quadro-actions.js` | |
| RN-190 | RN | Alertas gerados pelo motor (chave única, idempotente): etapa não feita vencendo em até 2 dias ("Atrasada:" ou "Vence logo:") para o papel da etapa (cliente vira Estratégia); aprovação de avulso aguardando ≥ 2 e ≥ 5 d.u.; régua financeira (RN-173); crédito com 0 a 4 dias; vigência 60/30/7; reunião marcada vencida sem registro; "Marcar a próxima reunião" (RN-199); passagem nova há mais de 2 h; reembolso > 10% no fechamento. Alerta gerado cuja condição sumiu vai a feito. Adiado volta a aberto quando a data chega. | Spec 16.3, 16.5; 0028, 0050 | Etapas arquivadas e jornadas arquivadas ou não ativas são ignoradas. |
| RN-191 | RN | Adiar alerta exige data futura e motivo com 3 ou mais caracteres; dispensar exige motivo; só o responsável, quem tem o papel do alerta ou o Admin. | Spec 16.1; 0028 | |

### 3.7 Reuniões

| ID | Tipo | Descrição | Origem | Observação |
|---|---|---|---|---|
| RF-182 | RF | Marcar reunião do cliente (tipo, título, data e hora, pauta) pela aba Reuniões ou pela Agenda (escolhendo o cliente). | Spec RF-OP-19; `reuniao-actions.js#criarReuniao`, `criarReuniaoAgenda` | Pela Agenda, usa a primeira jornada não arquivada do cliente. |
| RF-183 | RF | Registrar a reunião realizada: data/hora realizada, participantes, pauta, ata, o que andou, o que travou, decisões, pedidos ao cliente com prazo; opcionalmente marcar a próxima reunião. | Spec RF-OP-19; `registrarReuniao` | |
| RF-184 | RF | Editar a ata enquanto não assinada; assinar com nome e código de verificação; liberar ou esconder a ata no portal. | 0054, 0069, 0070; `editarAta`, `assinarAta`, `liberarAta` | |
| RF-185 | RF | Remarcar reunião marcada e cancelar com motivo. | `remarcarReuniao`, `cancelarReuniao` | |
| RF-186 | RF | Baixar o PDF da ata de reunião realizada. | `app/api/reunioes/[id]/ata/route.js` | Layout do PDF é do agente de PDFs. |
| RF-187 | RF | Exibir a Agenda em semana (por hora) e mês (grade), filtrável por cliente e responsável, com "+" no dia, tarefas e reuniões, e o painel de rituais da semana (planilha aberta, boletim, otimização de segunda e quinta) para clientes com tráfego no ar. | Spec RF-OP-20, 16.4; `operacional/agenda/page.js` | Usa dados do Tráfego (semanas, boletins, otimizações). |
| RF-188 | RF | Agendar automaticamente os rituais a partir do D0 (kickoff, exame, plano, ritmo 15/15, check-ups, reexame, gravação e criativos; PROVA: entrega e decisão do Diagnóstico, Revisão a cada 90 dias). | Spec RF-OP-18; 0028, 0029 | DESLIGADO em 0051 por decisão do dono: `agendar_rituais()` retorna 0 e as automáticas marcadas foram arquivadas. Não reimplementar sem decisão. |
| RN-192 | RN | Tipo da reunião ∈ {kickoff, exame, plano, ritmo, checkup30, checkup60, reexame, gravacao, criativos, entrega_diagnostico, decisao_diagnostico, revisao_prova, outra}; data e hora informadas são horário de Brasília (UTC−3). | 0028; `reuniao-actions.js` | |
| RN-193 | RN | Registrar exige reunião não realizada e ata não vazia ("Escreva a ata (o que foi tratado) antes de concluir."); sem data realizada, usa agora. | Spec RF-OP-19; `registrarReuniao` | |
| RN-194 | RN | Próxima reunião: se marcada a opção, exige data e hora; cria reunião tipo ritmo (ou outra, se a atual for outra), título "Reunião de ritmo (30 min)" (ou o mesmo, se ritmo), mesmo responsável, e liga em proxima_id. | Spec RF-OP-19; `registrarReuniao` | Spec: sugerir +15 d.u. automaticamente; legado exige data manual. |
| RN-195 | RN | Ata assinada fica imutável (só arquivamento e liberação no portal podem mudar); edição só em reunião realizada e não assinada. | 0054, 0069 | |
| RN-196 | RN | Código de assinatura = primeiros 16 caracteres hexadecimais (maiúsculos, em grupos de 4 separados por hífen) do SHA-256 de {conteúdo da ata, nome de quem assinou, data e hora}; grava assinada_em, assinada_por e assinada_por_nome. | `assinarAta` | |
| RN-197 | RN | Ata só pode ser liberada ao portal depois de assinada; o portal mostra apenas reuniões realizadas, liberadas, assinadas e não arquivadas; atas liberadas aparecem na pasta "Atas de reunião" dos documentos do portal. | 0069, 0070; `app/c/[token]/page.js` | Interface com Portal. |
| RN-198 | RN | Próximas reuniões no portal: só marcadas, não automáticas, não arquivadas e com horário ≥ agora − 3 h. | 0072 | Interface com Portal. |
| RN-199 | RN | Alerta "Marcar a próxima reunião" para jornada PULSO ativa entre D0 e D0 + 90 sem reunião futura marcada; alerta "Registrar a reunião" quando uma reunião marcada passou do horário (para o papel responsável). | Spec RF-OP-19; 0028 | |
| RN-200 | RN | Remarcar e cancelar só reunião marcada; cancelar exige motivo com 3 ou mais caracteres. Leitura de reuniões: Admin, Estratégia e Performance; escrita: Admin e Estratégia. | 0028, 0046 | Comercial perdeu leitura em 0046. |
| RN-201 | RN | PDF da ata exige reunião realizada, sessão autenticada com segunda etapa e permissão de leitura. | `app/api/reunioes/[id]/ata/route.js` | |

### 3.8 Documentos

| ID | Tipo | Descrição | Origem | Observação |
|---|---|---|---|---|
| RF-189 | RF | Anexar documentos nomeados ao cliente (ou lead) com título, e arquivá-los. | 0047; `documentos-actions.js` | |
| RF-190 | RF | Manter a biblioteca de documentos do cliente: enviar arquivo direto do navegador (URL de envio assinada), registrar título, descrição e pasta, liberar ou esconder no portal e arquivar. | 0066; `documento-actions.js`, `DocumentosDoCliente.js` | Interface com Portal (`portal_documentos`). |
| RN-202 | RN | Documento nomeado: título com 2 ou mais caracteres, até 20 MB, tipos PDF, imagem, Word, Excel ou texto; bucket privado `documentos`. Admin, Estratégia e Comercial anexam; Comercial só para cliente ainda antes do D0. | 0047; `documentos-actions.js` | |
| RN-203 | RN | Biblioteca: arquivo até 50 MB nos tipos PDF, PowerPoint, Word, Excel, CSV, imagens (png, jpeg, webp, gif), texto e zip; caminho obrigatoriamente prefixado por `{clienteId}/`; pasta padrão "Geral"; título com 2 ou mais caracteres; sem liberado_em é rascunho (cliente não vê). Admin, Estratégia e Performance gerenciam. | 0066; `documento-actions.js` | Envio assinado usa a chave de serviço no servidor. |
| RN-204 | RN | Arquivar documento nunca apaga o arquivo do armazenamento. | 0047, 0066 | |

### 3.9 Conversa e pedidos ao cliente

| ID | Tipo | Descrição | Origem | Observação |
|---|---|---|---|---|
| RF-191 | RF | Criar pedido ao cliente por categoria (roteiro de vídeo, vídeo, imagem, documento, plano de ação com itens, solicitação, só avisar), com título, descrição, links, anexos e semana do plano. | 0052, 0055; `pedido-actions.js#criarPedido`, `NovoPedido.js`, `lib/pedidos/categorias.js` | Roteiros de vídeo detalhados (0057) podem ser do agente de Tráfego/Portal; confirmar fronteira. |
| RF-192 | RF | Liberar ou esconder um pedido no portal, liberar em lote (todos os rascunhos não roteiro, ou só os de uma semana), editar (preservando marcações de subtarefas pelo texto), responder e reenviar após ajuste ou dúvida, marcar resposta como vista (uma ou todas) e arquivar. | `pedido-actions.js` | |
| RF-193 | RF | Conversar com o cliente por pedido e na conversa geral (com vínculo opcional a vídeo ou tarefa via "/"), com texto e anexos, contador de não lidas e atualização automática. | 0061, 0067; `conversa-actions.js`, `components/Conversa.js` | |
| RF-194 | RF | Exibir o Acompanhamento do cliente: conteúdos por fase, tarefas do cliente (feitas x faltam, atrasadas primeiro) e leads (total, por etapa, da semana). | `lib/acompanhamento.js`, `Acompanhamento.js` | Leads do cliente são da planilha (agente de Portal/Tráfego). |
| RF-195 | RF | Exibir a página de Respostas com as respostas do cliente pendentes de leitura, para Admin, Estratégia e Performance. | CHANGELOG 07/12; `app/api/respostas` | |
| RN-205 | RN | Tipo de resposta por categoria: roteiro → gravar; vídeo, imagem, documento → aprovar; plano de ação → checklist; solicitação → fazer; outro → ver. Título com 3 ou mais caracteres; plano de ação exige ao menos 1 item. | `pedido-actions.js#TIPO_DA_CATEGORIA` | |
| RN-206 | RN | Transições do cliente: aprovar e gravar (aguardando) → aprovado, ajuste_pedido ou nao_entendi; gravar (aprovado) → gravado ou ajuda; fazer → feito, ajuda ou nao_entendi; ver → visto ou nao_entendi; checklist → ajuda ou nao_entendi (feito por itens); ajuste, ajuda e não entendi exigem texto com 3 ou mais caracteres; cada resposta entra no histórico. Desfazer: gravado → aprovado; aprovado, ajuste, não entendi, ajuda → aguardando; publicado não volta. | 0055, 0065, 0067 | Executado pelo Portal; o Operacional precisa refletir os mesmos estados. |
| RN-207 | RN | Plano de ação: marcar o último item conclui (feito) e avisa a equipe; desmarcar reabre; marcar qualquer item põe "em andamento"; mover para feito marca todos os itens. | 0055, 0065 | |
| RN-208 | RN | Mensagem: texto até 3000 caracteres, até 4 anexos de até 8 MB (imagens e PDF) no bucket privado `portal-anexos`; texto ou anexo obrigatório; cliente limitado a 30 mensagens por hora; abrir a conversa marca como lidas as mensagens do outro lado; responder pela conversa marca o pedido como visto pela equipe. | 0061, 0067; `conversa-actions.js`, `lib/portal/anexos.js` | Links assinados dos anexos valem 180 dias (risco). |
| RN-209 | RN | O Tráfego não arquiva pedidos nem anotações criados por Admin ou Estratégia ("Só o Operacional pode tirar o que o Operacional colocou."). | 0053 `impedir_tirar_do_operacional` | |
| RN-210 | RN | Fase do conteúdo: sem liberado_em = rascunho; gravado ou publicado = o próprio; aprovado = "aprovado, falta gravar"; ajuste, não entendi ou ajuda = "não aprovado"; senão aguardando. | `lib/acompanhamento.js#faseDoConteudo` | |
| RN-211 | RN | Semana do plano é normalizada para a segunda-feira da data informada. | 0061; `pedido-actions.js` | |
| RN-212 | RN | Enviar Plano como tarefas cria uma solicitação (tipo fazer) por ação não arquivada, ordenadas por mês e prazo, com detalhes {acao_id, camada, mes}; reexecutar atualiza as já criadas. | `enviarPlanoComoTarefas` | |
| RN-213 | RN | Pedidos e mensagens: Admin, Estratégia e Performance leem e escrevem; mensagens da equipe são gravadas com autor "equipe" e nome do perfil. | 0052, 0061 | |

### 3.10 Requisitos não funcionais

| ID | Tipo | Descrição | Origem | Observação |
|---|---|---|---|---|
| RNF-039 | RNF | Todas as datas de negócio usam o fuso America/Sao_Paulo; dia útil = segunda a sexta fora da tabela `feriados`; horário de atendimento configurável (padrão 8h às 18h). | Spec 16.2; `lib/dias-uteis.js`, 0002, 0014 | Legado grava "-03:00" fixo; usar fuso nomeado. |
| RNF-040 | RNF | Exclusão sempre lógica (`arquivado_em`) e FKs restritivas; nenhuma operação do Operacional apaga dados. | Spec 21.3; HISTORICO | Regra inegociável do dono. |
| RNF-041 | RNF | Auditoria de insert e update com antes, depois, usuário e origem em clientes, jornadas, passagens, contratos, lançamentos, acessos, ciclos, planos, ações, análises, concorrentes, portões, aval, produção, Gestão, fechamentos, vendas, aprovações, pausas, reuniões, pedidos e anotações. | `audit_trigger` em várias migrações | Base do Histórico e da restauração de ações. |
| RNF-042 | RNF | Autorização por papel aplicada no domínio/API (sem RLS do Supabase) reproduzindo a matriz do legado (seções 3.1 a 3.9) e a restrição por cliente liberado. | 0015 a 0075 | Hoje a regra está espalhada entre RLS, gatilhos e server actions. |
| RNF-043 | RNF | Arquivos em armazenamento privado com URL assinada de curta duração (contrato: 120 s). | 0016, 0047, 0066 | |
| RNF-044 | RNF | Valores monetários em decimal (12,2) ou centavos inteiros; entrada aceita formato pt-BR. | `comissao.js`, `actions.js` | |
| RNF-045 | RNF | Operações concorrentes críticas (tentativa de portão, rodada de aval, fechamento, aprovação, pausa) com bloqueio de linha ou transação serializável. | 0020, 0021, 0022 (`for update`) | |
| RNF-046 | RNF | Operações idempotentes: confirmar D0, enviar Plano como tarefas, geração de alertas por chave, encaminhar ao Tráfego. | 0015, 0028 | |
| RNF-047 | RNF | Job de alertas diário (legado: 10:00 UTC, 07:00 de Brasília) protegido por segredo comparado em tempo constante. | `vercel.json`, `app/api/cron/alertas` | Spec 16.2 previa também execução horária no horário comercial. |
| RNF-048 | RNF | Mensagens de erro e textos de interface em pt-BR, curtos e orientados à ação, preservando os textos do legado; vocabulário obrigatório do método (Exame de Pulso, Plano de Tratamento, Placar PROVA, Sim pago etc.); nunca "relatório de redes" ou "posts do mês". | Spec 3.4, 6.6 | |
| RNF-049 | RNF | Rascunho automático de formulários no navegador: guarda campos de formulários POST por 7 dias, até 20.000 caracteres por campo, ignora senha, arquivo e campos ocultos, limpa ao enviar com sucesso. | `components/RascunhoAutomatico.js` | |
| RNF-050 | RNF | Regras parametrizáveis sem deploy: preços e inclusão de tráfego por produto, limiar do balde, checklist de publicação, prazos de régua, percentuais do trilho, limites de comissão, valores do crédito. | Spec 24.12; `config`, `produtos` | Parte está fixa no código legado (comissão, crédito, trilho). |
| RNF-051 | RNF | Conversa atualiza sozinha (legado: polling a cada 20 s enquanto aberta). | `components/Conversa.js` | Avaliar SSE ou WebSocket. |
| RNF-052 | RNF | Listas e quadros paginados ou com carregamento incremental (legado corta em 300 a 3000 linhas sem aviso). | páginas do Operacional | |
| RNF-053 | RNF | Autenticação via OIDC central da Presencia com segunda etapa para áreas sensíveis (financeiro, PDF de ata); papéis mapeados de claims ou tabela local. | `lib/auth/guard.js`, `segunda-etapa.js` | Substitui Supabase Auth; mapear `auth.users.id` dos perfis atuais. |
| RNF-054 | RNF | Telas utilizáveis no celular e no computador (cartões, janelas laterais que fecham ao salvar). | HISTORICO; `PainelLateral.js` | |

---

## 4. Endpoints e telas legadas

### 4.1 Telas (Next.js App Router)

| Rota | O que faz |
|---|---|
| `/operacional` | Painel do Operacional (indicadores, filtro de método, aviso de D0, atalhos). |
| `/operacional/clientes` | Lista de clientes com busca, filtros e "Novo cliente direto". |
| `/operacional/clientes/[id]?aba=...&j=...` | Cliente 360. Abas: geral, pg-contrato, dados, passagem, contrato, financeiro, documentos, pg-tarefas, etapas, reunioes, onboarding, pg-analises, exame, ciclo, plano, analises, relatorios (redireciona para cliente&t=pdf), cliente (portal: link, videos, itens, docs, conversa, registro, leads, pdf), pg-metodo, portoes, aval, producao, gestao, vendas, projeto, trafego, anotacoes, historico. |
| `/operacional/quadro` | Quadro de prazos com datas editáveis. |
| `/operacional/agenda` | Agenda semana/mês, painel de rituais da semana, marcar reunião. |
| `/operacional/projetos` | Quadro dos projetos avulsos. |
| `/operacional/modelos` | Modelos de relatório PDF (só Admin; agente de PDFs). |
| `/operacional/passagens` | Redireciona para `/passagens` (fila compartilhada com o Comercial). |
| `/tarefas` | Kanban de tarefas (etapas, avulsas, reuniões). |
| `/financeiro` | Todas as cobranças com filtros. |
| `/dashboards`, `/inicio`, `/hoje` | Visões gerais e alertas (Hoje é compartilhada). |
| `/config` | Produtos (preço, ativo), checklist de publicação, marca, usuários (Admin). |

### 4.2 Rotas HTTP

| Rota | O que faz |
|---|---|
| `GET /api/reunioes/[id]/ata` | Gera o PDF da ata (reunião realizada, sessão com segunda etapa). |
| `GET /api/cron/alertas` | Executa `gerar_alertas` diariamente (segredo do cron). |
| `GET /api/respostas/contagem` | Contagem de respostas pendentes do cliente (só `getUser`, sem segunda etapa: risco). |

### 4.3 Server actions (equivalentes a endpoints de escrita)

| Arquivo | Ações |
|---|---|
| `operacional/actions.js` | aceitarPassagem, devolverPassagem, arquivarPassagem, atualizarEtapa, cancelarPlanoDoCliente, arquivarCliente, cadastrarClienteDireto |
| `operacional/quadro-actions.js` | ajustarData(tipo: etapa, cobranca, contrato, acao, reuniao) |
| `clientes/[id]/actions.js` | criarContrato, editarContrato, marcarContratoEnviado, marcarContratoAssinado, anexarContrato, contratoProntoConferir, conferirContrato, registrarPrimeiroPagamento, atualizarMensalidade, editarLancamento, confirmarD0, editarDadosDoCliente, salvarContatoDoCliente, arquivarContatoDoCliente, editarDadosComerciais, criarAcesso, atualizarAcesso, salvarFormulario, salvarFormularioPublico, criarEtapa, editarEtapa, arquivarEtapa, transformarEtapaEmReuniao |
| `clientes/[id]/exame-actions.js` | salvarExame, criarExameSeguinte, abrirCiclo, ajustarCiclo, registrarMarcoCiclo, novoCiclo, adicionarAcao, atualizarAcao, editarAcao, restaurarAcao, arquivarAcao, mudarPlano |
| `clientes/[id]/analises-actions.js` | salvarAnalise, novaVersaoDaAnalise, virarAcaoDoPlano, adicionarConcorrente, registrarSnapshot, arquivarConcorrente |
| `clientes/[id]/portoes-actions.js` | salvarFerramentaPortao, travarCriterioPortao, tentarPortao, criarRodadaAval, lancarDiaAval, fecharRodadaAval, salvarVsl, alternarItemProducao |
| `clientes/[id]/gestao-actions.js` | iniciarGestao, aplicarFaixaSugerida, registrarVenda, marcarReembolso, arquivarVenda, calcularFechamento, avancarFechamento, registrarEntregaDiagnostico, resolverCredito |
| `clientes/[id]/avulsos-actions.js` | salvarDadosJornada, enviarMaterial, decidirAprovacao, salvarChecklistPublicacao, concluirPublicacao, iniciarPausa, encerrarPausa, incluirAvulso |
| `clientes/[id]/reuniao-actions.js` | criarReuniao, criarReuniaoAgenda, registrarReuniao, editarAta, assinarAta, liberarAta, remarcarReuniao, cancelarReuniao |
| `clientes/[id]/trafego-actions.js` | encaminharAoTrafego |
| `tarefas/actions.js` | moverCartao, criarCartaoRapido |
| `pedido-actions.js` | criarPedido, enviarPlanoComoTarefas, responderEReenviar, marcarRespostaVista, marcarTodasVistas, arquivarPedido, editarPedido, liberarPedido, liberarTarefasEmLote |
| `conversa-actions.js` | listarConversaEquipe, enviarConversaEquipe, listarConversaGeralEquipe, enviarConversaGeralEquipe |
| `documentos-actions.js` / `documento-actions.js` | anexarDocumento, removerDocumento / prepararEnvioDocumento, registrarDocumento, liberarDocumento, arquivarDocumento |
| `anotacao-actions.js` | criarAnotacao, fixarAnotacao, arquivarAnotacao |
| `config/actions.js` | salvarProduto, salvarChecklist (área), salvarMarca, salvarPapeis, criarUsuario |

### 4.4 Interfaces publicadas para outras áreas

- Portal (consome): `pedidos_cliente` liberados, `pedido_mensagens`, `documentos_cliente` liberados, atas (`portal_atas`, `portal_ata_liberada`), próximas reuniões (`portal_reunioes`), aprovações de avulsos (`portal_aprovacoes`, `portal_decidir_aprovacao`), contador `aprovacoes_pendentes` em `portal_contexto`.
- Tráfego (consome): `encaminhar_ao_trafego` (cria `trafego_clientes` e `tarefas`), `anotacoes_cliente`, `pedidos_cliente` (com trava de arquivamento), resumo do Exame/Placar; o Operacional lê `semanas`, `boletins`, `otimizacoes` na Agenda.
- Comercial (fornece): passagens, exame comercial congelado, leads vinculados; o Operacional devolve passagem com alerta ao vendedor.
- PDFs (consome): exames, planos, análises, portões, fechamentos, reuniões.

---

## 5. Sugestão de issues

### 5.1 api-nodu

**API-01 · Modelar o domínio Cliente, Jornada e Produto**
Requisitos: RF-117, RF-118, RF-119, RF-120, RF-122, RF-123, RN-099, RN-107, RN-108, RN-112, RNF-040, RNF-041
- [ ] Definir agregados Cliente (com contatos e anotações) e Jornada, enums e value objects (Documento, Email, UF)
- [ ] Modelar Prisma de clientes, contatos_cliente, jornadas, produtos, anotacoes_cliente com `arquivadoEm`
- [ ] Decidir e documentar a máquina de status do cliente (manual ou derivada) e implementar transições
- [ ] Casos de uso: editar dados (com propagação de nome), contatos, arquivar cliente, cancelar plano
- [ ] Interceptor de auditoria (antes/depois/usuário/origem)
- [ ] Testes de unicidade por documento e e-mail

**API-02 · Implementar o motor de fluxos e o calendário de dias úteis**
Requisitos: RN-180, RN-181, RN-182, RN-183, RN-184, RN-170, RF-180, RNF-039
- [ ] Serviço de calendário (somar d.u., d.u. entre datas, próximo dia útil) com feriados
- [ ] Prisma de fluxos_modelo, fluxos_etapas_modelo (com ativo e versão), jornada_etapas
- [ ] Caso de uso instanciar jornada (âncora d0 e etapa_anterior, unidades)
- [ ] Extrair do banco de produção os fluxos atuais (pós 0053) para seed
- [ ] CRUD de fluxos modelo para Admin com versionamento
- [ ] Testes com feriados e D0 em fim de semana

**API-03 · Implementar contratos, conferência e confirmação de D0**
Requisitos: RF-121, RF-165, RF-166, RF-167, RF-168, RF-171, RN-100, RN-101, RN-102, RN-103, RN-104, RN-176, RN-177, RN-179
- [ ] Agregado Contrato com estados e regras de conferência
- [ ] Upload de contrato em storage privado e URL assinada curta
- [ ] Caso de uso ConfirmarD0 (validações, data do D0, vigência padrão, garantia, ciclo planejado → ativo) idempotente
- [ ] Gatilho de domínio: tentar D0 após assinatura ou pagamento
- [ ] Decidir quem confirma D0 (corrigir bug do Comercial)
- [ ] Caso de uso cadastro direto de cliente

**API-04 · Implementar o financeiro do cliente e a régua**
Requisitos: RF-169, RF-170, RF-172, RN-171, RN-172, RN-173, RN-174, RN-175, RN-178, RNF-044
- [ ] Prisma de financeiro_lancamentos com índice único de mensalidade
- [ ] Mapeamento produto → tipo de lançamento
- [ ] Geração de mensalidades no D0 (e decidir renovação)
- [ ] Serviço de régua e vigência parametrizados pelo contrato
- [ ] Consulta paginada de cobranças com filtros
- [ ] Registro do resultado da renovação

**API-05 · Implementar onboarding e acessos**
Requisitos: RF-127, RF-128, RF-129, RN-109, RN-110, RN-111
- [ ] Prisma de acessos e onboarding_formularios
- [ ] Validador anti-senha com os padrões do legado
- [ ] Merge de respostas sem apagar campos de outro formulário
- [ ] Geradores de texto (boas-vindas, formulário de público) com data limite D0 + 3 d.u.

**API-06 · Implementar o Exame de Pulso (completo, check-up e reexame)**
Requisitos: RF-131, RF-132, RF-133, RF-134, RF-135, RN-115, RN-116, RN-117, RN-125, RN-126, RN-131, RN-133
- [ ] Prisma de exames, exame_notas, exame_pontos, exame_extras
- [ ] Domínio puro: índice, faixas, leitura automática, comparativo, SLA (portar testes de `lib/pulso`)
- [ ] Trava de exame congelado
- [ ] Casos de uso salvar (por pilar), finalizar, reabrir, criar seguinte
- [ ] Endpoint de série histórica do índice

**API-07 · Implementar ciclos, Plano de Tratamento e regra do balde**
Requisitos: RF-136, RF-137, RF-138, RF-139, RF-140, RF-181, RN-118, RN-119, RN-120, RN-121, RN-122, RN-123, RN-124, RN-127, RN-128, RN-129, RN-130
- [ ] Prisma de ciclos, planos_tratamento, acoes
- [ ] Política do balde (limiar configurável) e exceção só Admin
- [ ] Invariante de 9 ações e ordenação do balde
- [ ] Casos de uso garantir ciclo (planejado antes do D0), ajustar datas, marcos, novo ciclo
- [ ] Histórico e restauração de ação
- [ ] Biblioteca de ações-modelo (se aprovada)

**API-08 · Implementar ferramentas de análise e concorrentes**
Requisitos: RF-142, RF-143, RF-144, RN-134, RN-135, RN-136, RN-137, RN-138
- [ ] Schemas de validação de `conteudo` por ferramenta (spec 24.5)
- [ ] Prisma de analises, concorrentes, concorrente_snapshots
- [ ] Trava de análise final e nova versão
- [ ] Cálculos (mediana, Pareto, % da base, matriz)
- [ ] Caso de uso virar ação do Plano

**API-09 · Implementar portões PROVA e Placar**
Requisitos: RF-146, RF-147, RF-148, RF-149, RN-139, RN-140, RN-141, RN-142, RN-143, RN-144, RN-145, RN-146
- [ ] Decidir portões por cliente ou por jornada
- [ ] Prisma de portoes, portao_tentativas, portao_dados
- [ ] Máquina de estados do segundo não no domínio com transação
- [ ] Lista de verificação do critério movida para o domínio
- [ ] Validador de garantia segura

**API-10 · Implementar Teste de Aval e trava de produção**
Requisitos: RF-150, RF-151, RF-152, RN-147, RN-148, RN-149, RN-150, RN-151
- [ ] Prisma de aval_rodadas, aval_dias, producao_itens
- [ ] Meta travada e limite de 2 rodadas
- [ ] Bloqueio de leitura antes do D7 (d.u.)
- [ ] Trava de produção pelo portão A
- [ ] Gerador do texto para o grupo

**API-11 · Implementar Gestão PROVA: vendas, fechamento, comissão e crédito**
Requisitos: RF-153, RF-154, RF-155, RF-156, RF-157, RN-152, RN-153, RN-154, RN-155, RN-156, RN-157, RN-158, RN-159, RN-160, RN-161, RN-162
- [ ] Prisma de prova_gestao, prova_fechamento_mes, vendas_cliente
- [ ] Portar `fecharMes` e `sugestaoDeFaixa` com testes em centavos
- [ ] Workflow do fechamento com geração de lançamentos
- [ ] Imutabilidade de venda fechada
- [ ] Crédito de R$ 497 (decidir abatimento automático)
- [ ] Decidir e modelar status das jornadas PROVA

**API-12 · Implementar projetos avulsos, aprovações e pausas**
Requisitos: RF-158, RF-159, RF-160, RF-161, RF-162, RF-163, RF-164, RN-163, RN-164, RN-165, RN-166, RN-167, RN-168, RN-169
- [ ] Prisma de jornada_dados, aprovacoes, jornada_pausas
- [ ] Versões e rodada extra
- [ ] Decisão manual com evidência e reabertura de etapa
- [ ] Checklist de publicação configurável
- [ ] Pausa com deslocamento de prazos em d.u. (estender à PROVA)
- [ ] Inclusão de avulso no plano

**API-13 · Implementar tarefas e quadro de prazos**
Requisitos: RF-173, RF-174, RF-175, RF-176, RF-177, RN-185, RN-186, RN-187, RN-188, RN-189
- [ ] Decidir unificação de `jornada_etapas`, tarefas avulsas (alertas) e `tarefas` do Tráfego
- [ ] Casos de uso criar, editar, mover, arquivar, transformar em reunião
- [ ] Consulta agregada do quadro de prazos e ajuste de data por tipo
- [ ] Visibilidade por responsável e papel

**API-14 · Implementar a geração de alertas do Operacional**
Requisitos: RF-178, RN-190, RN-191, RN-199, RNF-046, RNF-047
- [ ] Job agendado com chaves idempotentes por regra
- [ ] Regras: etapas, aprovações, régua, crédito, vigência, reuniões, passagens, reembolso
- [ ] Auto-resolução e retorno de adiados
- [ ] Adiar, concluir e dispensar com motivo

**API-15 · Implementar reuniões e atas assinadas**
Requisitos: RF-182, RF-183, RF-184, RF-185, RF-186, RF-188, RN-192, RN-193, RN-194, RN-195, RN-196, RN-197, RN-198, RN-200, RN-201
- [ ] Prisma de reunioes
- [ ] Casos de uso marcar, registrar (com próxima), editar ata, assinar (código SHA-256), liberar, remarcar, cancelar
- [ ] Invariante de ata assinada imutável
- [ ] Endpoint do PDF da ata (integração com serviço de PDFs)
- [ ] Manter agendamento automático desligado (flag)

**API-16 · Implementar documentos do cliente e armazenamento**
Requisitos: RF-189, RF-190, RN-202, RN-203, RN-204, RNF-043
- [ ] Adapter de storage (S3 compatível) com URLs assinadas de envio e leitura
- [ ] Prisma de arquivos (documentos nomeados) e documentos_cliente
- [ ] Validação de tamanho, MIME e prefixo de caminho
- [ ] Liberar, esconder e arquivar

**API-17 · Implementar pedidos ao cliente e conversa (lado da equipe)**
Requisitos: RF-141, RF-191, RF-192, RF-193, RF-194, RF-195, RN-205, RN-206, RN-207, RN-208, RN-209, RN-210, RN-211, RN-212, RN-213
- [ ] Prisma de pedidos_cliente e pedido_mensagens (alinhar com o agente de Portal)
- [ ] Máquina de estados dos pedidos compartilhada com o Portal
- [ ] Casos de uso criar, liberar, lote, editar, responder, marcar visto, arquivar
- [ ] Conversa por pedido e geral com anexos e leitura
- [ ] Enviar Plano como tarefas idempotente
- [ ] Trava de arquivamento entre Tráfego e Operacional

**API-18 · Expor rotas REST do Operacional com autorização por papel**
Requisitos: RN-105, RN-106, RN-113, RN-114, RF-124, RF-130, RNF-042, RNF-045, RNF-053
- [ ] Guardas por papel e por cliente liberado
- [ ] Mapear claims OIDC para papéis e perfis
- [ ] Controllers por subárea (clientes, financeiro, pulso, prova, avulsos, tarefas, reuniões, documentos, pedidos)
- [ ] Contrato de integração com Tráfego (encaminhar) e Comercial (passagem)
- [ ] Testes de autorização (matriz por papel)

**API-19 · Migrar os dados do legado do Operacional**
Requisitos: RNF-040, RNF-041 e todos os de persistência
- [ ] Gerar dump do schema de produção (inclui contatos_cliente, versões de funções 0038 e 0053)
- [ ] ETL das tabelas da seção 2.1 preservando ids, datas e arquivados
- [ ] Copiar objetos dos buckets e reescrever caminhos
- [ ] Mapear usuários do Supabase Auth para o OIDC
- [ ] Conferência de contagens e de totais financeiros antes e depois

### 5.2 web-nodu

**WEB-01 · Construir o painel Operacional e a lista de clientes**
Requisitos: RF-114, RF-115, RF-116, RF-121, RF-179, RNF-052
- [ ] Painel com filtro de método e indicadores
- [ ] Lista com busca, filtros e paginação
- [ ] Janela de cadastro direto
- [ ] Aviso de D0 pendente

**WEB-02 · Construir o Cliente 360 (navegação, dados, histórico e anotações)**
Requisitos: RF-117, RF-118, RF-119, RF-120, RF-122, RF-123, RF-125, RF-126, RF-130
- [ ] Cabeçalho e seletor de jornada
- [ ] Navegação por cartões com abas por método e papel
- [ ] Formulários de dados, contatos e dados comerciais
- [ ] Excluir e cancelar plano com confirmação
- [ ] Linha do tempo e anotações

**WEB-03 · Construir as telas de contrato e financeiro**
Requisitos: RF-165, RF-166, RF-167, RF-168, RF-169, RF-170, RF-171, RF-172
- [ ] Painel do contrato com conferência e anexo
- [ ] Cartões de cobrança com régua e edição
- [ ] Tela `/financeiro` com filtros
- [ ] Registro de renovação

**WEB-04 · Construir onboarding e acessos**
Requisitos: RF-127, RF-128, RF-129
- [ ] Tabela de acessos com erro inline anti-senha
- [ ] Formulários de onboarding e público
- [ ] Botões de copiar mensagens

**WEB-05 · Construir as telas do Exame, Ciclo e Plano**
Requisitos: RF-131, RF-132, RF-133, RF-134, RF-135, RF-136, RF-137, RF-138, RF-139, RF-140, RF-141
- [ ] Formulário do exame por pilar com resultado ao vivo
- [ ] Comparativo e gráfico do índice
- [ ] Ciclo com progresso e marcos
- [ ] Plano com ordem de conserto, BOOM, histórico e enviar ao portal

**WEB-06 · Construir as telas de Análises**
Requisitos: RF-142, RF-143, RF-144
- [ ] Formulário genérico guiado por definição da ferramenta
- [ ] Concorrentes, coletas e matriz
- [ ] Botão virar ação

**WEB-07 · Construir as telas PROVA (portões, Aval, produção, Gestão)**
Requisitos: RF-146, RF-147, RF-148, RF-149, RF-150, RF-151, RF-152, RF-153, RF-154, RF-155, RF-156, RF-157
- [ ] Painel dos portões com Placar e ferramentas
- [ ] Teste de Aval com calendário e texto do grupo
- [ ] Editor do VSL e checklist de produção
- [ ] Gestão, vendas, fechamento, sugestão de faixa e crédito

**WEB-08 · Construir o quadro de projetos avulsos e a aba Projeto**
Requisitos: RF-158, RF-159, RF-160, RF-161, RF-162, RF-163, RF-164
- [ ] Quadro de 7 colunas
- [ ] Briefing, materiais, entrega
- [ ] Versões e aprovações com mensagem pronta
- [ ] Checklist de publicação e pausas

**WEB-09 · Construir Tarefas, Quadro de prazos e Agenda**
Requisitos: RF-173, RF-174, RF-175, RF-176, RF-177, RF-178, RF-187
- [ ] Kanban com arrastar e soltar e cartão rápido
- [ ] Quadro de prazos com data editável
- [ ] Agenda semana e mês com painel de rituais
- [ ] Integração com a tela Hoje

**WEB-10 · Construir Reuniões e atas**
Requisitos: RF-182, RF-183, RF-184, RF-185, RF-186
- [ ] Marcar, registrar, próxima reunião
- [ ] Editar, assinar e liberar ata
- [ ] Download do PDF

**WEB-11 · Construir Documentos, Pedidos e Conversa da equipe**
Requisitos: RF-189, RF-190, RF-191, RF-192, RF-193, RF-194, RF-195
- [ ] Upload direto com barra de progresso
- [ ] Pedidos por categoria, liberação em lote, resposta e reenvio
- [ ] Componente de conversa com anexos, vínculo "/" e atualização automática
- [ ] Acompanhamento e página de Respostas

**WEB-12 · Implementar rascunho automático e padrões de UX**
Requisitos: RNF-048, RNF-049, RNF-054
- [ ] Hook de rascunho em localStorage com as exclusões do legado
- [ ] Janelas laterais que fecham ao salvar
- [ ] Revisão de textos e vocabulário

---

## 6. Riscos para a migração e o cutover

1. **Schema de produção diferente do repositório.** `contatos_cliente` não tem migração; 0038 e 0053 alteraram `garantir_ciclo`, `confirmar_d0`, `iniciar_jornada` e fluxos direto no banco; nomes de migração não batem (HANDOFF). Mitigação: dump do schema e das funções de produção antes de modelar o Prisma e o seed de fluxos.
2. **Regras de negócio escondidas em gatilhos e RLS.** Balde, 9 ações, segundo não, meta travada, trava de produção, venda fechada, ata assinada, checklist de publicação e conferência de contrato vivem no Postgres. Ao trocar Supabase por NestJS/Prisma, se o domínio não reimplementar tudo, as invariantes caem em silêncio. Mitigação: portar como testes de domínio antes de desligar o legado.
3. **Status do cliente e da jornada não refletem a spec.** Só passagem, contrato_cobranca, onboarding e encerrado são usados; PROVA não tem estados. Migrar "como está" mantém relatórios e filtros pobres; derivar estados novos exige regra de backfill.
4. **Portões PROVA por cliente, não por jornada.** Cliente com Diagnóstico e Sprint compartilha os mesmos portões. Mudar para por jornada exige decidir a qual jornada atribuir o histórico existente.
5. **Autenticação e identidade.** Perfis usam `auth.users.id` (Supabase) em FKs (`created_by`, `assinada_por`, `responsavel_id`, `conferido_por`). A troca para OIDC exige tabela de correspondência e não pode quebrar o código de assinatura das atas nem a regra "outra pessoa confere".
6. **Portal vivo durante o cutover.** Pedidos, conversa, documentos e atas são lidos pelos clientes via link; anexos têm URLs assinadas de 180 dias gravadas em jsonb. Trocar o storage invalida links já entregues. Mitigação: migrar objetos mantendo caminhos e regenerar URLs sob demanda.
7. **Financeiro e D0.** Mensalidades geradas só até o fim da vigência (3 meses padrão), régua com prazos fixos no SQL e bug do Comercial ao confirmar D0. Diferenças de cálculo entre legado e novo sistema podem gerar cobranças duplicadas ou faltantes. Mitigação: congelar escrita financeira no dia do corte e conciliar totais por cliente.
8. **Alertas idempotentes por chave.** O motor resolve alertas cuja chave sumiu; se o novo job usar chaves diferentes, todos os alertas abertos serão fechados e recriados, perdendo adiamentos e motivos. Mitigação: manter o formato de chave ou migrar com mapeamento.
9. **Três conceitos de tarefa** (`jornada_etapas`, `alertas` tipo tarefa, `tarefas` do Tráfego). Unificar sem plano pode duplicar ou sumir tarefas no Kanban.
10. **Fuso fixo "-03:00".** Datas de reunião e tarefas foram gravadas com deslocamento fixo; usar fuso nomeado no novo sistema e normalizar na carga.
11. **Agendamento automático de rituais desligado.** A spec manda agendar; o dono desligou (0051). Reativar por engano encheria agendas e o portal (embora o portal filtre `automatico`).
12. **Funções SECURITY DEFINER sem checagem de papel** (`garantir_portoes`, `incluir_avulso_no_plano`, `encerrar_pausa`, `travar_criterio`) indicam que a permissão real dependia da tela. A nova API precisa de guardas explícitas.
13. **Limites de consulta silenciosos** (300 a 3000 linhas) mascaram dados; o novo sistema pode exibir números diferentes do legado no primeiro dia. Avisar o dono.
14. **Ausência de testes E2E e de RLS das migrações 0028 a 0078.** Não há rede de segurança para comparar comportamento; criar suíte de aceitação a partir desta tabela de RN antes do cutover.
15. **Janela de publicação.** Regra do dono: publicar só entre 22h e 6h (Brasília) e nunca perder acesso do cliente ou da equipe; planejar o cutover nessa janela com rollback.

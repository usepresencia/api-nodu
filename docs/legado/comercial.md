# Requisitos: Painel Comercial e Passagem Comercial → Operação

Levantamento feito sobre o legado `erp-presencia` (somente leitura) para a reescrita em NestJS + DDD + Prisma (`api-nodu`) e Next.js BFF (`web-nodu`), com login central OIDC da Presencia no lugar do Supabase Auth.

Convenções deste documento:
* "Spec" = `ESPECIFICACAO.md`; "Hist" = `docs/HISTORICO_E_DECISOES.md`; "CL" = `CHANGELOG.md`; "HO" = `HANDOFF.md`.
* Caminhos de código são relativos à raiz do legado. `app/(app)` aparece abreviado como `app/`.
* Quando o código diverge da spec, o requisito descreve o **código** (o que está em produção) e a divergência vai na coluna Observação.
* Prazos em "horas úteis" e "dias úteis" pulam sábado, domingo e feriados da tabela `feriados` (`lib/dias-uteis.js`, fuso `America/Sao_Paulo`).

---

## 1. Contexto

1. O Comercial trata leads de duas estratégias separadas: **A** (negócios locais de bem-estar, método PULSO) e **B** (infoprodutores e criadores, método PROVA). A estratégia é a primeira escolha do cadastro e define o método do futuro cliente.
2. Todo lead percorre as etapas **Banco → Semana → Leads do dia → Contatado**, com meta semanal editável por estratégia e tratamento das "sobras" da semana anterior.
3. Na A, o Comercial faz a **pré-análise** e o **Exame P e U** (8 critérios, nota 0 a 5, índice /40), gera um relatório do pré-exame (imagem para WhatsApp e PDF) e monta um **dossiê** de 10 itens para o Operacional.
4. Na B, o lead é classificado em um **perfil** automático, passa pelo **filtro de entrada** (call de 30 min, 3 perguntas), recebe **proposta** (Diagnóstico R$ 497 ou Sprint) e tem pagamentos registrados no próprio lead.
5. Em 15/11/2026 o dono decidiu que "o Comercial é tratamento de leads, não CRM": cadência de 14 dias, marcos de funil, números de sexta e os módulos próprios da B (prospecção por canal, calls, objeções, caixa, capacidade) saíram das telas, mas dados e parte do código ficaram.
6. Fechada a venda, o Comercial envia a **Ficha de passagem** (campos comuns + extras por método). Uma função atômica cria ou reutiliza o **Cliente**, cria a **Jornada** e, no PULSO, congela o Exame P e U e cria o Exame #2 completo com P e U copiados.
7. A **fila de passagens** é compartilhada entre Comercial e Operacional, em 8 estágios derivados (aceite, devolução, contrato, conferência, assinatura, pagamento, D0, cliente). Só Estratégia/Admin aceitam ou devolvem; o Comercial acompanha até o D0.
8. Há ferramentas de apoio: detecção de duplicados (A+B), importação do artefato comercial antigo (JSON), exportação CSV, exportação para o CRM Presencia e uma API externa v1 (coberta por outro agente; aqui só as regras compartilhadas de `lib/comercial/leadsCore.js`).
9. Segurança no legado: guarda de página por papel, regra repetida em server action e RLS no Postgres (Supabase). Nada é apagado: tudo é arquivado (`arquivado_em`).
10. Em produção há ao menos 112 leads reais de Toledo (estratégia A, 16 contatados, com toques e histórico) importados do artefato; Marechal, Patos de Minas e a base B ficaram de fora de propósito (CL, Fase 16).

---

## 2. Modelo de dados

### 2.1 Tabelas da área

| Tabela | Colunas principais | Relações | Migrações |
|---|---|---|---|
| `leads` | `id`, `estrategia` (A/B), `nome`, `categoria`, `telefone`, `whatsapp`, `instagram`, `site`, `email`, `etapa`, `semana` (segunda-feira), `dia`, `dia0` (data do contato), `prep` (jsonb), `trilha` (1..3, legado), `funil` (jsonb), `fim` (`nao`/`nutricao`), `motivo_fim`, `observacoes`, `ja_tem_agencia`, `ja_tem_quem_faca`, `fit`, `canal`, `responsavel_id`, `created_by`, `crm_id`, `crm_estagio`, `crm_sync_em`, `origem_id` (único), `extras` (jsonb), `cliente_id`, `arquivado_em`. **B:** `perfil`, `produto_tipo`, `plataforma`, `seguidores`, `link_pagina`, `tem_vsl`, `anuncia`, `vendas_3m`, `verba_mensal`, `provas`, `objecao_id`, `objecao_frase`, `entrada` (jsonb), `entrada_resultado`, `entrada_motivo`, `call_em`, `proposta` (jsonb). **Cadastro completo:** `cnpj` (só dígitos), `razao_social`, `decisor_nome`, `decisor_cargo`, `decisor_whatsapp`, `decisor_email`, `google_url`, `youtube_url`, `facebook_url`, `tiktok_url`, `endereco`, `google_nota` (0..5), `google_avaliacoes`, `origem`. **Agência e plano:** `agencia_nome`, `agencia_contato`, `agencia_obs`, `plano_interesse` (texto com o NOME do plano). **API:** `google_place_id`, `revisao` | `cidade_id`→`cidades`, `nicho_id`→`nichos` (A), `nicho_b_id`→`nichos_b` (B), `objecao_id`→`objecoes`, `cliente_id`→`clientes`, `responsavel_id`/`created_by`→`profiles` | 0004, 0006, 0009, 0040, 0043, 0045, 0076; FK de cliente em 0012 |
| `cidades` | `nome`, `uf`, `lat`, `lng`, `osm_id`, `origem_id`, `extras`, `arquivado_em`; único `(lower(nome), uf)` | compartilhada por A e B | 0004, 0006, 0040 |
| `nichos` (A) | `cidade_id`, `nome`, `meta`, `ticket`, `esgotado`, `origem_id`, `extras`; único `(cidade_id, lower(nome))` | `cidades` | 0004, 0006 |
| `nichos_b` | `nome`, `meta` (>= 0), `esgotado`, `created_by`, `arquivado_em`; único `lower(nome)` entre ativos | sem cidade | 0043 |
| `lead_toques` | PK `(lead_id, toque)`, `toque` em `d0,d1,d2,d4,d7,d9,d11,d14`, `feito_em`, `por`, `nota` | `leads` | 0004 (hoje só `d0` é gravado) |
| `lead_eventos` | `id` (identity), `lead_id`, `tipo`, `dados` (jsonb), `por`, `criado_em` | `leads` | 0004 |
| `exames` | `lead_id`, `cliente_id`, `jornada_id`, `tipo`, `numero`, `ciclo_id`, `origem`, `status` (`rascunho`/`final`), `camadas_avaliadas` (camada_t[]), `responsavel_id`, `realizado_em`, `congelado`, `extras`; índice único: 1 exame `comercial` por lead | `leads`, `clientes`, `jornadas` | 0004, 0006, 0012 |
| `exame_notas` | PK `(exame_id, criterio)`, `criterio` `^[PULSO][1-4]$`, `nota` 0..5 ou nula, `observacao`, `print_id` | `exames`, `arquivos` | 0004 |
| `exame_pontos` | `exame_id`, `tipo` (`positivo`/`oportunidade`), `camada`, `texto`, `ordem`, `tag`; único `(exame_id, ordem)` | `exames` | 0004, 0005, 0006 |
| `objecoes` | `metodo` (`pulso`/`prova`), `trava`, `como_aparece`, `risco` (Alto/Médio/Baixo), `mitigacao`, `ativo`; semente de 7 travas (Anexo 24.9) | `leads.objecao_id` | 0009 |
| `lead_pagamentos` | `lead_id`, `tipo` (`diagnostico`,`sprint`,`criacao`,`gestao`), `valor` >= 0, `status` (`previsto`,`pago`,`reembolsado`), `pago_em`, `entrega_em`, `nota`, `created_by` | `leads` | 0009 |
| `crm_sync_log` | `lead_id`, `cliente_id`, `operacao`, `status`, `tentativas`, `erro`, `payload_hash`, `crm_task_id`, `idempotency_key` (único), `payload`, `atualizado_em` | lógica | 0004, 0013 |
| `arquivos` (prints e documentos do lead) | `lead_id`, `cliente_id`, `categoria` (`print`, `documento`...), `caminho`, `nome`, `mime`, `bytes`, `uploaded_by`, `arquivado_em`; bucket privado `prints` (8 MB, png/jpeg/webp/gif) | `leads` | 0001, 0036, 0047 |
| `produtos` | `id` texto, `nome`, `metodo`, `tipo` (`unico`/`mensal`), `preco`, `ordem`, `ativo`, `config`, `fluxo_modelo_id` | `jornadas`, `passagens` | 0012 (semente: visao 997, tracao 1799, escala 2890, landing 995, site 1699, prova_diagnostico 497, prova_sprint 2900, prova_gestao 1500, prova_criacao 2500) |
| `planos` | `id`, `nome`, `preco`, `tipo`, `inclui_trafego`, `camadas`, `recomendado`, `ativo` | usado só como lista do "plano de interesse" | 0001 |
| `clientes` | `nome`, `razao_social`, `documento` (único, 11 ou 14 dígitos), `responsavel`, `email` (único, minúsculo), `whatsapp_decisor`, `status`, `metodos` (metodo_t[]), `estrategista_id`, `performance_id`, `risco`, `extras` | `jornadas`, `passagens`, `leads.cliente_id` | 0012, 0046 (RLS) |
| `jornadas` | `cliente_id`, `produto_id`, `metodo`, `d0`, `status`, `responsavel_id`, `origem_jornada_id` | `clientes`, `produtos` | 0012 |
| `passagens` | `lead_id`, `cliente_id`, `jornada_id`, `produto_id`, `valor`, `dia_vencimento` (1..28), `forma_pagamento`, `documento`, `responsavel`, `email`, `decisor_whatsapp`, `prometido`, `frases_dor`, `extras` (jsonb), `enviada_por`, `enviada_em`, `situacao`, `aceita_por`, `aceita_em`, `devolucao_motivo`, `arquivado_em`; único `(lead_id, produto_id)` | `leads`, `clientes`, `jornadas`, `produtos` | 0012, 0044, 0046 |
| `config` (chaves da área) | `meta_semana` `{a,b}`, `modulos_comercial` `{a_followup:false}`, `cotas_b`, `metas_b`, `caixa_b` | | 0009, 0011, 0043 |
| `alertas` (uso) | tipos `passagem`, `passagem_devolvida`, `dia_parado`, `semana_vazia` | `leads`, `clientes` | 0012, 0028, 0042 |
| `integracao_tokens`, `integracao_uso` | API v1 (outro agente) | | 0076 |

Funções e gatilhos no banco: `enviar_passagem(jsonb)`, `decidir_passagem(uuid, boolean, text)` (0012), `bloquear_exame_congelado()` em `exame_notas` e `exame_pontos` (0004), `pode_ler_comercial()`, `pode_editar_comercial()` (0004), `comercial_ve_jornada()`, `so_comercial()` (0046), `nomes_de_perfis()` (0041), `audit_trigger` em `leads`, `lead_pagamentos`, `clientes`, `jornadas`, `passagens`, trecho de `gerar_alertas` (0028 e 0042), `confirmar_d0` (0015, alterada em 0038 e 0044; fronteira com o Operacional).

### 2.2 Enums e estados

| Enum / domínio | Valores | Onde |
|---|---|---|
| `estrategia_t` | `A`, `B` | 0001 |
| `etapa_lead_t` | `banco`, `semana`, `dia`, `contatado` | 0004 |
| `exame_tipo_t` | `comercial`, `completo`, `checkup`, `reexame` | 0004 |
| `camada_t` | `P`, `U`, `L`, `S`, `O` | 0001 |
| `metodo_t` | `pulso`, `prova`, `avulso` | 0012 |
| `cliente_status_t` | `passagem`, `contrato_cobranca`, `aguardando_d0`, `onboarding`, `exame`, `plano`, `execucao`, `ritmo`, `reexame`, `pausado`, `encerrado` | 0012 |
| `jornada_status_t` | `ativa`, `pausada`, `concluida`, `cancelada` | 0012 |
| `passagens.situacao` | `nova` → `aceita` ou `devolvida`; `devolvida` → `nova` (reenvio) | 0012 |
| Estágio derivado da fila | `enviada` (Aguardando aceite), `devolvida`, `contrato`, `conferencia`, `assinatura`, `pagamento`, `d0` (Confirmar o D0), `cliente` (Virou cliente) | `lib/passagem/estagio.js` |
| `leads.fim` | `nao` (Disse não), `nutricao` | 0004 |
| `leads.revisao` | `aguardando_revisao`, `revisado` | 0076 |
| `leads.perfil` (B) | `ja_vende`, `audiencia`, `sem_nada` | 0009 |
| `leads.produto_tipo` (B) | `infoproduto`, `mentoria`, `app`, `saas` | 0009 |
| `leads.entrada_resultado` (B) | `entra`, `ressalva`, `nao` | 0009 |
| `leads.canal` (B, só no código) | `instagram`, `youtube`, `plataformas`, `comunidades`, `rede_quente` | `lib/prova/comercial.js` |
| `lead_pagamentos.tipo` / `status` | `diagnostico`, `sprint`, `criacao`, `gestao` / `previsto`, `pago`, `reembolsado` | 0009 |
| `exames.status` | `rascunho`, `final` | 0004 |
| `lead_toques.toque` | `d0`, `d1`, `d2`, `d4`, `d7`, `d9`, `d11`, `d14` | 0004 |
| Tipos de `lead_eventos.tipo` gravados | `criado`, `importado`, `etapa`, `estrategia_mudada`, `preparo`, `toque`, `toque_desfeito`, `marco`, `marco_desfeito`, `exame_salvo`, `exame_reaberto`, `dados_editados`, `revisado`, `anotacao`, `prints`, `crm_enviado`, `passagem` (gravado pelo banco), `passagem_aceita`, `passagem_devolvida`, `encerrado`, `reaberto`, `arquivado`, `filtro_entrada`, `proposta`, `cliente_disse_sim`, `pagamento`, `entrega_diagnostico` | actions e 0012 |

Formatos dos campos jsonb:
* `prep`: `{ analise: bool }` hoje; legado `{ olhar, cnpj, anotar, gravar, trilha }`.
* `funil` A (legado): `{ resp, int, apr, prop, venda: {em, por} }`; funil B: `{ contato, resp, call, prop, diag, sprint: {em, por} }`.
* `entrada` (B): `{ aceitaAparecer, queGarantia, temDemandaOuProva: 'sim'|'nao'|'', p1, p2, p3 }`.
* `proposta` (B): `{ produto, preco, parcelas, lancamento, em, sim_em }`.
* `passagens.extras`: chaves de `lib/passagem/campos.js` (`video_url`; `publico`, `preco_atual`, `vendas_3m`, `provas`, `plataforma`, `perfil`, `verba_mensal`, `resposta_1..3`, `objecao_frase`, `link_pagamento`; `escopo`, `prazo_prometido`, `referencias`, `dominio_hospedagem`, `responsavel_conteudo`).

---

## 3. Requisitos

### 3.1 Requisitos funcionais (RF)

| ID | Tipo | Descrição | Origem | Observação |
|---|---|---|---|---|
| RF-063 | RF | Cadastrar lead da Estratégia A com: nome, razão social, CNPJ, categoria, endereço, origem, telefone, WhatsApp, e-mail, decisor (nome, cargo, WhatsApp, e-mail), Instagram, site, Google, YouTube, Facebook, TikTok, nota e avaliações do Google, seguidores, cidade, nicho (da cidade), "já tem agência" (nome, contato, observação) e observações. O lead nasce em `banco`, com `responsavel_id` e `created_by` do usuário, e gera evento `criado` (origem `manual`). | Spec RF-COM-02; `app/comercial/actions.js` (`criarLeadCompleto`), `lib/comercial/leadsCore.js` (`lerLead`, `criarLeadNoBanco`), `components/FormLead.js` | Só "Empresa" vem aberta no formulário; os demais grupos são recolhíveis (CL 08/12). `criarLead` antigo (schema reduzido) ficou sem uso. |
| RF-064 | RF | Cadastrar lead da Estratégia B com os campos gerais da A (exceto agência) mais: canal, nicho B, cidade, tipo de produto, plataforma, seguidores, link da página de vendas, tem VSL (sim/não/não sei), anuncia (sim/não/não sei), vendas dos últimos 3 meses, verba mensal e provas existentes. O perfil é calculado na gravação (RN-075). | Spec RF-COM-13; `app/comercial/b/actions.js` (`criarLeadCompletoB`, `lerLeadB`) | Campos de objeção (`objecao_id`, `objecao_frase`) existem no banco mas não há campo na tela. |
| RF-065 | RF | Editar todos os dados do lead (A ou B) em "Editar todos os dados", registrando evento `dados_editados`; na B o perfil é recalculado. | `salvarDadosLead`, `salvarDadosLeadB` | A edição não avisa duplicado (só o cadastro avisa). |
| RF-066 | RF | No cadastro (A ou B), procurar possíveis duplicados nas duas estratégias e, se houver, bloquear a criação mostrando até 6 leads parecidos com o motivo; permitir criar marcando "Criar mesmo assim". | CL 15/11; `lib/comercial/duplicadosServidor.js` (`acharDuplicadosDoLead`) | Regras em RN-066. |
| RF-067 | RF | Tela "Leads repetidos": listar grupos de possíveis duplicados (A+B) por motivo, com estratégia, etapa, data de criação e dados que bateram, link para cada lead e botão "Excluir este" (arquiva com motivo `duplicado`). | `app/comercial/duplicados/page.js`, `arquivarDuplicado` | `/comercial/a/duplicados` redireciona para cá. |
| RF-068 | RF | Tela única "Leads": escolher estratégia (A "Bem-estar (PULSO)" ou B "Infoprodutos (PROVA)") e aba de etapa (Todos, Banco, Semana, Hoje, Contatados), com busca por nome, filtro por cidade, filtro por nicho (só B), contador e paginação de 120 cartões. Atalhos para Exames P e U e Cidades e nichos. | `app/comercial/leads/page.js`, `components/ListaLeads.js` | Spec RF-COM-02 pedia filtros por nicho (A), fase, exame e CRM e **seleção em massa**: não existem no código. Botão "Semana anterior" da paginação na verdade volta uma página (rótulo errado). |
| RF-069 | RF | Cartão do lead nas listas: nome, categoria, cidade, canal (B), nicho, chips (Contatado, Tem agência, Disse não/Nutrição, Fora do filtro na B), links rápidos, barra "cadastro X%" e ações por etapa: Banco "Para a semana"; Semana "Para o dia" e "Voltar ao banco"; Dia "Tratar e contatar" (A) ou "Marcar contatado" (B) e "Voltar à semana"; Contatado "Abrir dossiê"/"Abrir lead"; sempre "Passar p/ A" ou "Passar p/ B" com confirmação. | `components/CartaoLead.js`, `ListaLeads.js` | |
| RF-070 | RF | Mover lead entre `banco`, `semana` e `dia` (somente leads da própria estratégia), gravando evento `etapa` com `de` e `para`. | Spec RF-COM-03; `moverEtapa`, `moverEtapaB` | "Montar o dia equilibrando nichos" da spec não existe. |
| RF-071 | RF | Painel "Semana" por estratégia: quantos leads desta semana contra a meta (barra e "faltam N"), editar a meta, mostrar as sobras de semanas anteriores e, se houver, "Trazer para esta semana" ou "Devolver ao banco" em massa. | CL "cartões, semana com meta"; `components/PainelSemana.js`, `app/comercial/semana-actions.js` | Regras em RN-063. |
| RF-072 | RF | Estratégia A: marcar "Pré-análise realizada" e escolher o "Plano de interesse" (lista de `planos` ativos ordenada por preço), gravando evento `preparo`. | CL 15/11 e 17/11; `salvarPreparo` | Substituiu o preparo de 7 minutos (Olhar 2, CNPJ 1, Anotar 1, Gravar 3) e a escolha de Trilha 1/2/3 da spec RF-COM-04/08. |
| RF-073 | RF | Marcar lead como contatado: A pelo botão da ficha (exige pré-análise); B pelo cartão ou pela ficha (sem exigência). | `abordar`, `contatarB` | Regras em RN-061. Na A o envio automático ao CRM no primeiro contato (CL Fase 16) **não está mais no código**. |
| RF-074 | RF | Encerrar lead como "Nutrição" ou "Disse não" com motivo, e reabrir depois (A e B), com eventos `encerrado` e `reaberto`. | Spec RF-COM-06; `encerrar`, `reabrir` | O lead encerrado continua nas listas (só ganha chip). |
| RF-075 | RF | Registrar "Anotações e acordos" do lead A (texto livre até 5.000 caracteres), com evento `anotacao`. | CL Fase 3; `salvarAnotacoes` | Na B as observações ficam só no formulário de dados. |
| RF-076 | RF | Excluir (arquivar) lead com confirmação; o lead some das listas e continua guardado. | `arquivarLead`, `arquivarLeadB` | Não há tela para restaurar lead arquivado. |
| RF-077 | RF | Passar o lead para a outra estratégia (A⇄B) mantendo cadastro, anotações, prints e histórico; dados específicos do método ficam guardados e escondidos na outra estratégia. | CL "Estratégia B separada"; `mudarEstrategia`, `components/MudarEstrategia.js` | A etapa e a semana não são alteradas na troca. |
| RF-078 | RF | Mostrar aviso "Veio do agente: aguardando sua revisão" quando `revisao = aguardando_revisao` e botão "Marcar como revisado" (evento `revisado`). | CL API v1; `marcarRevisado` | A API v1 é de outro agente. |
| RF-079 | RF | Exibir "Rastreamento do lead": até 200 eventos mais recentes com frase legível, data/hora e autor ("Agente (nome do token)", nome da pessoa, "Equipe" ou "Sistema"). | CL 15/11; `components/LinhaDoTempo.js`, `lib/comercial/eventos.js` | Tipos da B (`filtro_entrada`, `proposta`, `cliente_disse_sim`, `pagamento`, `entrega_diagnostico`) e o tipo `passagem` gravado pelo banco caem no texto genérico; `eventos.js` espera `passagem_enviada`, que nunca é gravado. |
| RF-080 | RF | Anexar prints ao lead (escolher arquivo ou colar com Ctrl+V), listar miniaturas com link assinado e "Tirar" print (arquiva) com confirmação. | CL 13/11; `gravarPrints`, `removerPrint`, `components/PrintsLead.js`, migração 0036 | |
| RF-081 | RF | Guardar documentos nomeados do lead (ex.: "Respostas do formulário", "Proposta", "Contrato sem assinatura", "Contrato assinado"). | CL 17/11; `components/Documentos.js`, migração 0047 | Componente compartilhado com o cliente. |
| RF-082 | RF | Exame P e U do lead A: 8 notas (P1 a P4, U1 a U4) de 0 a 5 com observação por critério, 1 ponto positivo e 2 oportunidades, salvar tudo ou só um pilar, notas desmarcáveis, resultado ao vivo e cores por faixa. | Spec RF-COM-07; `gravarExamePU`, `components/ExameForm.js` | Spec pedia "print colado" por critério (`exame_notas.print_id`): não usado; prints ficam no lead. |
| RF-083 | RF | Tela "Exames P e U": até 200 exames comerciais em cartões, ordenados pela data, com pontos /40, barra, "Completo"/"Parcial" e "Congelado"/"Em preenchimento". | `app/comercial/a/exames/page.js` | Não filtra exames de leads arquivados. |
| RF-084 | RF | Reabrir para edição um Exame P e U congelado, com evento `exame_reaberto`. | CL 13/11; `reabrirExame` | Diverge de RN-COM-3 da spec (P e U congelados depois da passagem). Reabrir não descongela nem altera o Exame #2 do cliente. |
| RF-085 | RF | Gerar o relatório do pré-exame para o lead: imagem 1080x1350 (ver ou baixar) e PDF de 1 página, com nota /100, faixa, ponto forte, maior oportunidade e as camadas L, S e O "em breve" sem nota. | CL 13/11 e 17/11; `app/api/comercial/lead/[id]/imagem`, `.../pdf`, `lib/comercial/preExame.js` | Regras em RN-069. Imagem com a marca "Presencia" fixa no código. |
| RF-086 | RF | Mostrar na ficha do lead A os cartões "Resumo do contato" (exame comercial /100, exame PULSO, plano de interesse, CRM "No CRM"/"Na fila") e "Índice comercial P + U" (número, faixa, barras por camada). | CL Fase 16; `app/comercial/lead/[id]/page.js` | "Exame PULSO" aparece sempre "sem exame" (fixo). |
| RF-087 | RF | Mostrar o "Dossiê e passagem ao Operacional" do lead A: percentual, itens feitos/faltando com dica, estágio da entrega quando há passagem e botão "Enviar ao Operacional"/"Ver ficha de entrega". | CL 15/11; `lib/comercial/dossie.js` | Regras em RN-071. A B não tem dossiê. |
| RF-088 | RF | Painel do Comercial com filtro Tudo/A/B: saudação, "X de Y leads na semana", contatados, sobras, botões Novo lead A/B e Entregas; KPIs (leads ativos, contatados, exames P e U com índice médio); funil "Do lead ao cliente"; rosca por etapa; barras por cidade (8) e nicho (8); atividade recente (7 leads). | CL "painel único com filtro"; `app/comercial/page.js` | Regras de contagem em RN-096. `/comercial/b` redireciona para `/comercial?e=B`. |
| RF-089 | RF | Cidades e nichos da A: buscar cidade com sugestão (OpenStreetMap) para cadastrar com lat/lng, mapa com bolhas por quantidade de leads e cor por % contatado, KPIs, editar/arquivar/reativar cidade, criar/editar/arquivar nicho com meta e "esgotado", cobertura por nicho e lista de nichos abaixo da meta. | Spec RF-COM-09; `app/comercial/a/cidades/page.js`, `cidades-actions.js`, `components/MapaCidades.js`, `BuscaCidade.js` | |
| RF-090 | RF | Nichos da B: criar, editar (nome, meta, esgotado) e arquivar; ver leads B por cidade. | CL "Estratégia B separada"; `app/comercial/b/nichos/page.js`, `nichos-actions.js` | |
| RF-091 | RF | Exportar leads em CSV: "Só esta lista" (etapas da aba, busca, cidade, nicho) ou "Todos os leads da Estratégia X". | `app/api/comercial/leads/exportar/route.js`, `lib/comercial/exportar.js` | Regras em RN-092. |
| RF-092 | RF | Importar o pacote JSON do artefato comercial antigo em dois passos: "Conferir arquivo" (resumo: leads A/B, cidades, exames) e "Importar" (contagem do que foi gravado e do que já existia); link para baixar um JSON de exemplo. | Spec §17.3; `app/comercial/importar/*`, `lib/importacao/artefato.js` | Spec e Hist citam CSV para leads novos: **não existe** no código. Prints do artefato não são importados. |
| RF-093 | RF | "Exportar tudo para o CRM" nas abas Hoje e Contatados (A e B): cria o que falta, vincula o que já existe, atualiza o que mudou e informa totais; processa 20 por clique ("Faltam N: clique de novo"). | CL Fase 16; `app/comercial/crm/actions.js` (`exportarEtapa`), `lib/crm/servidor.js` | Regras em RN-091. |
| RF-094 | RF | Tela CRM: status da conexão, contadores de leads A e B ligados/não ligados, últimos 5 erros do `crm_sync_log` e lote de Toledo ("conferir" 40 e "enviar" 20). | `app/comercial/crm/page.js`, `LoteCrm.js` | Fora do menu atual. Lote fixo para a cidade "Toledo" (ação pontual de migração). |
| RF-095 | RF | Lead B: registrar o filtro de entrada e a call de venda (30 min): 3 perguntas sim/não/"não perguntei" (aceita aparecer, quer garantia, tem demanda ou prova), respostas livres às 3 perguntas da call, resultado e motivo; mostrar a frase do método e o aviso "quem não entra". | Spec RF-COM-14; `salvarEntrada` | Regras em RN-076. |
| RF-096 | RF | Lead B: exibir o perfil classificado (decisão, nome, chance de validar, verba típica). | Spec RF-COM-13; `lib/prova/comercial.js` (`PERFIS`) | |
| RF-097 | RF | Lead B: registrar proposta (produto e parcelas), mostrar vagas de lançamento do Sprint, data/hora da proposta, prazo de decisão e botão "Copiar proposta" com texto pronto. | Spec RF-COM-15; `salvarProposta`, `textoProposta` | Regras em RN-077. |
| RF-098 | RF | Lead B: botão "Cliente disse sim" (exige proposta) e selo "mandar o link de pagamento até ..." (laranja; vermelho "Atrasado" se vencido) enquanto não houver Diagnóstico ou Sprint pago. | Spec RF-COM-16; `clienteDisseSim` | Sem alerta na central de alertas; só o selo na tela. |
| RF-099 | RF | Lead B: registrar pagamento (tipo, valor, data, nota) e listar pagamentos; no Diagnóstico pago, registrar a data de entrega e mostrar o crédito de R$ 497 com dias restantes. | Spec RF-COM-16; `registrarPagamento`, `registrarEntregaDiagnostico` | Grava em `lead_pagamentos`, **não** em `financeiro_lancamentos`; o D0 da passagem depende do financeiro da jornada (risco de lançamento em dobro). |
| RF-100 | RF | Ficha de passagem (A ou B): escolher produto fechado (filtrado pela estratégia), valor (sugere o preço do produto), dia de vencimento (só produto mensal), forma de pagamento, CPF/CNPJ, responsável, e-mail, WhatsApp do decisor, "o que foi prometido na call", "frases exatas do cliente sobre a dor" e os campos extras do método; pré-preencher com o que o lead já tem. | Spec §9.1; `components/PassagemView.js`, `FichaPassagemForm.js`, `lib/passagem/campos.js` | Extras PULSO só têm "link do vídeo-diagnóstico" (spec pedia plano, trilha e cadência). Sprint direto não tem "aceite do filtro" nem "preço 2.900/2x/2.400" específicos. Ver RN-080. |
| RF-101 | RF | Enviar a ficha ao Operacional numa operação atômica que cria ou reutiliza o cliente, cria a jornada e a passagem, prepara os exames (PULSO) e registra evento no lead. | Spec RN-PAS-2, RN-PAS-3; `app/comercial/passagem/actions.js`, função `enviar_passagem` (0012) | Regras em RN-082, RN-083, RN-084. |
| RF-102 | RF | Na tela da passagem do lead, listar as passagens já enviadas com produto, data/hora e situação (com motivo, se devolvida) e permitir corrigir e reenviar a ficha devolvida ou não aceita. | Spec RN-PAS-5; `PassagemView.js` | Na A, depois do envio `lead.cliente_id` é preenchido e a ficha do lead esconde o botão da passagem: o Comercial só chega à correção digitando a URL (`/comercial/lead/{id}/passagem`). Na B o botão aparece sempre. |
| RF-103 | RF | Fila "Entregas ao Operacional" (para Comercial e Operacional): filtro Tudo/A/B, KPIs (Aguardando, Aguardando aceite, Contrato e pagamentos, Aguardando pagamento, Confirmar o D0, Viraram cliente), quadro com 8 colunas de estágio e cartões com nome, selo A/B, produto, método, valor (se pode ver financeiro), cidade, dias desde o envio, "Falta: ..." e motivo da devolução; até 300 passagens. | Spec §9.3; `app/passagens/page.js`, `lib/passagem/estagio.js` | Spec pedia "vendedor" e "prazo restante": não exibidos. Só-Comercial não vê a coluna "Virou cliente". `/operacional/passagens` redireciona para `/passagens`. |
| RF-104 | RF | Ações nos cartões da fila: "Ver lead"; "Fazer contrato e cobrança", "Conferir contrato", "Marcar contrato assinado", "Dar baixa no pagamento", "Abrir cliente" (abrem a aba certa do cliente e jornada); "Aceitar o cliente" e "Devolver ao Comercial" (motivo) em `enviada`; "Confirmar D0 agora" em `d0`; "Excluir" (arquivar) passagem. | `app/passagens/page.js`, `app/operacional/actions.js` | Aceitar, devolver, confirmar D0 e excluir só para quem tem nível completo no Operacional. |
| RF-105 | RF | Estratégia/Admin aceitam a passagem ou devolvem com motivo; a devolução alerta o vendedor que enviou. | Spec RN-PAS-4; `decidir_passagem` (0012) | Regras em RN-085. |
| RF-106 | RF | Excluir (arquivar) uma passagem arquiva também o cliente criado por ela, suas jornadas e o que depende dele. | CL 13/11; `arquivarPassagem` | Fronteira com o Operacional (`arquivarClienteCompleto`). |
| RF-107 | RF | Alertas do Comercial e da passagem: "Passagem sem resposta há mais de 2 h" (Estratégia), "Passagem devolvida: motivo" (vendedor), "lead parado em Leads do dia" (diário) e "semana sem leads" (segunda 9h). | CL 15/11; 0012, 0028 (bloco 9), 0042 | Os blocos `dia_parado` e `semana_vazia` foram aplicados direto no banco; 0042 é só `select 1` (**corpo não versionado**). |
| RF-108 | RF | (Desligado) Cadência de 14 dias da A: toques D0 a D14 com data, situação (feito, hoje, atrasado, futuro) e marcar/desmarcar toque. | Spec RF-COM-05, §24.2; `lib/pulso/cadencia.js`, `marcarToque` | Removido da tela em 15/11 ("follow-up fica no CRM"); `config.modulos_comercial.a_followup = false`. Decisão pendente: não portar. |
| RF-109 | RF | (Desligado) Marcos do funil da A (Respondeu, Interessado, Apresentação, Proposta, Venda) com data/hora/autor, e Venda abrindo a ficha de passagem. | Spec RF-COM-06, RN-COM-5; `marcarMarco` | Ação sem tela. RN-COM-5 ("Venda · passagem pendente" com alerta) não implementada. |
| RF-110 | RF | (Fora do menu) "Números de sexta" da A: tabela do funil contra metas e ajustes sugeridos. | Spec RF-COM-10, §24.4; `app/comercial/a/numeros/page.js` | Tela acessível só pela URL (HO). Depende do funil desligado. |
| RF-111 | RF | (Removido) Painel B próprio, Prospecção por canal com cotas, Calls, Objeções, Números da B, Painel de caixa e meta, Capacidade. | Spec RF-COM-11, 12, 17, 18, 19, 8.5 | Telas viraram redirecionamentos; funções só vivem nos testes (`lib/prova/comercial.js`). Tabela `objecoes` e config `cotas_b`, `metas_b`, `caixa_b` continuam no banco. |
| RF-112 | RF | (Não implementado) Selo "Cliente" em lead que já é cliente e "nova venda" criando nova jornada a partir do mesmo lead. | Spec RN-COM-6 | Hoje o lead com `cliente_id` some das listas; a reutilização de cliente acontece só por documento/e-mail na passagem de outro lead. |
| RF-113 | RF | (Não implementado) Integração CRM nos contratos `enviar_relatorio` (exame P e U) e `status` (estágio do CRM exibido) e webhook de volta. | Spec §17.1, 17.2, RF-COM-21 | Só existe envio/atualização de lead; `crm_estagio` é preenchido pelo próprio ERP. |

### 3.2 Regras de negócio (RN)

| ID | Tipo | Descrição | Origem | Observação |
|---|---|---|---|---|
| RN-059 | RN | Cada lead pertence a exatamente uma estratégia (`A` ou `B`). A troca de estratégia só é permitida se o lead não tiver `cliente_id`; trocar para a mesma estratégia é erro; gera evento `estrategia_mudada {de, para}`. Ações da A recusam lead B e vice-versa ("Use as telas da B/A"); a ficha da A redireciona lead B para a ficha da B. | Spec RN-COM-1; `semana-actions.js`, `actions.js`, `b/actions.js` | |
| RN-060 | RN | Transições de etapa: `banco` limpa `semana` e `dia`; `semana` grava `semana = segunda-feira da semana atual` e `dia = null`; `dia` grava `semana` atual e `dia = hoje`; `contatado` só pela ação de contato. Datas calculadas no fuso `America/Sao_Paulo`. Na B, `moverEtapaB` aceita só `banco`, `semana`, `dia`; na A `moverEtapa` não valida o valor (aceita qualquer etapa do enum). | `moverEtapa`, `moverEtapaB`, `lib/comercial/semana.js` | Validar o valor da etapa na A na reescrita. |
| RN-061 | RN | Contato: (A) exige `prep.analise = true` (ou os 4 itens legados `olhar`, `cnpj`, `anotar`, `gravar`); grava `dia0 = hoje`, `etapa = contatado`, toque `d0` com `feito_em` e autor e evento `toque {toque:'d0'}`; se `dia0` já existe, não faz nada. (B) sem pré-requisito; grava `etapa = contatado`, `dia0 = hoje`, `funil.contato = {em, por}` (mantém o anterior) e evento `toque d0`; idempotente por `dia0`. Lead B "fora do filtro" também pode ser contatado. | CL 15/11; `abordar`, `contatarB` | Spec RF-COM-04 exigia preparo de 7 min e Trilha. |
| RN-062 | RN | Lead com agência **não** é bloqueado de entrar na semana: apenas guarda os dados da outra agência e mostra chip "Tem agência". | CL 17/11 ("lead com agência não bloqueia") | Diverge da spec RN-COM-2 (A) e da ordenação padrão "menos já tenho quem faça" (8.1), que não existe. |
| RN-063 | RN | Semana: meta padrão A = 100 e B = 20 leads/semana, editável (inteiro de 0 a 5.000; valor inválido no banco cai no padrão), guardada em `config.meta_semana`. "Desta semana" = leads em `semana` ou `dia` com `semana` >= segunda atual; "sobras" = leads em `semana`/`dia` com `semana` < segunda atual (ativos, sem cliente). "Trazer" põe `etapa = semana`, `semana = atual`, `dia = null`; "Devolver" põe `banco` e limpa datas; ambos geram evento `etapa {de:'sobra'}` por lead (limite 5.000). | `lib/comercial/semana.js`, `semana-actions.js` | Spec RF-COM-01 tinha meta 100 com distribuição diária 16/25/25/25/9 (não existe). Spec B: 50/semana e 10/dia. |
| RN-064 | RN | Validação do lead: nome com 2+ caracteres; CNPJ, se informado, guardado só com dígitos e válido (14 dígitos, não repetidos, 2 dígitos verificadores módulo 11 com pesos 5..2,9..2 e 6..2,9..2); nota do Google entre 0 e 5; nota, avaliações e seguidores numéricos (erro "precisam ser números"); B: vendas e verba >= 0, canal e tipo de produto dentro das listas. Mensagem por campo (`{campo, mensagem}`). | `lib/comercial/leadsCore.js` (`validarLeadCampos`), `cnpj.js`, `b/actions.js` | Banco também restringe `google_nota` 0..5, `google_avaliacoes` e `seguidores` >= 0. |
| RN-065 | RN | Leitura de seguidores: aceita "45,5 mil", "42.5k", "1,2 mi", "45500", "45.500"; `mil`/`k` = x1.000, `mi`/`m` = x1.000.000; decimal sem unidade ("45,5") = milhar (45.500); separador de milhar (45.500, 1,234,567) = inteiro; vazio = nulo; outro formato = inválido. | CL 17/11; `lib/comercial/numeros.js` | Na B o cadastro usa esse parser; o schema zod antigo usava `parseInt`. |
| RN-066 | RN | Duplicados (A+B juntas, só leads não arquivados e sem cliente, até 10.000): bate por (1) mesmo `google_place_id`; (2) telefone, WhatsApp ou WhatsApp do decisor normalizados (só dígitos, tira `55` quando > 11 dígitos, ignora o nono dígito, mínimo 8 dígitos); (3) Instagram sem URL, `@` e parâmetros; (4) CNPJ de 14 dígitos; (5) link do Google normalizado com mais de 8 caracteres; (6) e-mail ou e-mail do decisor contendo `@`, em minúsculas; (7) domínio do site, ignorando instagram, facebook, linktr.ee, wa.me e whatsapp; (8) nome normalizado (sem acento, minúsculo, só letras e números) com 5+ caracteres; (9) razão social normalizada com 5+ caracteres. No cadastro mostra até 6 leads, juntando os motivos. A API v1 usa só place id, telefone e Instagram. | CL 15/11 e API v1; `lib/comercial/duplicados.js`, `duplicadosServidor.js` | Comparação em memória: não escala. |
| RN-067 | RN | Exame P e U: no máximo 1 exame `tipo = comercial` por lead (índice único), criado sob demanda com `numero = 1`, `camadas_avaliadas = {P,U}`, `realizado_em = hoje`, `origem = 'Exame 1 · origem comercial'`, responsável = usuário. Nota inteira de 0 a 5 ou vazia (vazio = não avaliado); observação opcional por critério; pontos em posições fixas: ordem 0 = positivo, 1 e 2 = oportunidades (upsert por `exame_id, ordem`). Salvar "só o pilar P ou U" não altera os pontos. Cada gravação gera evento `exame_salvo {parte}`. | Spec RF-COM-07, RN-COM-3; `leadsCore.js` (`exameDoLead`, `gravarExamePU`), 0004, 0005 | |
| RN-068 | RN | Índice comercial: pontos P (0 a 20) + pontos U (0 a 20) = 0 a 40; completo quando as 8 notas existem; índice /100 = `round(pontos / 40 * 100)`. Faixas (Anexo 24.1): 0 a 39 "Ritmo baixo" ("Vazamentos graves. O plano começa por estabilizar."), 40 a 69 "Ritmo irregular" ("A base existe, falta constância."), 70 a 89 "Ritmo forte" ("Hora de acelerar alcance e órbita."), 90 a 100 "Ritmo de referência" ("Vira case e prova para o comercial."). Escala da nota: 0 não existe, 1 ainda básico, 2 em evolução, 3 funciona, 4 bom, 5 referência. Critérios P1 Promessa clara, P2 Diferencial, P3 Estética e ativos, P4 Pessoa e prova, U1 Instagram, U2 Google Perfil, U3 Site ou landing, U4 WhatsApp Business (textos "bom/ruim" do Anexo 24.1). Índice médio do painel usa só exames completos. | Spec §24.1, RF-COM-07; `lib/pulso/calculos.js`, `criterios.js` | O cartão "Resumo do contato" e o relatório mostram /100 mesmo com exame parcial (notas vazias contam 0). Cores da tela: >= 70 grafite, >= 40 laranja, abaixo vermelho; na lista de exames >= 70 e >= 45. Os 20 critérios (L, S, O) pertencem ao exame completo do Operacional. |
| RN-069 | RN | Relatório do pré-exame: etiqueta por camada (>= 70% "Forte", >= 50% "Em construção", abaixo "Espaço para crescer"); ponto forte = camada com mais pontos (empate fica P), maior oportunidade = a outra; título e texto positivos por faixa (baixo "Há muito espaço para crescer", irregular "Você já tem uma boa base", forte "Seu negócio já se destaca", referência "Você é referência"); L "Local", S "Conversa", O "Órbita" listados sem nota; PDF marcado como rascunho se incompleto; sem nenhuma nota responde 404 "Preencha as notas do exame P e U primeiro". | CL 13/11 e 17/11; `lib/comercial/preExame.js`, rotas imagem e pdf | |
| RN-070 | RN | Congelamento: exame com `congelado = true` não aceita inserir, alterar ou apagar notas e pontos (gatilho no banco, erro "Exame congelado: não pode mais ser alterado."); a tela desabilita o formulário. "Reabrir exame" põe `congelado = false` e registra `exame_reaberto`. | Spec RN-COM-3; 0004 (`bloquear_exame_congelado`), `reabrirExame` | Decidir se reabrir deve continuar existindo depois da passagem (spec diz congelado; Estratégia revisa no Exame #2). |
| RN-071 | RN | Dossiê do lead A (10 itens, `pct = round(feitos / 10 * 100)`, "pronto" = todos): (1) nome, cidade e categoria; (2) CNPJ válido e razão social; (3) telefone ou WhatsApp; (4) nome do decisor e WhatsApp do decisor ou da empresa; (5) Instagram ou site; (6) pré-análise realizada; (7) Exame P e U com 8/8 notas; (8) plano de interesse (ou trilha legada); (9) etapa `contatado`; (10) anotações preenchidas. Cores: >= 80% grafite, >= 50% cinza, abaixo vermelho. O envio da passagem é permitido com itens faltando (aviso "o Operacional vai ter que perguntar"). Completude dos cartões (5 itens, %): cidade ou nicho B; CNPJ; telefone ou WhatsApp; decisor; Instagram, site ou Google. | CL 15/11; `lib/comercial/dossie.js` | Spec O7 queria "Ficha 100% preenchida". |
| RN-072 | RN | Rastreamento obrigatório: criar, importar, mover etapa, mudar estratégia, pré-análise, contato, exame, reabrir exame, editar dados, anotação, prints, revisão, envio/aceite/devolução da passagem, encerrar, reabrir, arquivar e as ações da B gravam `lead_eventos (lead_id, tipo, dados, por, criado_em)`. Evento feito pela API leva `dados.agente` e aparece como "Agente (nome)". | Spec RN-COM-4, RN-PAS-6; actions, 0012 | Algumas ações (ex.: `removerPrint`, `salvarProposta` mudando funil) não registram tudo; padronizar. |
| RN-073 | RN | Nada é apagado: leads, exames, notas, pontos, objeções, pagamentos, prints, cidades, nichos, passagens e clientes são arquivados via `arquivado_em`; RLS do Comercial não tem política de DELETE. Arquivar duplicado grava evento `arquivado {motivo:'duplicado'}`. Cidade/nicho recriado com o mesmo nome reativa o arquivado "com os leads que ele já tinha". | Hist (regra permanente); 0010; `cidades-actions.js` | |
| RN-074 | RN | Prints: aceitos PNG, JPEG, WEBP e GIF de até 8 MB cada (nome cortado em 120 caracteres); guardados em bucket privado `prints` no caminho `{lead_id}/{uuid}.{ext}` e em `arquivos` com `categoria = print`; exibidos por URL assinada válida por 600 s; evento `prints {quantidade}`. | 0036; `leadsCore.js` (`gravarPrints`) | |
| RN-075 | RN | Perfil B automático (recalculado a cada gravação): `vendas_3m > 0` → `ja_vende` (Prioridade 1, chance 85%, verba R$ 3.000 a R$ 12.000); senão `seguidores >= 1.000` ou tipo de produto informado → `audiencia` (Prioridade 2, entra pelo Diagnóstico, 55%, R$ 1.500 a R$ 6.000); senão `sem_nada` (Diagnóstico pago, depois Criação do produto, 35%, R$ 1.500 a R$ 3.000). | Spec RF-COM-13; `classificarPerfil`, `PERFIS`, `AUDIENCIA_MINIMA` | Spec diz "editáveis em Configurações": hoje fixos no código. |
| RN-076 | RN | Filtro de entrada B: aviso "quem não entra" quando (a) não aceita aparecer, gravar ou seguir roteiro; (b) verba mensal informada < R$ 1.500; (c) quer garantia de faturamento; (d) produto sem demanda nem prova. O aviso não impede nada. Resultado obrigatório `entra`, `ressalva` ou `nao`; `ressalva` e `nao` exigem motivo com 2+ caracteres. Perguntas da call: "Você já vendeu esse conhecimento antes, de qualquer forma?", "Quanto consegue investir por mês em anúncio, sem apertar?", "Se o teste disser que a oferta precisa mudar, você topa mudar?". Frase do método: "Antes de gravar ou anunciar qualquer coisa, sua oferta passa por 5 portões. Se reprovar, a gente descobre barato, no papel, e não depois de gastar verba." Lead `nao` mostra chip "Fora do filtro". | Spec RF-COM-14, RN-COM-2 (B); `avaliarFiltro`, `salvarEntrada` | Spec RN-COM-2: "fora do filtro não vira call": não há bloqueio (não existe registro de call). |
| RN-077 | RN | Proposta B: produtos e preços fixos: Diagnóstico R$ 497; Sprint de Oferta e VSL R$ 2.900 (lançamento R$ 2.400 enquanto houver vagas: 3 menos o número de leads B com `funil.sprint` e `proposta.lancamento = true`); Criação Essencial R$ 2.500, Curso Rápido R$ 4.900, Mentoria Estruturada R$ 2.500; Gestão R$ 1.500 + 20% ou R$ 750 + 30%. Produto sugerido: Sprint se perfil `ja_vende`, senão Diagnóstico. Parcelas 1 ou 2. A primeira proposta grava `funil.prop`. Decisão do cliente até `proposta.em + 48 h` corridas. Texto da proposta: saudação, produto e valor (à vista ou "em 2x de"), nota de lançamento, crédito de 14 dias se Diagnóstico, frase do método e "A decisão fica aberta por 48 horas". | Spec RF-COM-15; `PRODUTOS_B`, `precoSprint`, `textoProposta`, `salvarProposta` | Spec: 2x só no Sprint; código permite 2x em qualquer produto. Preços da B duplicados entre `lib/prova/comercial.js` e `produtos` (Criação R$ 2.500 único). |
| RN-078 | RN | "Cliente disse sim" exige proposta registrada, grava `proposta.sim_em` e evento `cliente_disse_sim`. Prazo para mandar o link de pagamento = `sim_em + 2 horas úteis` (feriados considerados); fica "Atrasado" se passou e ainda não há Diagnóstico nem Sprint pagos. | Spec RF-COM-16, RN-PAS-1, §24.8; `prazoCobranca`, `somarHorasUteis` | Expediente usado por `somarHorasUteis` está em `lib/dias-uteis.js` (outro módulo). |
| RN-079 | RN | Pagamento B: tipo em `diagnostico`, `sprint`, `criacao`, `gestao`; valor obrigatório >= 0 (aceita "1.500,00"); `pago_em` padrão hoje; grava `status = pago`; Diagnóstico pago marca `funil.diag` e Sprint marca `funil.sprint` (só na primeira vez). Entrega do Diagnóstico grava `entrega_em`; crédito de R$ 497 válido até `entrega_em + 14 dias corridos`, com dias restantes. Texto: "entrega no D5 e call até o D7". | Spec RF-COM-16, §24.8, decisão 12/11 (crédito 14 dias); `registrarPagamento`, `creditoValidoAte` | Spec: pagamento confirmado = D0 do Diagnóstico e dispara a ficha B automaticamente: não acontece; a ficha é manual. |
| RN-080 | RN | Ficha de passagem, campos obrigatórios (validados na tela e de novo no banco): documento com 11 (CPF) ou 14 (CNPJ) dígitos; e-mail no formato `x@y.z`; responsável; WhatsApp do decisor; "o que foi prometido"; "frases exatas sobre a dor"; valor numérico >= 0; dia de vencimento de 1 a 28 quando o produto é `mensal`. Forma de pagamento opcional entre PIX, Cartão, Boleto, Transferência, Outra. Extras opcionais por método: PULSO `video_url`; PROVA `publico`, `preco_atual`, `vendas_3m`, `provas`, `plataforma`, `perfil`, `verba_mensal`, `resposta_1`, `resposta_2`, `resposta_3`, `objecao_frase`, `link_pagamento`; avulso `escopo`, `prazo_prometido`, `referencias`, `dominio_hospedagem`, `responsavel_conteudo`. Pré-preenchimento: e-mail do lead, WhatsApp (ou telefone), preço do produto e, na B, vendas, provas, plataforma, perfil, verba, respostas p1 a p3 e frase da objeção. | Spec §9.1; `lib/passagem/campos.js`, `enviar_passagem` | O CPF/CNPJ só tem o tamanho validado (sem dígito verificador). |
| RN-081 | RN | Produtos permitidos na ficha: lead A → métodos `pulso` e `avulso`; lead B → `prova` e `avulso`; só produtos `ativo`, na ordem do catálogo. O banco recusa produto PULSO para lead B e PROVA para lead A ("Este produto não é do método deste lead"). A jornada nasce com o método do produto. | Spec RN-PAS-7, §4.3; `produtosDoLead`, `enviar_passagem` | |
| RN-082 | RN | Cliente na passagem: procura cliente com o mesmo documento (prioridade) ou o mesmo e-mail (minúsculo); se não existe, cria com nome do lead, documento, responsável, e-mail, WhatsApp do decisor, `status = passagem` e `metodos = [metodo]`; se existe, acrescenta o método se faltar. Preenche `leads.cliente_id` **no envio** (não no D0), o que tira o lead das listas, do painel, da semana e dos duplicados do Comercial. | Spec RN-PAS-2; `enviar_passagem` | O cliente criado não recebe razão social, cidade nem CNPJ do lead além do documento digitado. |
| RN-083 | RN | Idempotência da passagem: uma ficha por par `(lead_id, produto_id)`. Reenviar o mesmo produto atualiza a mesma passagem e a mesma jornada (valores, documento, contatos, textos, extras); se estava `devolvida`, volta a `nova` e limpa o motivo; se estava `aceita`, continua `aceita`. Produto diferente para o mesmo lead cria nova passagem e nova jornada. Evento `passagem {produto, passagem_id}` a cada envio. | Spec RN-PAS-5; `enviar_passagem` | Impede vender de novo o mesmo produto ao mesmo lead (ex.: renovação) sem arquivar a passagem antiga. |
| RN-084 | RN | PULSO no primeiro envio: congela o exame comercial do lead (`congelado = true`, `cliente_id` preenchido) e cria o Exame #2 `completo`, `numero = 2`, camadas `{P,U,L,S,O}`, `origem = 'Começa com P e U do Comercial'`, ligado ao cliente e à jornada, copiando notas e observações de P e U (L, S e O em branco). Pontos e prints não são copiados. Reenvio não recria. | Spec RN-PAS-3, RN-COM-3; `enviar_passagem` | |
| RN-085 | RN | Decisão da passagem: só Estratégia ou Admin. Aceitar: `situacao = aceita`, grava quem e quando, limpa motivo e muda o cliente de `passagem` para `contrato_cobranca`. Devolver: motivo com 3+ caracteres obrigatório, `situacao = devolvida`, limpa aceite e cria alerta `passagem_devolvida` "Passagem devolvida: {motivo}" para o papel Comercial, responsável = quem enviou, rota do lead, regra `RN-PAS-4`. Ambos geram evento no lead. Só Comercial ou Admin enviam a ficha. | Spec RN-PAS-4; `decidir_passagem`, `aceitarPassagem`, `devolverPassagem` | Não há validação de transição (dá para devolver uma passagem já aceita). |
| RN-086 | RN | Estágio da passagem na fila, nesta ordem de precedência: jornada com D0 → `cliente`; `devolvida` → `devolvida`; `nova` → `enviada`; (contrato assinado, isto é status `assinado`/`vigente` com `assinatura_em`, ou produto `prova_diagnostico` que dispensa contrato) e pago → `d0`; assinado → `pagamento`; contrato `enviado` → `assinatura`; contrato exige conferência, marcado "pronto" e não conferido → `conferencia`; senão → `contrato`. "Falta": aceitar a passagem; corrigir e reenviar; enviar contrato e cobrança; conferência por outra pessoa; assinatura do cliente; 1º pagamento; a Estratégia confirmar o D0. "Pago" = existe `financeiro_lancamentos` pago na jornada; vale o contrato mais recente. | CL 15/11 e 0044; `lib/passagem/estagio.js`, `app/passagens/page.js` | Contrato, conferência e D0 são do Operacional (outro agente); aqui só a leitura do estágio. |
| RN-087 | RN | Visibilidade e permissões: Leads, cidades, nichos, exames, objeções e pagamentos de lead: Admin e Comercial criam/editam/arquivam, Estratégia só lê, Performance sem acesso. Passagens: Admin e Estratégia veem todas; Comercial vê enquanto a jornada não tem D0. Clientes: Comercial vê só em `passagem`, `contrato_cobranca` ou `aguardando_d0`; jornadas só sem D0. Comercial, Estratégia e Admin fazem contrato, cobrança e baixa (0044, 0046). Performance nunca vê valores. Exportar CSV e relatórios exigem login e segunda etapa. | Spec §4.2, §4.3; `lib/auth/papeis.js`, 0004, 0010, 0044, 0046 | Diverge da spec 4.2 (Comercial sem acesso ao financeiro PULSO) por decisão de 17/11 ("passagens compartilhadas"). |
| RN-088 | RN | Alertas: passagem `nova` com `enviada_em + 2 h` (horas corridas) vencida gera alerta para a Estratégia "Passagem sem resposta há mais de 2 h · {cliente}", rota `/operacional/passagens`, chave única `passagem:{id}`; lead parado em "Leads do dia" (diário) e semana sem leads (segunda 9h) para o Comercial. | 0028 bloco 9, 0042 | Spec RN-PAS-1 fala em 2 h **úteis** e mede o Comercial (ficha 2 h úteis após o sim), não a Estratégia. Regras exatas de `dia_parado` e `semana_vazia` precisam ser extraídas do banco de produção. |
| RN-089 | RN | Prazos da passagem na spec (não automatizados no código): PULSO ficha em 2 h úteis após o "sim"; PROVA cobrança do Diagnóstico em 2 h úteis e ficha na confirmação do pagamento (D0); Sprint contrato e cobrança em 24 h úteis após o sim; resposta a lead B em 5 min (máx. 1 h útil); call B em até 48 h; decisão do cliente 48 h. | Spec RN-PAS-1, RF-COM-20, §24.3, §24.8 | Decisão pendente: quais viram alerta na reescrita. |
| RN-090 | RN | Integração CRM (lead): antes de criar, procura oportunidade pelo nome (3 primeiras palavras, até 25 resultados, casa se um nome normalizado contém o outro, mínimo 4 caracteres); se acha, só vincula. Se não, cria empresa (setor = nicho ou categoria), contato (só se houver telefone ou WhatsApp) e oportunidade com título "Nome - Cidade-UF - Nicho" (até 180 caracteres), `externalId = erp:lead:{id}`, `idempotencyKey = erp-lead-{id}-{empresa|contato|oportunidade}`, origem "ERP Presencia" ou "ERP Presencia · Estratégia B", etapa "Contato iniciado" se contatado, senão "Novos leads". Grava `crm_id`, `crm_estagio`, `crm_sync_em`. Atualiza só se `updated_at > crm_sync_em + 10 s`: edita nome/telefone/setor e move "Novos leads" → "Contato iniciado"; nunca move para trás. Lote de 20 por clique; repetição em falha; cada operação gera `crm_sync_log` (`enviado`/`erro`); falha do CRM não derruba a tela. | Spec §17.1; `lib/crm/enviar.js`, `servidor.js`, `adapter.js` | Spec: `enviar_lead` "ao virar Interessado (configurável)". Envio de relatórios ao CRM desligado por variável `CRM_ENVIAR_RELATORIOS`. |
| RN-091 | RN | Exportação CSV: separador ponto e vírgula, BOM UTF-8, linhas CRLF; quebras de linha viram " · "; célula iniciada por `= + - @` recebe apóstrofo (exceto números e telefones); colunas: Nome, Categoria, Etapa, Cidade (Nome/UF), Nicho (A ou B), Telefone, WhatsApp, Instagram, Site, E-mail, Decisor, Cargo do decisor, WhatsApp do decisor, E-mail do decisor, CNPJ, Razão social, Endereço, Nota no Google, Avaliações no Google, Canal, Origem, Já tem agência, Plano de interesse, Fit, Semana, Início do contato (D0), Encerrado em, Motivo do encerramento, Estágio no CRM, Observações, Cadastrado em. Só ativos e sem cliente, até 20.000; arquivo `leads-{a|b}[-{etapa}]-{AAAA-MM-DD}.csv`. | `lib/comercial/exportar.js`, rota exportar | A coluna "Encerrado em" mostra o tipo (`nao`/`nutricao`), não a data. |
| RN-092 | RN | Importação do artefato: pacote `{leads, cidades, exames}` (listas obrigatórias; leads e cidades com `id`); chave `origem_id = artefato:{id}` (nicho `artefato:{cidade}:{nicho}`); idempotente: o que já existe é mantido sem sobrescrever; lotes de 100. Etapa: `contatado` se status contatado ou tem `dia0`; `dia` se tem `dia`; `semana` se tem `week`; senão `banco`. Semana ISO "2026-S46" → segunda-feira. Telefone com menos de 8 dígitos vai para as observações. Lead B não recebe nicho da A; `canal` da B vem de `segment`. Exame: só notas P/U inteiras 0..5; pontos viram `oportunidade` com `tag`. Registro original inteiro em `extras.artefato`; evento `importado`. Para no primeiro erro, mantendo o que já gravou. | Spec §17.3; `lib/importacao/artefato.js`, `importar/actions.js` | |
| RN-093 | RN | Cidades e nichos: cidade única por nome (sem maiúsculas) e UF de 2 letras, cadastrada pela sugestão (lat, lng, osm_id); nicho A único por cidade e nome; nicho B único por nome entre ativos; meta inteira >= 0. "Nichos ainda por extrair" = meta > 0, não esgotado e leads < meta. Cor do mapa: verde se metade ou mais contatada, laranja se tem leads. | CL 15/11 e 17/11; `cidades-actions.js`, `nichos-actions.js`, 0004, 0043 | |
| RN-094 | RN | Encerramento: `fim` em `nao` ou `nutricao` e motivo com 2+ caracteres; reabrir limpa `fim` e `motivo_fim`. | Spec RF-COM-06; `encerrar`, `reabrir` | |
| RN-095 | RN | Contagens do painel: só leads não arquivados e sem `cliente_id` (limite 5.000 por estratégia); "Pré-análise feita (A)"; "Exame P e U completo (A)" e índice médio só de exames completos; "Passaram no filtro (B)" = `entra` ou `ressalva`; "Com proposta (B)" = `proposta.produto` preenchido; "Em passagem" = passagens ativas menos as com D0; "Viraram cliente (D0)" = jornadas das passagens com D0. | `app/comercial/page.js` | O índice médio considera também exames de leads arquivados e já convertidos. |
| RN-096 | RN | Regras compartilhadas com a API v1 (`leadsCore.js`): lead criado pela API é sempre da Estratégia A; `lista = hoje` cria direto em `dia` (semana atual, hoje); a API nunca marca pré-análise nem contatado; `google_place_id` só muda quando vem no corpo; erro de validação devolve o campo; autor do evento = "Agente (nome do token)". | CL API v1; `lib/comercial/leadsCore.js` | Endpoints e tokens são de outro agente. |
| RN-097 | RN | (Regra preservada, módulo desligado) Cadência A: toques D0 Abordagem, D1 Lembrete à recepção, D2 Ligação 1, D4 Prova externa, D7 Áudio com pergunta, D9 Ligação 2, D11 Pergunta de saída, D14 Mensagem final; data do toque = D0 + n dias úteis; situação feito/hoje/atrasado/futuro. Trilhas: 1 sem site (Landing R$ 995 ou Site R$ 1.699), 2 tem site e não anuncia (Tração R$ 1.799), 3 já anuncia (Visão R$ 997 ou Tração). Metas do funil: 100/semana, dias 16/25/25/25/9, resposta 40%, interesse 10%, apresentação 50%, proposta 60%, venda 25%; ajuste sugerido só com 5+ casos na base. | Spec RF-COM-05, 08, 10, §24.2, §24.4; `lib/pulso/cadencia.js` | Não portar sem decisão do dono (CL 15/11). |
| RN-098 | RN | (Regra preservada, módulo removido) Metas e gatilhos da B: 50 contatos/semana, 10/dia; resposta > 6%, call > 35% das respostas, Sprint > 15% das calls, reembolso < 10%; cotas por canal Instagram 20, YouTube 5, Plataformas 15, Comunidades 5, Rede quente 5 (total 50); canal a trocar = 5+ contatos em 14 dias e zero respostas; gatilhos: 100+ contatos e menos de 2 calls, calls sem fechamento, margem do Sprint < R$ 1.000; caixa: cenários R$ 1.400 / 6.200 / 10.700, meta R$ 10.000/mês, custo de entrega R$ 1.200 por Sprint; capacidade 8 h + 4 h + 9 h = 21 h/semana, teto 0,4 Sprint novo/semana. | Spec RF-COM-11, 12, 18, 19, 8.5, §24.10; `lib/prova/comercial.js`, config `cotas_b`, `metas_b`, `caixa_b` | HO: "só vivem por causa do teste". Decisão pendente. |

### 3.3 Requisitos não funcionais (RNF)

| ID | Tipo | Descrição | Origem | Observação |
|---|---|---|---|---|
| RNF-023 | RNF | Autorização em camadas: rota do BFF exige sessão OIDC válida; a API valida papel (`admin`, `comercial`, `estrategia`, `performance`) e nível no painel (completo/leitura) em todo caso de uso; filtros de visibilidade (ex.: Comercial até o D0) aplicados na consulta. Nunca confiar só no front. | Spec §4.2; `lib/auth/guard.js`, RLS 0004/0010/0044/0046 | Sem RLS do Supabase, as regras de linha passam para a camada de aplicação (repositórios/políticas). Mapear claims OIDC → papéis. |
| RNF-024 | RNF | Exclusão lógica em todas as entidades da área, sem DELETE físico, com possibilidade de restauração. | Hist (regra permanente); 0010 | |
| RNF-025 | RNF | Auditoria de alterações (antes/depois, autor, origem) em leads, pagamentos de lead, clientes, jornadas e passagens. | 0004, 0009, 0012 (`audit_trigger`) | |
| RNF-026 | RNF | Datas de negócio ("hoje", segunda-feira da semana, D0) calculadas no fuso `America/Sao_Paulo`; prazos úteis consideram a tabela de feriados. | `lib/dias-uteis.js`, `semana.js` | Hoje há 12+ variações de `hojeIso` (HO): centralizar. |
| RNF-027 | RNF | `enviar passagem` e `decidir passagem` executam em uma única transação (cliente, jornada, passagem, exames, evento, alerta). | 0012 (funções plpgsql) | Usar `prisma.$transaction` com bloqueio do lead para evitar envio duplo concorrente. |
| RNF-028 | RNF | Listas paginadas (120 por página hoje) e consultas com limite; detecção de duplicados e contagens do painel feitas no banco (índices por telefone normalizado, CNPJ, Instagram, place id) em vez de carregar até 10.000 linhas na memória. | `ListaLeads.js`, `duplicadosServidor.js`, `comercial/page.js` | Volume atual pequeno; a revenda como SaaS exige escala. |
| RNF-029 | RNF | Arquivos do lead em armazenamento privado, acesso por URL assinada de curta duração (10 min), limite de 8 MB e tipos de imagem permitidos. | 0036, `leadsCore.js` | |
| RNF-030 | RNF | Integração CRM resiliente e idempotente: repetição com espera, registro de cada tentativa, chave de idempotência, lote limitado para caber no tempo da requisição (60 s hoje), e o ERP segue funcionando com o CRM fora do ar. | Spec RF-INT-02 a 05; `lib/crm/*` | Considerar fila assíncrona (job) em vez de lote por clique. |
| RNF-031 | RNF | Exportações (CSV, PDF, imagem) só para equipe autenticada com segunda etapa; CSV protegido contra injeção de fórmula; respostas `no-store`. | rotas `api/comercial/*` | |
| RNF-032 | RNF | Mensagens de erro em português claro, por campo, sem detalhe interno do banco. | CL 10/12 (erros sem detalhe interno); actions | Várias actions ainda devolvem `error.message` do banco. |
| RNF-033 | RNF | Uma única fonte de regras de lead e Exame P e U para telas e API externa. | `leadsCore.js` | Na reescrita: casos de uso do domínio usados pelos controllers internos e pela API v1. |
| RNF-034 | RNF | Regras puras com teste unitário (CNPJ, dossiê, duplicados, eventos, CSV, links, seguidores, pré-exame, semana, campos e estágio da passagem, perfil/filtro/proposta da B) e testes de integração para envio e decisão da passagem. | `lib/**/*.test.js` | Legado não tem e2e nem teste de RLS após a 0028 (HO). |
| RNF-035 | RNF | Parâmetros de negócio configuráveis sem deploy: meta da semana, módulos ligados, metas/cotas/caixa da B, perfis, verba mínima, catálogo de produtos e preços. | `config`, `produtos`, Spec 8.4 ("editáveis") | Hoje parte está fixa no código (preços B, perfis, verba mínima). |
| RNF-036 | RNF | Textos e marca neutros para revenda (sem "Presencia" fixo em imagem, PDF e textos de tela). | HO (visão de futuro) | Imagem do pré-exame tem a marca fixa. |
| RNF-037 | RNF | Links digitados pela equipe normalizados para abrir em nova aba (Instagram `@user`, WhatsApp com 55, Google como busca no Maps, e-mail `mailto:`), com rótulo curto. | `lib/comercial/links.js` | Regra de apresentação do web. |
| RNF-038 | RNF | Interface responsiva com cartões e confirmação antes de toda exclusão/arquivamento e troca de estratégia. | CL "Excluir ... pedem confirmação" | |

**Contagem:** 51 RF, 40 RN, 16 RNF (107 requisitos).

---

## 4. Endpoints e telas legadas

### 4.1 Telas (App Router, todas exigem login e segunda etapa)

| Rota | O que faz | No menu? |
|---|---|---|
| `/comercial` | Painel único com filtro Tudo/A/B (RF-088). | Sim (Painel) |
| `/comercial/leads?e=A|B&aba=todos|banco|semana|dia|contatados` | Lista de leads com abas, cadastro em painel lateral, painel Semana, exportar CRM e CSV (RF-068, RF-069, RF-071, RF-093). | Sim (Leads) |
| `/comercial/a/banco`, `/a/semana`, `/a/dia`, `/a/contatados` | Listas da A por etapa (versões antigas que continuam funcionando). | Não (acendem "Leads") |
| `/comercial/b/banco`, `/b/semana`, `/b/dia`, `/b/contatados` | Listas da B por etapa. | Não |
| `/comercial/a/novo`, `/comercial/b/novo` | Cadastro completo do lead A ou B. | Não (botões do painel) |
| `/comercial/lead/[id]` | Ficha do lead A: dados, revisão, resumo, índice, relatório, anotações, dossiê, pré-análise e contato, encerrar, Exame P e U, rastreamento, documentos, prints, mudar estratégia, excluir. | Não |
| `/comercial/b/lead/[id]` | Ficha do lead B: perfil, dados, situação, filtro de entrada, proposta, cobrança e pagamentos, entrega ao Operacional, rastreamento, documentos, prints, mudar estratégia, arquivar. | Não |
| `/comercial/lead/[id]/passagem`, `/comercial/b/lead/[id]/passagem` | Ficha de passagem (PassagemView) da A ou da B. | Não |
| `/comercial/a/exames` | Exames P e U em cartões (RF-083). | Não (aba de Leads) |
| `/comercial/a/cidades` | Cidades e nichos da A com mapa (RF-089). | Não (aba de Leads) |
| `/comercial/b/nichos` | Nichos da B e cidades (RF-090). | Não (aba de Leads) |
| `/comercial/duplicados` | Possíveis duplicados A+B (RF-067). | Sim (Ferramentas) |
| `/comercial/importar` | Importação do artefato (RF-092). | Sim (Ferramentas) |
| `/comercial/crm` | Status do CRM e lote de Toledo (RF-094). | Não |
| `/comercial/a/numeros` | Números de sexta da A (RF-110). | Não (só URL) |
| `/comercial/b`, `/b/numeros`, `/b/prospeccao`, `/b/calls`, `/b/objecoes` | Redirecionam para o painel (módulos B removidos). | Não |
| `/comercial/a/duplicados` | Redireciona para `/comercial/duplicados`. | Não |
| `/passagens?e=T|A|B` | Fila "Entregas ao Operacional" (RF-103, RF-104). | Sim (Comercial e Operacional) |
| `/operacional/passagens` | Redireciona para `/passagens`. | Não |

### 4.2 Rotas HTTP (Route Handlers)

| Método e rota | O que faz |
|---|---|
| `GET /api/comercial/leads/exportar?estrategia&etapa&q&cidade&nicho` | CSV de leads (RN-091). 401 sem sessão. |
| `GET /api/comercial/lead/{id}/imagem[?baixar=1]` | Imagem 1080x1350 do pré-exame (inline ou download). 404 sem notas. |
| `GET /api/comercial/lead/{id}/pdf` | PDF de 1 página do pré-exame. 404 sem notas. |
| `GET /api/export/leads/{cliente}?semana` | CSV da planilha de leads **do cliente** (`cliente_leads`, portal). Fora desta área (Portal/Operacional). |
| `/api/v1/*` | API externa de leads (outro agente). |

### 4.3 Ações de servidor (equivalem aos casos de uso a expor na API)

| Arquivo | Ações |
|---|---|
| `app/comercial/actions.js` | `criarLeadCompleto`, `salvarDadosLead`, `moverEtapa`, `salvarPreparo`, `abordar`, `encerrar`, `reabrir`, `salvarAnotacoes`, `arquivarLead`, `arquivarDuplicado`, `marcarRevisado`, `salvarNotasExame`, `reabrirExame`, `anexarPrints`, `removerPrint`; sem uso na UI: `criarLead`, `marcarToque`, `marcarMarco` |
| `app/comercial/semana-actions.js` | `definirMetaSemana`, `trazerSobras`, `devolverSobras`, `mudarEstrategia` |
| `app/comercial/b/actions.js` | `criarLeadCompletoB`, `salvarDadosLeadB`, `moverEtapaB`, `contatarB`, `salvarEntrada`, `salvarProposta`, `clienteDisseSim`, `registrarPagamento`, `registrarEntregaDiagnostico`, `arquivarLeadB` |
| `app/comercial/cidades-actions.js` | `criarCidadeGeo`, `editarCidade`, `reativarCidade`, `arquivarCidade`, `criarNichoNovo`, `editarNicho`, `arquivarNicho` |
| `app/comercial/b/nichos-actions.js` | `criarNichoB`, `editarNichoB`, `arquivarNichoB` |
| `app/comercial/passagem/actions.js` | `enviarPassagem` (chama RPC `enviar_passagem`) |
| `app/comercial/importar/actions.js` | `importarArtefato` (modo conferir/importar) |
| `app/comercial/crm/actions.js` | `processarLote` (Toledo), `exportarEtapa` |
| `app/operacional/actions.js` | `aceitarPassagem`, `devolverPassagem` (RPC `decidir_passagem`), `arquivarPassagem` |
| `app/operacional/clientes/[id]/actions.js` | `confirmarD0` (RPC `confirmar_d0`; fronteira com o Operacional) |

---

## 5. Sugestão de issues

### 5.1 `api-nodu`

**API-COM-01 · Modelar a persistência do Comercial e da passagem no Prisma** (persistência)
Atende: RNF-024, RNF-025, RNF-028, base de todos os RF.
- [ ] Modelos `Lead`, `Cidade`, `Nicho`, `NichoB`, `LeadEvento`, `LeadToque` (só se a cadência voltar), `LeadPagamento`, `Objecao`, `Arquivo`, `CrmSyncLog`, `Exame`, `ExameNota`, `ExamePonto`, `Produto`, `Cliente`, `Jornada`, `Passagem`, `Config`.
- [ ] Enums: estratégia, etapa, fim, revisão, perfil, produto_tipo, entrada_resultado, canal, situação da passagem, tipo/status de pagamento, tipo de exame, camada, método.
- [ ] Substituir jsonb soltos por colunas/tabelas tipadas onde houver regra (`proposta`, `entrada`, `funil.contato`, `prep.analise`), mantendo `extras` jsonb para o original importado.
- [ ] Índices únicos: 1 exame comercial por lead, `(exame_id, ordem)`, `(lead_id, produto_id)`, cidade `(lower(nome), uf)`, nicho `(cidade, lower(nome))`, nicho B ativo, cliente por documento e por e-mail.
- [ ] Índices de busca de duplicados (telefone normalizado, CNPJ, Instagram, place id) e de listas (`estrategia, etapa` parcial em ativos).
- [ ] Colunas `arquivadoEm` e middleware de auditoria (antes/depois, autor, origem).
- [ ] Sementes: produtos (9), planos/plano de interesse, objeções (7), config (`meta_semana`, `modulos_comercial`).

**API-COM-02 · Implementar o domínio do Lead** (domínio)
Atende: RN-059, RN-060, RN-061, RN-062, RN-063, RN-064, RN-065, RN-071, RN-073, RN-094.
- [ ] Agregado `Lead` com estratégia imutável exceto por `mudarEstrategia` (bloqueada com cliente).
- [ ] Objetos de valor: `Cnpj` (dígito verificador), `Telefone` (chave normalizada), `Seguidores` (parser pt-BR), `Instagram`, `Url`.
- [ ] Máquina de etapas (banco, semana, dia, contatado) com cálculo de segunda-feira e hoje no fuso de São Paulo.
- [ ] Regras de contato (A exige pré-análise; B não) idempotentes por `dia0`.
- [ ] Encerrar/reabrir, arquivar, marcar revisado.
- [ ] `Dossie` (10 itens) e `completudeCadastro` (5 itens).
- [ ] `SemanaComercial`: meta (0 a 5.000, padrão A 100 e B 20), desta semana, sobras.
- [ ] Eventos de domínio que viram `LeadEvento` (catálogo único de tipos, incluindo os da B e `passagem_enviada`).
- [ ] Testes unitários portados de `cnpj`, `dossie`, `numeros`, `semana`, `eventos`.

**API-COM-03 · Implementar o domínio do Exame P e U** (domínio)
Atende: RN-067, RN-068, RN-069, RN-070.
- [ ] Agregado `ExameComercial` (8 critérios, nota 0 a 5 ou nula, observação, 3 pontos em posições fixas).
- [ ] Cálculo de índice /40 e /100, completude, faixas e textos do Anexo 24.1.
- [ ] Congelamento (bloqueia qualquer alteração) e reabertura com evento.
- [ ] `ResumoPreExame` (etiquetas, ponto forte, oportunidade, frases por faixa, camadas L/S/O "em breve").
- [ ] Catálogo dos 20 critérios compartilhado com o exame completo do Operacional.
- [ ] Testes portados de `lib/pulso/calculos` e `preExame`.

**API-COM-04 · Implementar o domínio da Estratégia B** (domínio)
Atende: RN-075, RN-076, RN-077, RN-078, RN-079.
- [ ] Classificação de perfil (limiar de 1.000 seguidores configurável).
- [ ] Avaliação do filtro de entrada (verba mínima R$ 1.500 configurável) e resultado com motivo obrigatório.
- [ ] Proposta: catálogo de produtos B a partir de `Produto`, vagas de lançamento do Sprint (3 a R$ 2.400), parcelas (decidir: 2x só no Sprint), prazo de decisão 48 h, texto para copiar.
- [ ] "Disse sim" e prazo de 2 h úteis para o link de pagamento.
- [ ] Pagamento e crédito de 14 dias do Diagnóstico.
- [ ] Testes portados de `lib/prova/comercial.test.js` (só as funções usadas).

**API-COM-05 · Implementar o domínio da Passagem** (domínio)
Atende: RN-080, RN-081, RN-082, RN-083, RN-084, RN-085, RN-086.
- [ ] Agregado `Passagem` com ficha (campos comuns e extras tipados por método) e validação.
- [ ] Política de produtos por estratégia e método da jornada.
- [ ] Política de reutilização de cliente (documento, depois e-mail).
- [ ] Transições `nova → aceita | devolvida`, `devolvida → nova` (reenvio), com validação de origem.
- [ ] Cálculo do estágio da fila e texto "Falta" (porta de `estagio.js`).
- [ ] Testes portados de `campos.test.js` e `estagio.test.js`.

**API-COM-06 · Implementar os casos de uso de leads** (casos de uso)
Atende: RF-063, RF-064, RF-065, RF-066, RF-069, RF-070, RF-071, RF-072, RF-073, RF-074, RF-075, RF-076, RF-077, RF-078, RN-072, RN-096.
- [ ] `CadastrarLeadA`, `CadastrarLeadB` (com checagem de duplicado e flag "criar mesmo assim").
- [ ] `EditarLead`, `MoverEtapa`, `MarcarPreAnalise` (com plano de interesse por id), `MarcarContatado`.
- [ ] `DefinirMetaSemana`, `TrazerSobras`, `DevolverSobras`.
- [ ] `EncerrarLead`, `ReabrirLead`, `SalvarAnotacoes`, `ArquivarLead`, `MarcarRevisado`, `MudarEstrategia`.
- [ ] `ListarLeads` (estratégia, etapas, busca, cidade, nicho, paginação) e `ObterRastreamento`.
- [ ] Os mesmos casos de uso servem a API v1 (coordenar com o agente da API).

**API-COM-07 · Implementar os casos de uso de duplicados** (casos de uso)
Atende: RF-066, RF-067, RN-066.
- [ ] `ProcurarDuplicadosDoLead` (até 6, motivos agregados, filtro de motivos para a API).
- [ ] `ListarGruposDeDuplicados` (consulta no banco por chave normalizada).
- [ ] `ArquivarDuplicado` com evento de motivo.
- [ ] Testes portados de `duplicados.test.js`.

**API-COM-08 · Implementar os casos de uso do Exame P e U e do relatório do pré-exame** (casos de uso)
Atende: RF-082, RF-083, RF-084, RF-085, RF-086, RN-067, RN-068, RN-069, RN-070.
- [ ] `SalvarExamePU` (tudo ou por pilar), `ReabrirExame`, `ListarExamesComerciais` (só leads ativos).
- [ ] `GerarImagemPreExame` (1080x1350) e `GerarPdfPreExame` (1 página) com marca configurável.

**API-COM-09 · Implementar os casos de uso da Estratégia B** (casos de uso)
Atende: RF-095, RF-096, RF-097, RF-098, RF-099.
- [ ] `RegistrarFiltroDeEntrada`, `RegistrarProposta`, `RegistrarSim`, `RegistrarPagamentoLead`, `RegistrarEntregaDiagnostico`.
- [ ] Decidir com o dono se o pagamento do lead vira lançamento no financeiro da jornada (evitar dupla digitação) e implementar.

**API-COM-10 · Implementar o envio e a decisão da passagem** (casos de uso)
Atende: RF-100, RF-101, RF-102, RF-103, RF-104, RF-105, RF-106, RN-080, RN-081, RN-082, RN-083, RN-084, RN-085, RN-086, RNF-027.
- [ ] `IniciarFicha` (produtos permitidos e pré-preenchimento).
- [ ] `EnviarPassagem` em transação: cliente, jornada, passagem, congelar exame, criar Exame #2, evento.
- [ ] `AceitarPassagem`, `DevolverPassagem` (alerta ao vendedor), `ArquivarPassagem` (cascata de arquivamento do cliente).
- [ ] `ListarFilaDePassagens` com estágio calculado (lendo contrato, pagamento e D0 do módulo Operacional por porta/interface).
- [ ] Teste de integração de idempotência e concorrência.

**API-COM-11 · Implementar os anexos do lead** (casos de uso e persistência)
Atende: RF-080, RF-081, RN-074, RNF-029.
- [ ] Porta de armazenamento (S3 compatível) com bucket privado e URL assinada de 10 min.
- [ ] `AnexarPrints` (tipos e 8 MB), `RetirarPrint`, `AnexarDocumentoNomeado`, `ListarAnexos`.

**API-COM-12 · Implementar cidades e nichos** (casos de uso)
Atende: RF-089, RF-090, RN-093.
- [ ] CRUD de cidade com reativação de arquivada e dados de geolocalização.
- [ ] CRUD de nicho A (por cidade) e nicho B, com meta e esgotado.
- [ ] Consultas de cobertura (leads por cidade e por nicho, contatados, abaixo da meta).

**API-COM-13 · Implementar a exportação CSV e a importação do artefato** (casos de uso)
Atende: RF-091, RF-092, RN-091, RN-092.
- [ ] `ExportarLeadsCsv` com os mesmos filtros da lista e proteção contra fórmula.
- [ ] `ImportarArtefato` (conferir/importar, idempotente por `origem_id`).
- [ ] Decidir se entra importação de CSV de leads novos (spec §17.3).

**API-COM-14 · Implementar a sincronização de leads com o CRM** (casos de uso e integração)
Atende: RF-093, RF-094, RN-090, RNF-030.
- [ ] Adaptador CRM (porta) com cliente MCP/HTTP, repetição e log.
- [ ] `EnviarLeadAoCrm`, `SincronizarEtapa` (lote ou job), status de conexão e últimos erros.
- [ ] Decidir se volta o envio automático no primeiro contato.

**API-COM-15 · Implementar os alertas do Comercial e da passagem** (casos de uso)
Atende: RF-107, RN-088, RN-089.
- [ ] Extrair de produção o corpo atual de `gerar_alertas` (blocos `dia_parado`, `semana_vazia`, passagem).
- [ ] Job de alertas: passagem sem aceite (decidir 2 h corridas ou úteis), lead parado no dia, semana vazia, link de pagamento B atrasado.
- [ ] Alerta de devolução para o vendedor com chave única.

**API-COM-16 · Expor as rotas REST do Comercial e da passagem** (rotas)
Atende: RNF-023, RNF-031, RNF-032, todos os RF de API.
- [ ] Controllers: `/comercial/leads`, `/comercial/leads/:id/(etapa|contato|pre-analise|encerramento|estrategia|revisao|anotacoes|exame-pu|prints|documentos|eventos|passagens)`, `/comercial/leads/:id/b/(filtro|proposta|sim|pagamentos)`, `/comercial/semana`, `/comercial/duplicados`, `/comercial/cidades`, `/comercial/nichos`, `/comercial/nichos-b`, `/comercial/exportar`, `/comercial/importar`, `/comercial/crm`, `/comercial/painel`, `/passagens`, `/passagens/:id/(aceite|devolucao|arquivamento)`.
- [ ] Guardas por papel e nível a partir das claims OIDC; filtro "Comercial até o D0".
- [ ] DTOs com validação e erro 422 com campo; OpenAPI.

**API-COM-17 · Migrar os dados do Comercial do legado** (persistência)
Atende: todos os RN de dados; ver seção 6.
- [ ] Script de ETL do Postgres do Supabase para o novo banco preservando ids (uuid) e `origem_id`.
- [ ] Mapear `profiles.id` (Supabase Auth) para o `sub` do OIDC em `created_by`, `responsavel_id`, `por`, `enviada_por`, `aceita_por`, `uploaded_by`.
- [ ] Copiar objetos do bucket `prints` e documentos do lead.
- [ ] Relatório de conferência (contagens por tabela e por estratégia, iguais antes e depois).

### 5.2 `web-nodu`

**WEB-COM-01 · Configurar o BFF do Comercial com sessão OIDC** 
Atende: RNF-023, RNF-031.
- [ ] Route handlers do BFF que repassam para a `api-nodu` com o token da sessão.
- [ ] Menu do Comercial (Painel, Leads, Entregas ao Operacional, Ferramentas) por papel.
- [ ] Download de CSV, imagem e PDF pelo BFF.

**WEB-COM-02 · Criar a tela de Leads com abas e painel Semana**
Atende: RF-068, RF-069, RF-070, RF-071, RF-077, RNF-038.
- [ ] Seletor de estratégia e abas de etapa; busca, filtros e paginação (corrigir rótulo "Semana anterior").
- [ ] Cartão do lead com chips, links rápidos, completude e ações por etapa.
- [ ] Painel Semana com meta, sobras, trazer e devolver.
- [ ] Menu de exportação CSV e botão de exportar ao CRM nas abas Hoje e Contatados.

**WEB-COM-03 · Criar o formulário de cadastro e edição de lead A e B**
Atende: RF-063, RF-064, RF-065, RF-066, RNF-037.
- [ ] Grupos recolhíveis (só Empresa aberta), campos B condicionais.
- [ ] Aviso de duplicados com lista e "Criar mesmo assim".

**WEB-COM-04 · Criar a ficha do lead A**
Atende: RF-072, RF-073, RF-074, RF-075, RF-076, RF-078, RF-079, RF-080, RF-081, RF-082, RF-084, RF-085, RF-086, RF-087.
- [ ] Dados, revisão do agente, resumo do contato, índice P+U, relatório para o cliente.
- [ ] Anotações, dossiê com status da entrega, pré-análise e plano de interesse, marcar contatado, encerrar e reabrir.
- [ ] Formulário do Exame P e U (salvar por pilar, cores, reabrir).
- [ ] Rastreamento, documentos, prints (Ctrl+V), mudar estratégia, excluir.

**WEB-COM-05 · Criar a ficha do lead B**
Atende: RF-074, RF-076, RF-077, RF-079, RF-080, RF-081, RF-095, RF-096, RF-097, RF-098, RF-099.
- [ ] Perfil, dados, situação e etapa, filtro de entrada com aviso, proposta com texto para copiar.
- [ ] Cobrança: "Cliente disse sim", prazo do link, pagamentos, entrega e crédito.
- [ ] Link para a ficha de passagem sempre visível enquanto houver pendência.

**WEB-COM-06 · Criar o painel do Comercial**
Atende: RF-088, RN-095.
- [ ] Filtro Tudo/A/B, KPIs, funil, rosca, barras de cidade e nicho, atividade recente.

**WEB-COM-07 · Criar as telas de cidades e nichos**
Atende: RF-089, RF-090.
- [ ] Busca de cidade com sugestão (OpenStreetMap via BFF), mapa, KPIs, cobertura e edição.
- [ ] Nichos da B com meta e esgotado.

**WEB-COM-08 · Criar as telas de duplicados e de exames P e U**
Atende: RF-067, RF-083.
- [ ] Grupos por motivo com "Excluir este" e confirmação.
- [ ] Cartões de exames com pontos, completo/parcial e congelado.

**WEB-COM-09 · Criar a ficha de passagem**
Atende: RF-100, RF-101, RF-102.
- [ ] Produtos permitidos, campos comuns e extras por método, pré-preenchimento.
- [ ] Lista de passagens enviadas com situação e motivo; reenvio.
- [ ] Acesso à ficha devolvida a partir do lead e do alerta (corrigir o bug da A).

**WEB-COM-10 · Criar a fila "Entregas ao Operacional"**
Atende: RF-103, RF-104, RF-105, RF-106.
- [ ] Quadro com 8 colunas, KPIs, filtro A/B, cartões com "Falta" e motivo.
- [ ] Ações por papel: aceitar, devolver com motivo, confirmar D0, abrir cliente na aba certa, excluir.
- [ ] Mostrar vendedor e prazo restante (pedido da spec 9.3).

**WEB-COM-11 · Criar as telas de importação e de CRM**
Atende: RF-092, RF-093, RF-094.
- [ ] Importar JSON (conferir e importar) com exemplo para baixar.
- [ ] Status do CRM, contadores e últimos erros (sem o lote fixo de Toledo).

---

## 6. Riscos para a migração e o cutover

### 6.1 Dados a migrar
* **Leads** (A e B, inclusive arquivados) com todas as colunas, `extras.artefato` (registro original do artefato), `origem_id`, `crm_id` e `crm_sync_em` (os 112 leads de Toledo já ligados ao CRM: perder o `crm_id` duplicaria oportunidades no CRM).
* **lead_eventos** (rastreamento) e **lead_toques** (histórico importado do artefato, ainda que a cadência esteja desligada).
* **Exames comerciais**, notas e pontos (com `congelado`), e os **Exames #2** criados pela passagem (ligados a cliente e jornada).
* **cidades** (com lat/lng/osm_id), **nichos**, **nichos_b**, **objecoes**, **lead_pagamentos**, **crm_sync_log**.
* **passagens**, **clientes**, **jornadas** (fronteira com o Operacional: migrar em conjunto e no mesmo corte).
* **arquivos** de categoria `print` e `documento` do lead e os objetos do bucket privado `prints` e da pasta de documentos.
* **config**: `meta_semana`, `modulos_comercial`, `cotas_b`, `metas_b`, `caixa_b`.
* **Usuários:** `profiles.id` é o id do Supabase Auth e aparece em `created_by`, `responsavel_id`, `por`, `enviada_por`, `aceita_por`, `uploaded_by`. É preciso uma tabela de correspondência com o `sub` do OIDC antes do corte, senão o rastreamento perde o autor.
* Dados de teste arquivados (8 leads fictícios, "ZZ Teste de fumaça API") devem ser migrados como arquivados ou descartados por decisão explícita.
* O arquivo real do artefato (`dados-reais/artefato-comercial-export.json`) nunca foi ao git; leads de Marechal, Patos de Minas e da B ainda não foram importados (decidir se a importação acontece no sistema novo).

### 6.2 Pontos em aberto (decisão do dono)
1. Cadência de 14 dias, marcos de funil e Números de sexta da A: abandonar de vez ou portar desligados? (`modulos_comercial.a_followup = false`).
2. Módulos próprios da B (prospecção por canal, calls, objeções, caixa e meta, capacidade, métricas semanais): abandonar? A tabela `objecoes` e os campos `objecao_id`/`objecao_frase` só são lidos na passagem.
3. Pagamento do lead B (`lead_pagamentos`) e financeiro da jornada (`financeiro_lancamentos`) são registros separados: o D0 depende só do segundo. Unificar.
4. "Reabrir exame" depois da passagem (contraria spec RN-COM-3): manter?
5. Alerta da passagem em horas corridas (código) ou úteis (spec), e quem é cobrado (Estratégia no código, Comercial na spec).
6. Parcelamento 2x só no Sprint (spec) ou em qualquer produto (código).
7. "Nova venda" para lead que já é cliente (RN-COM-6) e venda repetida do mesmo produto (bloqueada por `unique(lead_id, produto_id)`).
8. Envio automático ao CRM no primeiro contato e importação de CSV de leads: estavam no CHANGELOG/Hist, mas não estão no código.
9. Catálogos duplicados: `planos` (plano de interesse, guardado como **nome** em texto) e `produtos` (passagem), além dos preços da B fixos em `lib/prova/comercial.js`. Unificar em `Produto` e migrar `plano_interesse` para id (casar por nome).
10. Validação de dígito do CPF/CNPJ na ficha de passagem (hoje só o tamanho).

### 6.3 Código e telas que podem ser abandonados
* Funções do "funil B" em `lib/prova/comercial.js` sem uso fora dos testes: `contarFunilB`, `taxasB`, `ajustesB`, `cotaPorCanal`, `canaisParaTrocar`, `progressoCaixa`, `margemSprint`, `gatilhosComercial`, `CAPACIDADE`, `horasB`, `parcelasSprint`, `METAS_B`, `MARCOS_B`, `CAIXA_PADRAO`, `REGRA_DO_PLAYBOOK`, e `lib/prova/dados.js` (`carregarConfigB`, `carregarLeadsB`).
* `lib/pulso/cadencia.js` (cadência, funil, ajustes) e as actions `marcarToque`, `marcarMarco`, `criarLead` (sem tela).
* Telas fora do menu: `/comercial/a/numeros`, `/comercial/crm` (lote fixo de Toledo, ação de migração única), listas antigas `/comercial/a/*` e `/comercial/b/*` (substituídas por `/comercial/leads`), e os redirecionamentos `/comercial/b`, `/b/numeros`, `/b/prospeccao`, `/b/calls`, `/b/objecoes`, `/a/duplicados`, `/operacional/passagens`.
* `lead_toques` (só `d0` é gravado hoje; o dado de contato já está em `dia0` e no evento).
* Colunas legadas sem uso na UI: `trilha`, `ja_tem_quem_faca`, `fit` (só exportado), `call_em`, `exame_notas.print_id`, `nichos.ticket`.

### 6.4 Riscos técnicos
* **Lógica de banco não versionada:** os alertas `dia_parado` e `semana_vazia` (0042 é `select 1`) e trechos de `confirmar_d0`/`garantir_ciclo` (0038) foram aplicados direto no banco. Fazer `pg_dump --schema-only` das funções de produção antes de especificar a regra final.
* **Regras de linha hoje no RLS** (Comercial só até o D0, Estratégia só leitura, Performance sem valores) precisam virar políticas explícitas na API; sem isso, a troca para OIDC abre dados.
* **Bug de devolução na A:** depois do envio o lead some das listas e a ficha esconde o botão da passagem; o Comercial não acha a ficha devolvida pela tela. Corrigir no novo fluxo.
* **Eventos inconsistentes:** o banco grava `passagem` e o tradutor espera `passagem_enviada`; eventos da B não têm frase. Normalizar os tipos na migração.
* **Duplicados e painel em memória** (até 10.000 e 5.000 linhas) não escalam para a revenda.
* **`plano_interesse` como texto** e **`funil`/`proposta`/`entrada` em jsonb** exigem conversão tipada na migração, com tolerância a formatos do artefato (ex.: `funil` com datas soltas).
* **Cutover do CRM:** durante a janela de corte, não exportar ao CRM pelos dois sistemas (risco de oportunidade duplicada, já que a busca é por nome).
* **Corte da fila de passagens:** passagens em andamento (nova, devolvida, contrato, assinatura, pagamento) devem ser migradas com contrato e financeiro da jornada no mesmo corte, senão o estágio calculado muda.

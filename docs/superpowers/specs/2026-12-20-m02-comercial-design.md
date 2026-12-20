# M02: Comercial e passagem, design

Data: 20/12/2026. Branch: `milestone/02-comercial` (api-nodu e web-nodu). Fontes: `docs/legado/comercial.md`, `docs/requisitos.md` (RF-063 a RF-106, RN-059 a RN-098, RNF-023 a RNF-038), issues api#11 a #29 e web#8 a #18.

## Intenção

Reescrever o painel Comercial do ERP legado e a passagem do Comercial para a Operação no padrão do `convencoes.md`. O Comercial é tratamento de leads, não CRM (decisão do dono de 15/11/2026). O trabalho serve ao time comercial, que cadastra e qualifica leads das Estratégias A (bem-estar, método PULSO) e B (infoprodutos, método PROVA), e à Estratégia, que aceita ou devolve a passagem.

Por que agora: a M03 (clientes, jornadas e financeiro) nasce da passagem. Sem o Comercial, o Operacional não tem de onde partir.

## Decisões do dono (20/12/2026)

1. **Estratégia B removida como módulo próprio e tratada como cadastro.** Os módulos próprios da B (painel B, prospecção por canal, calls, objeções como tela, caixa, capacidade; RF-111) não voltam. O que o legado deixa fixo no código vira CRUD da empresa: canais, perfis, produtos e preços, metas, objeções, tipos de pagamento e textos da proposta. Nada da Presencia é pré-cadastrado; a carga entra na M11 (mesma regra da ADR 0016).
2. **Campos fixos, valores em CRUD.** O lead continua com duas formas tipadas, A e B. Estratégia como cadastro totalmente dinâmico, com construtor de campos e regras, foi descartada.
3. **Fatias verticais, api e web juntos**, na ordem M02.1 a M02.5. Cada fatia tem plano, verificação e commits próprios.
4. **O pré-exame do Comercial entrega P e U** (Posição e Vitrine), como no legado. L, S e O pertencem ao exame completo da Estratégia (M03). O Guia do método no Drive coloca U e S no pré-exame; o dono decidiu por P e U.
5. **O método PULSO é dado, não código.** O motor de exame (notas, pontos, índice, faixa, congelamento) é genérico e fica no código. A definição do método (camadas, critérios, textos de nota, escala, faixas) é cadastro versionado, ligado ao `ProductMethod`, e entra por "pacote de método" importável. O exame guarda a versão da definição usada.

## Objetivos

- Leads A e B com etapas, semana, contato, encerramento, anotações, anexos e histórico de eventos.
- Exame P e U, índice comercial e relatório do pré-exame (imagem e PDF).
- Duplicados detectados no banco, não em memória.
- Cidades e nichos (A e B).
- Passagem do lead para a Operação, com decisão da Estratégia e fila "Entregas ao Operacional".
- Importação do artefato, exportação CSV, sincronização com o CRM e API externa v1.
- Toda regra de negócio ajustável sai do código e vira cadastro. Toda exclusão é lógica e toda mudança é auditada.

## Não objetivos

- Cadência de 14 dias, marcos do funil A e "Números de sexta" (RF-108 a RF-110) e os módulos próprios da B (RF-111). As regras RN-097 e RN-098 ficam registradas numa ADR para poderem voltar.
- Contrato, conferência, assinatura, cobrança, baixa e D0: são da M03. A fila mostra só o que a M02 já sabe.
- Importação de CSV de leads e envio automático ao CRM no primeiro contato: o legado cita, o código nunca teve.
- Tabelas `LeadToque` e colunas legadas sem uso (`trilha`, `fit`, `call_em`, `nichos.ticket`).

## Anti-objetivos

- Pré-cadastrar produto, canal, perfil, meta, objeção ou critério de exame da Presencia no código ou em migração.
- Embutir o conteúdo do método PULSO (critérios, textos de nota, faixas) em código, semente ou migração. Os repositórios são públicos de propósito (decisão do dono), então o pacote do método entra só por importação, e testes e exemplos usam critérios fictícios.
- Embutir "P e U" ou "20 critérios" em regra de código: o motor lê camadas e critérios da definição.
- Regra de negócio duplicada entre controller interno e API externa: ambos usam os mesmos casos de uso (RNF-033).
- Comparação de duplicados ou contagens do painel em memória.

## Restrições

- Padrão da M01: camadas `domain`, `application`, `infrastructure`, `presentation`; um caso de uso por arquivo; repositório por interface; auditoria por unidade de trabalho (ADR 0011); `workspaceId` como primeiro argumento de todo repositório (ADR 0012); exclusão lógica; erros `VALIDATION_ERROR` 400 e `VALUE_INVALID` 422; cadastros versionados pelo registro e guard compartilhado (ADR 0016).
- Autorização: Comercial e Proprietário escrevem; Estratégia lê; Tráfego pago sem acesso (RN-087). Passagem: Comercial ou Proprietário enviam, Estratégia ou Proprietário decidem. Políticas e decorators da M01 (`@RequirePanel`, `@RequireFinancial`) ganham o primeiro uso aqui.
- Identificadores em inglês no código, na API e no banco (ADR 0006); rótulos em português.
- Datas de negócio em `America/Sao_Paulo`, com a biblioteca de dias úteis da M01.
- Commits só com a linha de título, sem corpo e sem `Co-Authored-By`.

## Abordagens consideradas

**Estrutura do lead.** (1) Campos fixos e valores em CRUD, escolhida. Preserva as regras mapeadas (RN-064, RN-075, RN-076) e dá um modelo tipado. (2) Estratégia como cadastro dinâmico: mais genérica para revenda, exige construtor de campos e regras e perde a tipagem.

**Ordem de construção.** (A) Por camada: feedback visual só no fim. (B) Fatias verticais, escolhida: respeita as dependências (passagem precisa de leads, exame e produtos) e cada fatia é revisável sozinha. (C) Api inteira antes do web: contrato fechado cedo, sem feedback visual por um bloco longo.

## Desenho

### Fatias

**M02.1, cadastros do Comercial** (api#14 parcial, api#25, web#14).
- `Product` evolui: `maxInstallments` (substitui "2x só no Sprint" do legado), estratégias em que pode ser vendido (A, B ou ambas) e o método que já existe. O catálogo `planos` do legado é descartado; o "plano de interesse" do lead aponta para `Product`.
- Cadastros novos, todos por empresa, com `code` imutável, `name`, `active`, auditoria e sem exclusão física: `LeadChannel` (canal do lead B), `LeadProfile` (perfil B: código, nome, prioridade, chance, faixa de verba, seguidores mínimos), `Objection` (trava, como aparece, risco, mitigação), `PaymentKind` (tipo do pagamento do lead), `City`, `Niche` (A, por cidade) e `NicheB`.
- Configurações no registro `SETTINGS` (versionadas, escritores declarados): `weekly_goal` por estratégia, `entry_filter` (perguntas da call, verba mínima, regras do aviso), `proposal` (janela de decisão em horas, prazo da cobrança em horas úteis, texto da proposta).
- **Definição de método** (`MethodDefinition`, versionada por `ProductMethod`): camadas (código, nome, ordem), critérios por camada (código, nome, texto da nota 5, texto da nota 0 a 1, ordem), escala (mínimo, máximo e rótulos), pontos por camada e faixas do índice (limites, rótulo, texto). Uma definição publicada é imutável; mudar gera nova versão. Camadas avaliadas por tipo de exame (pré-exame, completo, check-up, reexame) também são dado da definição.
- **Pacote de método:** JSON validado por esquema, com importação em duas etapas (prévia e confirmação), idempotente por código e versão, auditada. Exportação do mesmo formato. Sem semente automática.
- Estado vazio em todas as telas e nenhuma semente. Web: abas novas em `/config` e telas de cidades e nichos.

**M02.2, leads A e B** (api#14, #15, #17, #19, #28 parcial; web#8, #9, #10, #11, #12, #13).
- Agregado `Lead` com `strategy` (`A` ou `B`), etapa (`bank`, `week`, `day`, `contacted`), `weekStart`, `day`, `contactDate`, encerramento (`no` ou `nurture`) com motivo, revisão e anotações. A troca de estratégia segue RN-059.
- Campos da B (perfil calculado a cada gravação, canal, nicho B, tipo de produto, plataforma, seguidores, filtro de entrada, proposta, "cliente disse sim") ficam em colunas e tabelas tipadas. Os jsonb soltos `funil`, `prep`, `entrada` e `proposta` saem; `extras` guarda só o registro original importado.
- `LeadEvent` imutável: tipos tipados, autor humano ou agente de API.
- `LeadPayment` (B): tipo vem de `PaymentKind`, status `planned`, `paid`, `refunded`, entrega do Diagnóstico e crédito de 14 dias como valor configurável.
- Lista com abas, busca, filtros, paginação de 120, painel Semana (sobras, trazer e devolver), painel do Comercial com contagens no banco (RN-095), formulário e fichas A e B, validação de CNPJ e seguidores (RN-064, RN-065).
- Autorização aplicada nas rotas `/comercial/*` por painel e nível.

**M02.3, duplicados, Exame P e U e anexos** (api#16, #20, #21, #24; web#15).
- Duplicados (RN-066) com colunas normalizadas e índices de telefone, CNPJ, Instagram, place id, e-mail e domínio; consulta no banco, limitada.
- `Exam` único por lead e tipo (aqui, pré-exame), com referência à versão da `MethodDefinition` usada, notas por critério (dentro da escala ou vazio), pontos por camada, congelamento, índice parcial e faixa. O índice do pré-exame cobre só as camadas que a definição marca para esse tipo (P e U) e é proporcional a elas. Sem definição publicada para o método do lead, o exame responde estado vazio. Relatório do pré-exame em imagem 1080x1350 e PDF, com marca vinda da configuração `brand`.
- Anexos (prints, documentos): armazenamento privado, 8 MB, PNG, JPEG, WEBP e GIF, URL assinada de 10 minutos. O armazenamento é uma porta; a escolha do provedor fica para o plano da fatia.

**M02.4, passagem** (api#18, #23, #28 parcial; web#16, #17).
- Agregado `Handoff` (passagem): ficha com campos comuns e extras tipados por método, validação de CPF/CNPJ com dígito verificador (decisão 10 do legado, sem custo), uma ficha por `(lead, produto)`, transições `new` para `accepted` ou `returned` e `returned` para `new` pelo reenvio, com validação de origem.
- Envio e decisão numa única transação, com bloqueio do lead contra envio duplo (RNF-027). O envio cria ou reutiliza o cliente por documento e depois por e-mail, cria a jornada, congela o exame e registra o evento.
- Fila "Entregas ao Operacional" com os estágios que a M02 conhece: enviada, devolvida e aceita. Os estágios contrato, conferência, assinatura, pagamento, D0 e cliente aparecem quando a M03 entregar o que o alimenta, por uma porta de leitura.
- Devolução cria o aviso ao vendedor (a M10 consolida os alertas).

**M02.5, integrações** (api#12, #13, #26, #27; web#18).
- Exportação CSV (RN-091, com proteção contra fórmula e `no-store`) e importação do artefato JSON em duas etapas (RN-092, idempotente por `origem_id`).
- CRM via MCP (RN-090): envio por pedido, registro de cada tentativa com chave de idempotência, falha do CRM nunca derruba a tela. Sem lote fixo de Toledo.
- API externa v1 sobre os mesmos casos de uso, com tokens e autor "Agente (nome)".

### Fronteira com a M03 (decisão aberta, ver abaixo)

A passagem do legado cria `clientes` e `jornadas` na mesma transação. Esses agregados são da M03 (api#30). Minha proposta: a M02.4 cria o mínimo necessário, `Client` (identidade: nome, documento, e-mail, responsável, WhatsApp do decisor, status `handoff`/`contract_billing`, métodos) e `Journey` (cliente, produto, método, status, D0 nulo), com o repositório e a unicidade por documento e e-mail. A M03 estende esses mesmos agregados com Cliente 360, contatos e anotações, sem recriá-los.

A passagem é interna: cria o `Client` no workspace da agência e não cria workspace filho nem login. O workspace do cliente e o convite do contato como `client_owner` são do auth e entram na M08, a partir da ficha do cliente. Por isso o `Client` já nasce com um campo opcional para o workspace filho (`externalRef` do auth), vazio até a M08.

### Decisões do legado que resolvi como proposta (corrigíveis)

| # | Decisão | Minha proposta |
|---|---|---|
| 9 | Módulos desligados da A | Abandonar; RN-097 e RN-098 numa ADR |
| 10 | Pagamento do lead B x financeiro da jornada | Manter `LeadPayment` na M02 como registro pré-venda; a M03 decide como ele alimenta o financeiro |
| 11 | Reabrir Exame depois da passagem | Proibir (spec): congelado ao enviar; só se reabre antes |
| 12 | Parcelamento 2x | `maxInstallments` por produto |
| 13 | Nova venda e venda repetida | Cliente reaproveitado por documento; mesmo produto só reenvia se devolvida; renovação é da M03 |
| 14 | CRM automático e CSV de leads | Envio manual; só exportação CSV e importação do artefato |
| 15 | Catálogos duplicados | `Product` único; "plano de interesse" aponta para ele |

## Requisitos e issues

Todos os requisitos da M02 mantêm a issue de origem. As issues #11 (busca de cidades), #12 e #13 acompanham as fatias M02.1 e M02.5. A issue #29 fecha com este design e a ADR dos módulos abandonados. A #79 segue na M03.

## O que fica para quem planeja

- Provedor de armazenamento dos anexos e do PDF (porta já definida).
- Geração de imagem e PDF do pré-exame.
- Forma exata da busca de cidades (sugestão com latitude, longitude e id do OpenStreetMap).
- Índices e colunas normalizadas dos duplicados.
- Contrato HTTP de cada rota, no formato de `docs/contratos/m01-8-cadastros.md`.
- Mapeamento das claims do login central para o autor "Agente" da API v1.

## Decisões abertas para o dono

1. **Fronteira Cliente e Jornada:** a M02.4 cria o mínimo (proposta acima) ou a passagem só registra a ficha e a criação do cliente espera a M03.
2. **Onde guardar o pacote do método PULSO:** decisão minha, corrigível: fora do código e das migrações, num local a definir na M11 (a importação é o único caminho de entrada).

Resolvida: critérios e faixas do exame são cadastro (definição de método versionada), decisão 5.

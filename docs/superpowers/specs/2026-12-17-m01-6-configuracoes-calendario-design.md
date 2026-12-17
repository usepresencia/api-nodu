# M01.6: configurações editáveis e calendário útil (desenho)

Repositórios: `api-nodu` e `web-nodu`, na branch `milestone/01-fundacao`. Issues: api#4 (RF-015 a RF-019, RF-021, RN-012 a RN-014, RNF-035, RNF-036, RNF-050), web#4 (as mesmas regras, na tela) e api#5 (RF-020, RF-038, RF-039, RN-015 a RN-017, RNF-012, RNF-026, RNF-056). Vem depois do M01.5 (multiempresa, ADR 0012).

## Intenção

O Proprietário de cada empresa ajusta, sem deploy, o que hoje está fixo no código ou só no banco: os preços e o "em uso" dos produtos, a identidade da empresa, o checklist de publicação, os feriados municipais, o expediente e as regras de prazo. Cada alteração fica guardada como versão e pode ser desfeita.

A segunda metade do bloco é o calendário útil. A API passa a ter uma biblioteca única de dias e horas úteis e o selo de prazo, que os próximos marcos (Hoje, Operacional, Comercial) usam em vez de recalcular por conta própria. No legado esse cálculo está duplicado em JS e em SQL, com mais de 12 versões de "hoje".

Tudo é por empresa (`workspace_id` do token), como o resto da NODU desde o M01.5.

## Fonte do legado

O legado é só leitura e não está clonado: lê-se pelo GitHub (`gh api repos/luizantoniotrx/erp-presencia/contents/<caminho> -H "Accept: application/vnd.github.raw"`). Os valores exatos (casos de teste, mensagens, rótulos, sementes) vêm destes arquivos:

- `lib/dias-uteis.js` e `lib/dias-uteis.test.js`: biblioteca e casos a portar.
- `lib/prazos.js` e `lib/prazos.test.js`: selo (`SELOS`, ids e rótulos) e casos a portar.
- `lib/config/checklist.js`: parser e mensagens de erro.
- `lib/marca.js`: forma da marca.
- `supabase/migrations/0002_feriados_nacionais.sql`: feriados de 2026 e 2027 (conferência do cálculo).
- `supabase/migrations/0012_clientes_passagem.sql`: catálogo de produtos (códigos, nomes, métodos, tipos, ordem).
- `supabase/migrations/0022_avulsos.sql`: checklist padrão (códigos e rótulos).

## Decisões do dono

- `/config` segue o layout de `/meu-perfil` do Kontal: título e abas de categoria em pílula no topo; à esquerda, o card de resumo e os cards das subpartes da aba; à direita, o conteúdo. A estrutura vem do Kontal, a identidade visual é a da NODU.
- Tudo de configuração fica em `/config`. "Usuários e acessos" e "Registro do sistema" deixam de ser itens próprios na barra e viram abas de `/config`. A seção Configuração da barra fica com um item só, "Configurações".
- As configurações são por empresa. O card de resumo mostra a empresa atual.
- A marca padrão é o nome da empresa vindo do login central, e não "Presencia/Lucas". A RN-014 conflita com a RNF-036 (revenda) e foi substituída.
- As configurações ficam numa tabela de chave e valor por empresa, com o formato de cada chave validado no código. Produtos e feriados têm tabelas próprias.
- O histórico de versões fica numa tabela própria. Restaurar recupera a versão anterior escolhida.
- Os feriados nacionais entram automaticamente, sem ninguém cadastrar. Cada empresa tem os seus feriados municipais.
- O que é escolha da empresa é cadastrado, não fixado no sistema. As estratégias do Comercial (A e B no legado) e as regras de prazo seguem isso.

Como aplico essa última decisão (minha escolha): o cadastro guarda os dados da empresa, e o código guarda só o comportamento que precisa de código, num catálogo que cresce com o sistema. Uma estratégia cadastrada escolhe um modelo de lead que a NODU sabe tratar (negócio local, que era a A; infoproduto, que era a B). Uma regra de prazo cadastrada escolhe um evento que a NODU sabe disparar. Deixar campos e fluxos totalmente cadastráveis seria um motor de campos personalizados, que não é o objetivo.

## Objetivos

1. A API guarda e valida as configurações da empresa e devolve o padrão quando nada foi gravado.
2. Só o Proprietário grava. Qualquer pessoa com acesso à empresa lê. O registro das chaves aceita outros papéis por chave, para a exceção da meta da semana (RF-021), que vem com o Comercial.
3. Cada gravação gera uma versão, com autor e data. Restaurar torna atual o valor de uma versão anterior.
4. Os feriados nacionais são calculados para qualquer ano, sem semente. Os feriados da empresa são incluídos, renomeados e arquivados pelo Proprietário.
5. A biblioteca de dias e horas úteis e o selo de prazo existem no domínio da API, com os testes do legado (`dias-uteis.test.js`, `prazos.test.js`) portados.
6. A tela `/config` mostra tudo isso com abas e lateral, e a barra lateral passa a ter um item só na seção Configuração.

## Fora deste bloco

- Fluxos modelo e as etapas (`fluxos_etapas_modelo`): ficam com o marco do Operacional, que usa a mesma biblioteca de dias úteis.
- O motor de alertas e quem consome as regras de prazo: vêm com o marco do Hoje.
- Feriados estaduais e um feriado nacional que a empresa não respeita (trabalhar num feriado nacional).
- O cadastro de estratégias (nome, modelo de lead, meta da semana, em uso, ordem) e a meta por estratégia: entram com o marco do Comercial, junto com os leads, e levam a exceção da RF-021 (o Comercial grava a meta). Por isso a chave `meta_semana {a, b}` do legado não existe na NODU; a carga do legado (api#10) converte A e B em duas estratégias cadastradas.
- A rota pública da marca para o portal do cliente: entra com o portal (ADR 0003), que identifica a empresa pelo link do cliente. Neste bloco fica só o serviço que devolve agência e contato.
- A carga das configurações do legado (api#10): quando vier, grava na empresa da Presencia pelas mesmas tabelas.

## Não pode acontecer

- Uma empresa ler ou gravar configuração, produto, feriado, regra ou versão de outra empresa, por qualquer caminho (id na URL, chave forjada, versão de outra empresa).
- Um papel sem permissão gravar. A tela esconde o botão, mas quem decide é a API.
- Uma gravação inválida apagar o valor atual (por exemplo, um checklist vazio ou um preço negativo).
- O código de um item do checklist mudar depois de criado: os projetos guardam os itens marcados pelo código.
- Restaurar uma versão apagar o histórico. Restaurar sempre pode ser desfeito.
- Um cálculo de data depender do fuso do servidor.
- Um produto ser apagado. Ele só sai de uso.

## Abordagens consideradas

**Armazenamento.**
- (escolhida) Tabela `config` de chave e valor por empresa, com o formato de cada chave validado no código. Produtos e feriados têm tabelas próprias. É a forma do legado, então a carga dos dados é direta. Os parâmetros que a RNF-035 e a RNF-050 ainda vão pedir entram sem migração.
- Uma tabela por assunto, com colunas fixas: banco mais rígido, mas cada parâmetro novo exige migração.

**Versões.**
- (escolhida) Tabela própria de versões. Restaurar recupera a versão escolhida.
- Usar o registro do sistema (antes e depois): custa menos, mas mistura a trilha de segurança com dado de negócio, e a regra de retenção é diferente.

**Feriados.**
- (escolhida) Nacionais calculados no código para qualquer ano (datas fixas e as móveis a partir da Páscoa). Os municipais ficam numa tabela por empresa. Some o risco do legado de faltar o ano seguinte (2028), e não há semente para manter.
- Lista por empresa com semente nacional copiada: cada ano novo exige migração em todas as empresas.
- Lista nacional única guardada no banco, mais as exceções da empresa: ainda depende de semente anual.

**Cálculo de dias úteis.**
- (escolhida) Uma regra pura no domínio da API. Ela recebe os feriados e o expediente e calcula sempre no fuso `America/Sao_Paulo`. As funções SQL do legado (`eh_dia_util`, `somar_dias_uteis`, `dias_uteis_entre`, `proximo_dia_util`) não voltam: a RF-039 pedia "usada por API e banco", mas na NODU as regras do banco viram domínio (ADR 0005), e a API é a única que calcula.

## Como fica

### Configurações (api-nodu)

Tabela `config`: `workspace_id uuid`, `key text`, `value jsonb`, `version int`, `updated_at`, `updated_by` (perfil). A chave primária é (`workspace_id`, `key`). A ausência de linha significa "valor padrão".

Chaves deste bloco. Os nomes das chaves são minha escolha, em inglês como o resto do código:

| Chave | Formato | Padrão | Quem grava |
|---|---|---|---|
| `brand` | `{ agency: string 2 a 60, contact: string até 60 }` | `agency` = nome da empresa no token (`tenantName`), `contact` vazio | Proprietário |
| `publication_checklist` | lista `{ id, name }`, com pelo menos um item | os 7 itens do legado (0022): dominio, ssl, whatsapp, servicos, formulario, pixel, velocidade | Proprietário |
| `business_hours` | `{ start: "HH:MM", end: "HH:MM" }`, com início antes do fim | 08:00 às 18:00 | Proprietário |

O registro das chaves (formato, padrão e papéis que gravam) fica num lugar só no domínio. Uma chave nova é uma entrada nesse registro, sem tabela nova. Uma chave fora do registro é recusada.

Checklist (RF-018, RN-013): a tela edita em texto, uma linha por item, no formato `código | nome` ou só `nome`. O parser vira domínio e segue o legado:
- o código é o slug (sem acento, minúsculo, `_`, até 40 caracteres) do código informado ou do nome;
- recusa linha inválida, item repetido e lista vazia, com a mesma mensagem do legado.

Além disso, a gravação recusa a lista que mudar o código de um item existente. Na prática, isso significa recusar um nome existente que aparece com outro código. O detalhe fica com quem implementa, mas a regra é que o código não muda.

Leitura: qualquer pessoa com acesso à empresa lê todas as chaves, já com o padrão aplicado. Gravação: uma rota por chave, que valida pelo registro e confere o papel.

### Produtos (api-nodu)

Tabela `products` por empresa, com chave (`workspace_id`, `id`):
- `id` é o código fixo do legado: visao, tracao, escala, landing, site, prova_diagnostico, prova_sprint, prova_gestao, prova_criacao;
- `name`, `method` (pulso, prova, avulso), `kind` (único, mensal), `price_cents` em centavos inteiros (vazio permitido, nunca negativo), `active`, `sort_order`, `version`.

Dinheiro é sempre tratado em centavos inteiros, sem pontuação, no banco, na API e nas ações da tela (decisão do dono). A conversão fica só na borda da tela, em duas funções do web-nodu: `toCents`, que lê o texto digitado em reais, e `toReal`, que mostra os centavos em reais.

O catálogo de códigos, nomes, métodos, tipos e ordem vem do legado (0012). Os métodos amarram os fluxos do sistema, então nesta fase a empresa não cria produtos: só edita o preço e o "em uso" (RF-016). O produto nunca é apagado.

A semente é idempotente e roda quando a empresa ganha o primeiro perfil (no provisionamento) e numa migração para as empresas que já existem. Minha escolha: a semente entra com o **preço vazio** e **em uso**, porque os preços da Presencia não valem para outra empresa e o padrão do legado é ativo. Os preços reais da Presencia chegam com a carga do legado (api#10).

Mudança de produto vale para os próximos clientes e relatórios (RN-012). Nada recalcula o que já existe.

### Versões (api-nodu)

Tabela `config_versions`: `workspace_id`, `subject text`, `version int`, `value jsonb`, `created_by` (perfil), `created_at`, `restored_from int` (nulo, ou a versão restaurada). A chave é (`workspace_id`, `subject`, `version`).

Os assuntos versionados são cada chave de `config` (`config:brand`, ...), cada produto (`product:visao`, ...) e cada regra de prazo (`deadline_rule:<id>`). Os feriados não têm versão: eles têm arquivamento.

- Toda gravação aceita cria a versão seguinte do assunto, com o valor completo, na mesma transação da gravação e da auditoria (ADR 0011).
- O padrão é a versão 0. Ela não é gravada e é mostrada no histórico como "Padrão". Assim, "restaurar padrão" (pedido pela spec) é restaurar a versão 0. Nas chaves de `config`, restaurar a versão 0 volta a seguir o padrão calculado: a marca restaurada continua acompanhando o nome da empresa no login central, em vez de congelar o nome do dia.
- Restaurar a versão N torna atual o valor da versão N, sob as mesmas regras de papel e validação da gravação. Minha escolha: restaurar grava uma versão nova com `restored_from = N`, em vez de apagar as versões posteriores. Assim, o histórico não perde nada e a própria restauração pode ser desfeita.
- Gravações concorrentes: a gravação recebe a versão que a tela leu e é recusada (conflito) se a versão atual for outra. Assim, duas pessoas editando ao mesmo tempo não se sobrescrevem sem aviso.
- O histórico de um assunto é listado do mais novo para o mais antigo, com autor (nome do perfil), data e se veio de uma restauração.

### Feriados (api-nodu)

**Nacionais.** São calculados no domínio para qualquer ano:
- datas fixas: Confraternização Universal (1/1), Tiradentes (21/4), Dia do Trabalho (1/5), Independência (7/9), Nossa Senhora Aparecida (12/10), Finados (2/11), Proclamação da República (15/11), Consciência Negra (20/11) e Natal (25/12);
- datas móveis, a partir da Páscoa: Sexta-feira Santa (Páscoa menos 2 dias) e Corpus Christi (Páscoa mais 60 dias).

É a mesma lista da semente do legado (0002). Carnaval não entra, como no legado. O teste confere 2026 e 2027 contra a semente do legado.

**Da empresa.** Tabela `holidays`: `id uuid`, `workspace_id`, `date date`, `name`, `archived_at`, `created_at`. Datas ativas são únicas por empresa. O Proprietário inclui, renomeia e arquiva (RF-019), e pode desarquivar.
- Incluir numa data que já é feriado nacional é recusado.
- Incluir numa data em que já existe um feriado arquivado da empresa desarquiva esse feriado com o nome novo. É minha escolha, para não deixar duas linhas na mesma data.

**Lista.** A rota devolve os feriados de um ano: nacionais (marcados como nacionais, sem ações) e os da empresa, em ordem de data. Os arquivados só aparecem quando pedidos.

### Calendário útil (api-nodu, domínio puro)

Um módulo de calendário no domínio, sem Nest nem Prisma:
- recebe o conjunto de feriados (datas `YYYY-MM-DD`) e o expediente;
- calcula no fuso `America/Sao_Paulo`, independente do fuso do processo (RNF-012, RNF-026, RNF-056).

Funções:
- `today()`: data de hoje em São Paulo, pelo relógio do domínio (`clock.ts`). É a fonte única de "hoje" e substitui as variações de `hojeIso` do legado;
- `isBusinessDay`;
- `nextBusinessDay`;
- `addBusinessDays`;
- `addBusinessHours`;
- `businessDaysBetween`;
- `mondayOfWeek`.

Regras:
- RN-015: dia útil é de segunda a sexta, menos os feriados. Somar 0 dias úteis devolve o próximo dia útil (o próprio dia, se for útil).
- RN-016: abaixo de 24 h, as horas contam só dentro do expediente da empresa (lido de `business_hours`, e não mais fixo em 8h às 18h): sexta 17h + 2 h = segunda 9h. Com 24 h ou mais, cada 24 h vale 1 dia útil, no mesmo horário: sexta 15h + 24 h = segunda 15h. A interpretação continua "a confirmar com o Lucas", como registrado nos requisitos; o teste fixa o comportamento do legado.
- Os testes do legado `dias-uteis.test.js` e `prazos.test.js` são portados com os mesmos casos.

Um serviço de aplicação monta o calendário da empresa: nacionais do intervalo, mais os feriados ativos da empresa, mais o expediente. É ele que os próximos marcos chamam.

**Selo de prazo** (RF-038, RN-017), função pura:

| Situação | Selo |
|---|---|
| status feito | Concluído |
| sem vencimento | Sem prazo |
| vencido e aguardando o cliente | Aguardando o cliente (prazo pausado), que não conta como atraso da equipe |
| vencido | Atrasado |
| vence hoje | Vence hoje |
| vence no futuro | No prazo |

O selo devolve o id e o rótulo do legado. A cor fica com a tela.

### Regras de prazo (api-nodu, RF-020)

Tabela `deadline_rules` por empresa: `id uuid`, `workspace_id`, `name`, `event` (código do evento no catálogo), `offset int` (maior que zero), `unit` (horas úteis, dias úteis, dias corridos), `role` (papel responsável: owner, sales, strategy, performance), `active`, `version`, `archived_at`. É a fonte única dos prazos que no legado estão fixos no motor.

O Proprietário cadastra, edita (nome, deslocamento, unidade, papel, em uso), arquiva e desarquiva regras, com versão. Uma regra nunca é apagada. Pode haver mais de uma regra para o mesmo evento (por exemplo, lembrete com 2 dias úteis e cobrança com 5).

**Catálogo de eventos** (no domínio, código): cada evento tem código, rótulo em pt-BR e as unidades que aceita. O catálogo cresce quando um marco novo passa a disparar um evento. Ele começa com os dois eventos cujos prazos o legado já documenta (RN-029 e RN-221 em `docs/requisitos.md`):

| Evento | Rótulo | Regra inicial da empresa |
|---|---|---|
| `handoff_new` | Passagem nova sem atendimento | 2 horas úteis, papel strategy |
| `campaign_stalled` | Campanha parada | 1 hora útil, papel performance |

As duas regras iniciais entram para cada empresa pela mesma semente idempotente dos produtos. Minha escolha: horas úteis, como diz a spec, e não as horas corridas do SQL do legado; a interpretação continua marcada para confirmar com o Lucas. Os demais prazos do motor entram como eventos do catálogo no marco do Hoje, depois da extração autorizada do SQL de produção (api#10).

Nesta fase ninguém consome as regras: elas ficam prontas para o marco do Hoje.

### Marca (api-nodu)

- O serviço de marca devolve `{ agency, contact }`, com o padrão aplicado a partir do nome da empresa.
- O `/me` passa a trazer a marca da empresa atual, e a tela usa esse valor onde hoje mostra o nome fixo.
- O portal recebe só agência e contato, quando ganhar a rota (fora deste bloco). Neste bloco o padrão vem do token, então o serviço só funciona dentro de uma requisição autenticada. Guardar o nome da empresa para usos sem token (portal, rotinas) fica com o marco do portal.
- A RN-014 em `docs/requisitos.md` é atualizada para a decisão nova, com um ADR curto.

### Rotas (api-nodu, prefixo `/api/v1`)

Os nomes são minha escolha, no padrão das rotas atuais:

| Rota | O que faz | Quem |
|---|---|---|
| `GET /config` | todas as chaves, já com o padrão, e a versão de cada uma | qualquer pessoa com acesso |
| `PUT /config/:key` | grava uma chave (corpo: `value`, `version` lida) | papéis do registro da chave |
| `GET /products`, `PATCH /products/:id` | lista e edita o preço e o "em uso" | lê qualquer um, grava o Proprietário |
| `GET /holidays?year=&archived=` | nacionais mais os da empresa | qualquer pessoa com acesso |
| `POST /holidays`, `PATCH /holidays/:id`, `POST /holidays/:id/archive`, `POST /holidays/:id/unarchive` | mantém os feriados da empresa | Proprietário |
| `GET /deadline-rules`, `GET /deadline-rules/events` | regras da empresa e catálogo de eventos | qualquer pessoa com acesso |
| `POST /deadline-rules`, `PATCH /deadline-rules/:id`, `POST /deadline-rules/:id/archive`, `POST /deadline-rules/:id/unarchive` | cadastra e mantém | Proprietário |
| `GET /config-versions/:subject` | histórico do assunto | Proprietário |
| `POST /config-versions/:subject/:version/restore` | restaura | quem pode gravar o assunto |

As entradas são validadas com Zod (mensagens em pt-BR). Os erros seguem os códigos existentes da API. Toda gravação passa pela auditoria (ADR 0011).

### Tela `/config` (web-nodu)

**Rotas.** Cada aba é um segmento: `/config/usuarios`, `/config/produtos`, `/config/empresa`, `/config/checklist`, `/config/calendario` e `/config/registro`. A subparte vai em `?secao=`, como no Kontal. `/config` redireciona para a primeira aba que a pessoa vê. As rotas que já existem (`usuarios/[id]`, `usuarios/arquivadas`, `registro`) continuam funcionando dentro do layout novo.

**Layout** (`config/layout.tsx`):
- cabeçalho "Configurações", com o subtítulo e as abas em pílula à direita (as mesmas classes do Kontal, com as cores da NODU);
- grade `lg:grid-cols-[20rem_minmax(0,1fr)] xl:grid-cols-[22rem_minmax(0,1fr)]`;
- à esquerda, o card de resumo (nome da empresa atual e o papel da pessoa) e, embaixo, os cards das subpartes da aba (ícone em quadrado, título, descrição curta e chevron; o ativo em `bg-primary`);
- à direita, o conteúdo.

```
Configurações                         [Usuários][Produtos][Empresa][Checklist][Calendário][Registro]
┌──────────────────────┐ ┌──────────────────────────────────────────────┐
│ Clínica Aurora       │ │ Feriados de 2026            [ano ▾] [+ Novo]  │
│ Proprietário         │ │ 01/01  Confraternização Universal  Nacional   │
└──────────────────────┘ │ 19/03  Aniversário da cidade       [editar]   │
┌──────────────────────┐ │ ...                                           │
│▣ Feriados          › │ └──────────────────────────────────────────────┘
│□ Expediente        › │
│□ Regras de prazo   › │
│□ Versões           › │
└──────────────────────┘
```

| Aba | Subpartes da lateral | Quem vê |
|---|---|---|
| Usuários | Pessoas, Arquivadas | Proprietário |
| Produtos | PULSO, PROVA, Avulsos, Versões | Proprietário |
| Empresa | Identidade, Versões | Proprietário |
| Checklist | Itens, Versões | Proprietário |
| Calendário | Feriados, Expediente, Regras de prazo, Versões | Proprietário |
| Registro | Acessos, Alterações | Proprietário e Estratégico |

O Estratégico vê só a aba Registro. Com uma aba só, a barra de abas não aparece e o título continua. A tela usa as permissões do `/me`, mas a API decide.

**Versões.** A subparte Versões lista o histórico do assunto escolhido (para produtos e regras, primeiro se escolhe o item), com autor, data e "Restaurar". Restaurar pede confirmação e mostra o valor que volta.

**Formulários.** São Server Actions com melhoria progressiva, como em Usuários. Um conflito de versão mostra "Alguém alterou isto enquanto você editava. Recarregue para ver a versão atual." O checklist é editado em texto, com a explicação do formato e o erro do parser na linha.

**Barra lateral.** `SETTINGS_SECTION` passa a ter um item só, "Configurações" (`/config`, ícone de engrenagem), para o Proprietário e o Estratégico. O Comercial e o Tráfego pago continuam sem a seção.

## Organização do código

**api-nodu.** As camadas atuais, com a regra de arquitetura (`architecture.spec.ts`) valendo:
- domínio: `domain/settings` (registro das chaves, parser do checklist, marca), `domain/calendar` (feriados nacionais, dias e horas úteis, selo), `domain/products`, `domain/holidays`, `domain/deadline-rules` e as portas de repositório;
- aplicação: os serviços de cada assunto e o de versões;
- infraestrutura: os repositórios Prisma;
- apresentação: um módulo Nest por assunto.

**web-nodu.** O que é exclusivo de `/config` fica em `app/(app)/config/_components`, `_hooks` e `_utils`, e cada aba guarda o que é só dela. O que outras rotas usam (o selo de prazo na tela, por exemplo) só sobe para `lib/` quando houver um segundo uso. Sem god objects, sem código morto e sem duplicação (convenções do projeto).

## Testes que provam o bloco

- **Domínio (unidade):**
  - registro das chaves: formato, padrão e papéis;
  - parser do checklist: os casos do legado, mais a troca de código recusada;
  - feriados nacionais de 2026 e 2027 iguais à semente 0002, e Páscoa conferida até 2030;
  - dias e horas úteis com os casos portados do legado e o expediente vindo da configuração, rodando com `TZ` diferente de São Paulo;
  - selo de prazo com os seis casos.
- **e2e (banco `nodu_e2e`):**
  - o padrão aparece sem nada gravado;
  - gravar gera versão;
  - restaurar a versão 0 e uma versão do meio;
  - conflito de versão;
  - o Comercial é recusado em `brand`;
  - regra de prazo com evento fora do catálogo, unidade não aceita pelo evento ou deslocamento zero recusada;
  - o Estratégico é recusado em todas as gravações;
  - nenhuma rota devolve ou altera dado de outra empresa (configuração, produto, feriado, regra e versão);
  - preço negativo recusado e preço vazio aceito;
  - feriado em data nacional recusado;
  - semente dos produtos idempotente.
- **web (unidade):**
  - abas e lateral por papel (o Estratégico vê só Registro);
  - redirecionamento de `/config`;
  - a barra com um item só;
  - formulários com erro e conflito;
  - histórico e restaurar.

## Regras de entrega

- Commits só com a linha de título, sem corpo e sem assinatura.
- Push só para `milestone/01-fundacao`. Nada vai para `develop` nem para `main`.
- Migrações aplicadas no banco de dev com `migrate deploy`.
- Verificação completa de cada repositório antes de cada commit de tarefa:
  - api-nodu: lint, typecheck, knip, testes e e2e;
  - web-nodu: lint, typecheck, knip, formatação e testes.
- Conferência no navegador com o ambiente de dev local (dois papéis e as duas empresas de teste).

## O que fica com quem implementa

- Os nomes internos de classes, arquivos e componentes, dentro das convenções.
- Os textos de ajuda e os ícones de cada subparte.
- A forma exata de detectar a troca de código no checklist, desde que o código nunca mude.

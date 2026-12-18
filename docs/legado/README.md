# Levantamento do ERP legado

Retrato do ERP legado (`luizantoniotrx/erp-presencia`, Next.js + Supabase) feito em 13/12/2026 para a reescrita da NODU. O código e as migrações do legado são a referência do que roda em produção; a especificação do legado (`ESPECIFICACAO.md`) mostra a intenção. Cada divergência entre os dois está anotada.

| Arquivo | Área |
|---|---|
| [plataforma.md](plataforma.md) | Login, papéis e permissões, configurações, auditoria, Hoje, alertas, agenda, rotinas, CRM, API externa v1, importação, segurança e LGPD |
| [comercial.md](comercial.md) | Leads das Estratégias A e B, Exame P e U, duplicados, cidades e nichos, passagem Comercial → Operação |
| [operacional.md](operacional.md) | Cliente 360, jornadas, PULSO, PROVA, avulsos, financeiro, tarefas, reuniões, documentos e conversa |
| [trafego-portal-relatorios.md](trafego-portal-relatorios.md) | Tráfego pago, portal do cliente (funções `portal_*`), relatórios, PDFs e boletins |

Cada arquivo traz: contexto, modelo de dados, requisitos, rotas e telas legadas, sugestão de issues e riscos para o cutover. Os IDs de requisito já são os do registro mestre ([../requisitos.md](../requisitos.md)).

Este levantamento não substitui o retrato do banco de produção: várias funções e gatilhos foram alterados direto no banco, fora das migrações. A extração do schema e das funções reais está prevista na [api#10](https://github.com/usepresencia/api-nodu/issues/10), na milestone M11, antes do mapeamento e da carga de dados. A extração ainda não foi concluída; seu resultado deve ser comparado com este levantamento antes do cutover.

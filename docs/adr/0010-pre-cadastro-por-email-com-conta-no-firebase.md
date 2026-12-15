# 0010. Pré-cadastro por e-mail com conta no Firebase

## Contexto

O registro mestre (RF-008) deixava pendente como o Proprietário cadastra uma pessoa. O legado criava o usuário no Supabase com uma senha provisória. Na reescrita o login é do login central (ADR 0006), e a NODU não guarda nem define senhas. As opções eram um convite no IdP ou um pré-cadastro por e-mail. O dono aprovou o pré-cadastro.

## Decisão

- O Proprietário informa nome, e-mail e papéis em `POST /api/v1/users`. A api-nodu cria o perfil sem `authSub`.
- Antes da transação, a API garante a conta no Firebase da Presencia: `getUserByEmail` e, se não existir, `createUser({ email, displayName, emailVerified: true })`, sem senha.
- A pessoa define a senha em "Esqueci minha senha" do login central, o que prova a posse do e-mail.
- Conta que já existe no login central é reaproveitada (`getUserByEmail`), sem alterar o `emailVerified` dela. Se essa conta ainda não confirmou o e-mail, o primeiro acesso é recusado com `EMAIL_NOT_VERIFIED` (403), porque uma conta não verificada pode ter sido criada por outra pessoa com aquele e-mail. A pessoa só vincula depois de usar "Esqueci minha senha", que marca o e-mail como verificado (confirmado no Firebase Emulator). A web leva esse caso à página `/confirmar-email`, que explica o passo.
- No primeiro login, o vínculo por e-mail verificado liga o `sub` ao perfil ([ADR 0007](0007-vinculo-de-perfil-por-email-verificado.md)).
- Como o `firebaseUid` já existe no cadastro, a pessoa vira membro da NODU no Firestore já no pré-cadastro, e a NODU aparece em `/produtos` desde o primeiro login ([ADR 0009](0009-nodu-na-tela-de-produtos-do-login-central.md)).
- E-mail já usado por qualquer perfil, mesmo arquivado, é recusado com `CONFLICT` ("Já existe um perfil com este e-mail. Fale com o proprietário.") antes de qualquer chamada ao Firebase.
- Falha no Firebase responde `SERVICE_UNAVAILABLE` ("Não foi possível concluir esta operação.") e nenhum perfil é gravado.
- Dentro de uma transação do Postgres, uma violação de unicidade a aborta. Por isso a criação do perfil usa `createMany({ skipDuplicates: true })` e lê o registro de novo.

## Consequências

- A NODU não gera, envia nem guarda senha provisória.
- A API passa a escrever no Firebase Auth, além do Firestore, e precisa da conta de serviço com essa permissão.
- Se a conta no Firebase for criada e a transação falhar, a conta fica sem perfil. Ela não dá acesso, e uma nova tentativa a reaproveita por `getUserByEmail`.
- Perfil pré-cadastrado só passa a ter `authSub` depois do primeiro login.

## Status

Aceita (14/12/2026). Substituída em 15/12/2026.

## Substituída pelo acesso central (ADR 0002 do auth)

O convite e as contas passaram para o login central (`api-auth-presencia`, ADR 0002, desenho `2026-12-14-convites-e-acesso-central-design.md`). A NODU deixou de criar contas no Firebase, de pré-cadastrar perfis e de gravar membros no Firestore:

- `POST /api/v1/users` saiu. O web-nodu convida pela API de gestão do auth, com o papel principal da pessoa.
- O perfil nasce do evento `access.granted` (webhook `POST /api/v1/access-events`) ou do primeiro login de quem tem o vínculo no token (`noduMemberships`), o que chegar primeiro.
- O vínculo por e-mail só liga um perfil antigo sem login ao novo acesso; `EMAIL_NOT_VERIFIED`, `INITIAL_OWNER_EMAILS` e o Firebase saíram da API.

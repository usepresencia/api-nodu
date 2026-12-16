# 0009. NODU na tela de produtos do login central

## Contexto

A tela `/produtos` do login central (web-auth-presencia) lista os produtos que o `/session/me` do api-auth-presencia devolve. O auth monta essa lista a partir dos membros gravados no Firestore do projeto Presencia, em `workspaces/{empresa}/products/{produto}/members/{uid}`, com o nome da empresa em `workspaces/{empresa}`. O Kontal grava os seus membros nesse caminho pelo Firebase Admin. A ADR 0006 deixou o acesso da NODU só nos perfis da api-nodu, e por isso a NODU não aparecia na tela de produtos. O dono decidiu que a NODU precisa aparecer.

## Decisão

- A api-nodu grava no Firestore, pelo Firebase Admin, o workspace da agência (`NODU_WORKSPACE_ID`, com o nome `NODU_WORKSPACE_NAME`) e o produto `nodu` nele, no boot, sem sobrescrever o que já existe.
- Membro do produto é o perfil ativo, não arquivado e com pelo menos um papel. O documento do membro fica em `workspaces/{empresa}/products/nodu/members/{uid do Firebase}`, com `uid` e `role` (o papel principal: admin, strategy, sales e performance, nessa ordem). Perfil sem papel ou bloqueado não tem documento.
- O perfil guarda o `firebaseUid` do token (`profiles.firebase_uid`), e a API recusa token de outro projeto Firebase (`FIREBASE_PROJECT_ID`).
- A sincronização acontece quando o perfil é criado, vinculado por e-mail ou recebe o `firebaseUid` pela primeira vez. Mudanças de papel, ativação e arquivamento pelo administrador sincronizam no plano 2 da M01.
- Os papéis e as permissões continuam decididos pela api-nodu (ADR 0006); o documento no Firestore só faz a NODU aparecer na tela de produtos. O client `web-nodu` não pede claims (`firebaseClaims` vazio).
- Falha ao gravar no Firestore fica no log e não impede o login.
- Os testes e2e rodam contra o emulador do Firestore (convenções, seção 3.5).

## Consequências

- A api-nodu passa a precisar da conta de serviço do Firebase (`FIREBASE_CLIENT_EMAIL` e `FIREBASE_PRIVATE_KEY`) ou da credencial padrão da aplicação no servidor.
- O primeiro acesso de cada pessoa precisa passar pela NODU (pelo endereço dela) para o documento existir; depois disso ela vê a NODU em `/produtos`.
- Duas fontes guardam quem tem acesso (perfis na api-nodu e membros no Firestore); a api-nodu é a dona e o Firestore é um reflexo, refeito a cada sincronização.

## Status

Aceita (14/12/2026). Substituída em 15/12/2026.

## Substituída pelo acesso central (ADR 0002 do auth)

O login central passou a guardar quem tem acesso a cada produto e a montar a tela `/produtos` com o próprio Postgres (catálogo da NODU com `accessSource: auth`). A api-nodu deixou de gravar membros no Firestore e perdeu a conta de serviço do Firebase; os perfis são uma cópia local, atualizada pelo webhook de acesso e pelo login (ADR 0010, seção "Substituída").

## Substituída em parte pela NODU multiempresa

A empresa fixa (`NODU_WORKSPACE_ID` e `NODU_WORKSPACE_NAME`) deixou de existir: a empresa vem do token (ADR 0012).

# 0007. Vínculo de perfil por e-mail verificado

## Contexto

A ADR 0006 localiza o perfil pelo `sub` do login central e mantém o e-mail único em `profiles`. Na revisão do plano 1 da M01 apareceu o efeito disso: uma segunda conta do login central (outro `sub`) com um e-mail já cadastrado esbarrava no índice único e recebia erro 500 em toda requisição. O mesmo aconteceria com os perfis carregados do legado na M11 e com quem troca de e-mail no login central. A ADR 0006 dizia que trocar de conta cria um perfil novo, o que o índice único impedia.

O pacote `@usepresencia/auth` orienta usar o e-mail para vincular contas somente quando `emailVerified` é verdadeiro.

## Decisão

- O e-mail do perfil é gravado sempre em minúsculas.
- Conta nova (`sub` desconhecido) com e-mail já cadastrado:
  - com e-mail verificado, o perfil existente passa a ser dessa conta (`auth_sub` atualizado), mantendo papéis e restrições;
  - sem e-mail verificado, a API responde 409 `CONFLICT` com a mensagem "Já existe um perfil com este e-mail. Fale com o proprietário."
- Conta conhecida com e-mail verificado diferente do gravado: o perfil passa a usar o novo e-mail, desde que ele não pertença a outro perfil.
- Substitui o trecho da ADR 0006 que diz que trocar de conta cria um perfil novo.

## Consequências

- A carga do legado (M11) pode gravar os perfis com o e-mail e sem o `sub`; o primeiro acesso de cada pessoa vincula a conta.
- Duas contas com o mesmo e-mail verificado se alternam no mesmo perfil; o perfil fica com a última que entrou.
- E-mail não verificado nunca toma um perfil existente.

## Status

Aceita (13/12/2026). Revista em 16/12/2026.

## Revisão de 16/12/2026 (acesso central)

Com o acesso no login central (ADR 0010, seção "Substituída"), a regra ficou assim:

- Só o login liga um perfil por e-mail, e só um perfil ainda sem login (`auth_sub` nulo), com o e-mail verificado. Sem e-mail verificado, 409 `CONFLICT` com "Já existe um perfil com este e-mail. Fale com o responsável pelo acesso."
- Perfil que já tem login não passa para outra conta: a segunda conta recebe 403 `ACCESS_NOT_GRANTED` ("Este e-mail já pertence a outro acesso na NODU."). Deixa de valer a alternância entre duas contas com o mesmo e-mail.
- O webhook de acesso nunca liga por e-mail: o evento não prova que o e-mail é da pessoa. Vínculo ativo para um e-mail que já tem perfil sem login é ignorado até o primeiro login.

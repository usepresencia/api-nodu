/**
 * Regras e operações de perfis e autenticação.
 * @module 0015-identidade-e-politicas-de-acesso
 * @author presencia.com.br
 */
# Identidade e políticas de acesso

## Contexto
O login central fornece sub, e-mail verificado e vínculos por empresa. O identificador Firebase não tem consumidor na NODU.

## Decisão
Remover firebaseUid e sua coluna e índice em migração aprovada. Eventos legados podem enviar o campo, que é descartado sem validação. O vínculo de perfil antigo exige e-mail verificado. O webhook nunca vincula por e-mail. Tokens anteriores a mudanças de acesso respeitam tolerância de um segundo no iat; eventos são idempotentes, ordenados por identidade e retidos por 30 dias, mantendo a última referência de acesso.
Manter decorators, políticas e códigos de painéis e financeiro para primeiro uso na M02. Manter allowedClientIds e restrictClients para primeiro uso na M03. A autenticação exige tenant válido e papéis do vínculo; o perfil bloqueado não pode entrar, incluindo vencedores de corrida. A assinatura do webhook usa o corpo original antes da validação, aceitando segredos atual e anterior.

## Consequências
A remoção da coluna é destrutiva e não altera o pacote externo de autenticação. A auditoria de perfil é calculada antes da gravação e só acompanha mudanças persistidas. A semente permanece inalterada neste lote.

## Status
Aceita.

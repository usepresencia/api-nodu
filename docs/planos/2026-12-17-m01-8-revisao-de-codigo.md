# M01.8: revisão de código, plano de implementação

> **Para agentes:** use superpowers:subagent-driven-development para executar tarefa por tarefa. Passos em checkbox (`- [ ]`).

**Objetivo:** fechar a M01 com a api e o web sem quebra de padrão, sem código morto, sem duplicação e com responsabilidade única, aplicando os achados das revisões de 17/12/2026 e as decisões do dono.

**Arquitetura:** cada tarefa é um lote das revisões, com arquivos exclusivos. A api e o web andam em duas trilhas independentes; dentro de cada repositório, um lote por vez.

**Stack:** NestJS 12, Prisma 7, Vitest (api); Next.js 16, React 19, Vitest (web).

**Fontes (autoridade):**
- api: `docs/revisoes/2026-12-17-revisao-de-codigo.md` (achados API-NN e lotes A a E).
- web: `web-nodu/docs/revisoes/2026-12-17-revisao-de-codigo.md` (achados WEB-NN e lotes 0 e A a F).
- Padrão: `codigo/convencoes.md`; regra do frontend: `_hooks`, `_components` e `_utils` exclusivos na rota, os compartilhados com a mesma estrutura em `src/lib/`.

## Decisões do dono (17/12/2026)

1. **API-07, empresa nasce vazia.** Nenhum produto, checklist ou dado da Presencia pré-cadastrado; o método do produto deixa de ser enum fixo e vira cadastro da empresa. Nova ADR substitui o trecho da ADR 0013; migração do enum aprovada como destrutiva. Os dados da Presencia entram na carga da M11.
2. **API-16, remover `firebaseUid`.** Sai do domínio, do login, do webhook, do mapper e do banco (coluna e índice único), com `-- nodu:destrutiva-aprovada` na migração.
3. **API-24, API-25, API-26, código preparado sem uso fica.** Biblioteca de dias úteis e selo de prazo, `@RequirePanel`/`@RequireFinancial` e clientes liberados ficam; o registro de requisitos e a ADR do contexto dizem em que milestone cada um ganha o primeiro uso (painéis na M02, clientes e prazos na M03).

## Decisões do controlador

- **API-02:** a autorização de escrita fica num lugar só, `assertCanWrite` a partir do `writers` do recurso, aplicada por guard na apresentação e registrada em ADR; o caso de uso não repete a checagem e o histórico de versões usa o mesmo `writers`.
- **API-08:** um código por tipo de falha: esquema inválido = `VALIDATION_ERROR` (400); regra de negócio do valor = `VALUE_INVALID` (422, substitui `SETTING_INVALID`). O web trata os dois.
- **Comentários de porquê (API-10, WEB-02):** cada lote limpa os próprios arquivos; o porquê vai para ADR.

## Global Constraints

- Branch `milestone/01-fundacao` nos dois repositórios; nada vai para `main` nem `develop`; push só na milestone, ao fim de cada trilha.
- Commits só com a linha de título, sem corpo, sem `Co-Authored-By`, sem travessões.
- Sem mudança de comportamento visível além do que as decisões acima pedem; contratos HTTP entre api e web mudam só onde a decisão pede (códigos de erro, produtos sem semente, sem `firebaseUid`).
- Migração nova com nome posterior a `20261222120000_indices_de_consulta`; destrutiva só com a linha de aprovação.
- Cada lote termina com `knip` limpo e sem nenhum export, arquivo ou dependência sem uso criado.
- Verificação api: `npm run lint && npm run typecheck && npm run knip && npm test && npm run test:e2e && npm run check:migrations`; web: `npm run lint && npm run typecheck && npm run knip && npm run format:check && npm test` (duas vezes) e `npm run build`. PATH: `export PATH=~/.nvm/versions/node/v25.9.0/bin:$PATH`.

## Review Focus

1. Autorização: nenhuma rota de escrita perde a checagem ao centralizar (API-02); papel sem permissão continua recebendo 403.
2. Empresa vazia: telas de produtos, checklist e regras de prazo funcionam sem nenhum cadastro (estado vazio, sem erro).
3. Login de perfil antigo sem `firebaseUid` continua funcionando; o webhook aceita evento que ainda traga o campo.
4. Renomeações e mudanças de pasta no web não deixam import quebrado nem teste apontando para mock antigo.
5. Códigos de erro: o web mostra a mensagem certa para `VALIDATION_ERROR` e `VALUE_INVALID`.

---

## Trilha api (um lote por vez, nesta ordem)

### Task 1: api Lote E, suporte dos testes e2e
Itens do Lote E da revisão da api. Commit `refactor(teste): suporte dos e2e sem duplicação`.

### Task 2: api Lote C, persistência
Itens do Lote C (inclui API-06: o `prune` sem `DELETE FROM` cru, coberto pelo teste de arquitetura). Commit `refactor(banco): persistência sem duplicação e sem exclusão física`.

### Task 3: api Lote D, apresentação transversal
Itens do Lote D. Commit `refactor(api): apresentação transversal com responsabilidade única`.

### Task 4: api Lote A, perfil, identidade e autenticação
Itens do Lote A, com a decisão 2 (remover `firebaseUid`) e a decisão 3 para API-25 e API-26; adotar `isUniqueViolation` do Lote C. Commit(s) `refactor(perfis): ...` e `feat(perfis): remove o firebaseUid`.

### Task 5: api Lote B, cadastros versionados e configurações
Itens do Lote B, com API-02 e API-08 pelas decisões do controlador, a decisão 3 para API-24 e a decisão 1 (empresa vazia, método do produto como cadastro, nova ADR e migração). Commit(s) `refactor(configuracoes): ...` e `feat(produtos): empresa nasce sem catálogo`.

### Task 6: docs e push da api
`docs/plano-de-migracao.md` (M12 da padronização da UI, api#10 na M11, api#79 na M03), `docs/legado/README.md` (extração na M11), `docs/requisitos.md` (milestones do primeiro uso da decisão 3, RN e RF da decisão 1). Push da api. Commit `docs: plano de migração e requisitos depois da revisão`.

## Trilha web (um lote por vez, nesta ordem)

### Task 7: web Lote F, documentação e configuração
ADRs 0004 a 0006, WEB-10 e WEB-12. Commit `docs(adr): decisões do BFF, do proxy e do login`.

### Task 8: web Lote 0, fundação de escrita e blocos compartilhados
Itens do Lote 0. Commit(s) `refactor(web): ...`.

### Task 9: web Lote E, auth, proxy e segurança
Itens do Lote E. Commit `refactor(auth): ...`.

### Task 10: web Lote D, shell e navegação
Itens do Lote D. Commit `refactor(shell): ...`.

### Task 11: web Lote C, registro
Itens do Lote C. Commit `refactor(registro): ...`.

### Task 12: web Lote A, usuários
Itens do Lote A. Commit `refactor(usuarios): ...`.

### Task 13: web Lote B, configuração
Itens do Lote B, mais: estado vazio de produtos e checklist (decisão 1), método do produto como cadastro conforme o contrato da Task 5, e tratamento de `VALIDATION_ERROR` e `VALUE_INVALID` (API-08). Depende da Task 5. Push do web. Commit(s) `refactor(configuracoes): ...` e `feat(produtos): ...`.

### Task 14: conferência no navegador
Ambiente local (web 3000, api 3333, auth, emuladores): login, troca de empresa, todas as abas de `/config` com empresa nova vazia e com dados, salvar, restaurar versão, usuários. Capturas `m018-*.png` no scratchpad.

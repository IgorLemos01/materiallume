# SAL-178 — checkpoint de implementação

## Feito
- Contrato aditivo `packages/contracts/src/conteudo.ts` com ItemConteudo e QuestaoSugerida, e 19 testes novos.
- Migração 0046: tabela conteudos_programaticos com RLS, RPC de escrita idempotente por UUID, leitura do professor/direção da escola, revokes e search_path vazio.
- Enunciado e alternativas opcionais em questoes. prova_criar copiada da 0038, acrescentando apenas campos novos; gatilho de congelamento e limite de questões preservados.
- pgTAP da 0046 e matriz de perfis/inventário atualizados; não executados aqui.
- /professor/conteudo com menu, cadastro/edição do material, marcação como dado, importação TSV com prévia e erros por linha. Lote atômico, até 200 linhas; formulário e planilha preservados em erro.
- Ações validam com Zod e conferem sessão/turma; nomes recusados pela mesma detecção do copiloto, sem chamar modelo. Lista de nomes indisponível impede salvar.
- Formulários com method=post e onSubmit, datas DD/MM/AAAA, estados carregando/vazio/erro/sem permissão.
- E2E escrito para teclado, axe, 375/1440, persistência, material, planilha, erros e perfil negado. Incluído no pnpm test do web.

## Verificação
- pnpm --filter @lume/contracts test: 111/111 passaram.
- pnpm --filter @lume/contracts typecheck: passou.
- pnpm --filter @lume/web typecheck: passou.
- Unidade nova do web: 4/4 passaram.
- pnpm --filter @lume/web test: build de produção passou; verificações iniciais e várias suítes unitárias passaram. Parou na suíte de indicadores porque Chromium não está visível neste sandbox.
- E2E novo: tentou iniciar; sem veredito, executável ausente em ~/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell. Sem axe/capturas verificadas. Não foi instalado navegador.
- git diff --check: passou.

## Falta / próximo passo exato (Orquestrador)
1. Rodar banco LOCAL descartável: `supabase/testar.sh tests/0046_conteudo.sql` e `supabase/testar.sh tests/0002_matriz_perfil_tabela.sql` (ou suíte completa). Não aplicar no remoto.
2. Na VPS com Chromium visível: `pnpm --filter @lume/web exec playwright test -c 'app/(professor)/professor/conteudo/playwright.config.ts'`. Os dois testes de viewport geram capturas e anexos no resultado.
3. Rodar `pnpm --filter @lume/web test` completo e revisar SQL/UI; corrigir qualquer problema encontrado.
4. Publicação/PR/merge pelo orquestrador: nenhuma dessas ações foi realizada, conforme proibição de push da tarefa.

## Decisões / arquivos
- Não mudar módulos herdados da lousa; contrato novo importado diretamente.
- Banco e Chromium delegados ao humano conforme descrição da tarefa. Duas tentativas de testes de navegador (focado e suíte geral) confirmaram a mesma indisponibilidade; não insistir neste ambiente.
- `.agents/` é read-only: checkpoints estão nos comentários Paperclip e neste arquivo do escopo.
- Arquivos: packages/contracts/src/conteudo{,.test}.ts; supabase/migrations/0046_conteudo.sql; supabase/tests/{0046_conteudo,0002_matriz_perfil_tabela}.sql; apps/web/lib/perfis.ts; apps/web/package.json (só script test); apps/web/app/(professor)/professor/conteudo/*.

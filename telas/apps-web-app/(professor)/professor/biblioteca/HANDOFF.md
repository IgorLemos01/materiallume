# SAL-157 — checkpoint

## Feito
Tela /professor/biblioteca: busca BNCC e componente, título, fonte/instituição, licença, comprovação literal e link original. Sem geração de conteúdo. Validação Zod no servidor; cliente Supabase da sessão; metadados lidos com RLS. Estados inicial, vazio, carregando, erro e sem permissão. Dublê sintético condicionado a LUME_E2E fora de produção e sessão assinada. Teste de unidade incluído em pnpm test.

## Verificação
- pnpm --filter @lume/web typecheck: passou.
- pnpm --filter @lume/web exec playwright test -c 'app/(professor)/professor/biblioteca/playwright.unit.config.ts': 1 passou.
- pnpm --filter @lume/web test: build e testes iniciais passaram; execução parou por servidor Next concorrente. Suíte integral ainda pendente.
- E2E da biblioteca: navegador indisponível neste sandbox (chromium_headless_shell-1255). Não instalar navegador. Axe e capturas ainda não executados.

## Falta
1. Orquestrador rodar E2E com Chromium disponível: pnpm --filter @lume/web exec playwright test -c 'app/(professor)/professor/biblioteca/playwright.config.ts'. Gera captura-375.png e captura-1440.png nesta pasta. Portas LUME_PORTA_BASE + 57.
2. Rodar pnpm --filter @lume/web test sem outro servidor Next no worktree.
3. Verificar no ambiente real que o schema biblioteca está exposto ao PostgREST para leitura de itens (as RPCs não devolvem fonte/licenca_trecho). Sem isso a tela exibe erro, sem inventar metadados. Não alterei configuração remota.
4. Revisar, publicar branch e abrir PR com capturas e resultados. Sem push conforme instrução.

## Decisões / arquivos
Implementação e testes nesta pasta; só o script test de apps/web/package.json foi acrescido conforme autorização da tarefa. Contratos e banco intactos. .agents/handoff/SAL-157.md não pôde ser criado: filesystem somente leitura. Handoff também registrado na tarefa.

## Próximo passo exato
Executar o E2E acima no ambiente do orquestrador e conferir integração real antes da aprovação.

# SAL-159 — Tela do copiloto

## Feito
Rota /professor/copiloto com seleção de turma por RLS; consulta dos indicadores_turma_habilidades existentes; fronteira de dados só com código BNCC, percentual e contagem. Biblioteca consultada por habilidade com RPCs existentes. Resumo e plano via responderCopiloto, mostrando mensagem literal nas recusas do serviço. Editor de título, objetivo e etapas; aprovação via aplicarResposta (alterar); recusa descarta rascunho. Aprovação só no estado da tela; nada publicado ou persistido. Atalho em lib/perfis.ts. Estados carregando, vazio, erro e sem permissão. Campos sem correção automática.

## Falta
1. Orquestrador executar E2E: pnpm --filter @lume/web exec playwright test -c 'app/(professor)/professor/copiloto/playwright.config.ts'. Chromium headless_shell-1255 não existe no sandbox; não instalado. Testes incluem teclado, axe, ausência de overflow, edição/aprovação/recusa e turma não autorizada. Capturas geradas no diretório da tela, em 375 e 1440 px.
2. Anexar capturas, revisar integração real com RLS e biblioteca e resultados da suíte geral.
3. Publicar branch e abrir PR por humano (sem push autorizado).

## Verificação
- pnpm --filter @lume/web typecheck: passou.
- Unidade do copiloto: 1 passou; valida descarte de campos individuais, conversão percentual e rejeição de valores inválidos.
- E2E: sem veredito, navegador indisponível antes da execução dos testes.
- pnpm --filter @lume/web test: ver log verificacao-test.log; build concluído e testes iniciais passaram; execução parou no E2E de indicadores de gestão por Chromium indisponível. Sem veredito integral.

## Banco necessário futuramente
Tabela de planos versionados por escola/turma/professor: conteúdo revisado, estado rascunho/aprovado/recusado, versão e timestamps UTC; decisão explícita com auditoria e chave idempotente; RLS por vínculo/lotação vigente e testes pgTAP. Definir retenção e fluxo de publicação antes de persistir. Nenhuma migração criada ou aplicada.

## Decisões / arquivos
Implementação e testes no diretório copiloto; lib/perfis.ts e apenas script test em package.json alterados conforme tarefa. .agents/handoff/SAL-159.md recusou escrita (filesystem somente leitura); checkpoint mantido aqui e na tarefa. Sem alteração em contratos. Sem push, deploy ou acesso a credenciais.

## Próximo passo exato
Rodar o E2E no ambiente com Chromium disponível e anexar as duas capturas ao PR humano.

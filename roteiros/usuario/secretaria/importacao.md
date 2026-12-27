# Roteiro: Importação de alunos por CSV

- **Público:** secretaria da rede.
- **Objetivo:** Importar e atualizar cadastros de alunos das escolas da rede via CSV.
- **Duração total:** 90 s (1 min 30 s).
- **Manual:** `docs/academy/usuario/secretaria/importacao.md`

| Nº | Duração (s) | Narração | Captura | O que animar | Texto na tela |
|---|---|---|---|---|---|
| 1 | 7 | Você vai aprender: importação de alunos. Enviar três arquivos, ver prévia, confirmar. | `docs/academy/capturas/gestao/gestao-importar-1440.png` | zoom suave na tela inteira; título entra com fade | Importação de alunos |
| 2 | 10 | Abra Importar no menu Gestão. Escolha a escola e o ano. | `docs/academy/capturas/gestao/gestao-importar-1440.png` | zoom em "Importar", destaque nos campos escola e ano | Escolher escola e ano |
| 3 | 12 | Envie os três arquivos: alunos.csv (cadastro), responsaveis.csv (responsáveis), matriculas.csv (vínculos aluno-turma). Toque em Abrir prévia. | `docs/academy/capturas/gestao/gestao-importar-1440.png` | zoom nas três áreas de upload, destaque em cada arquivo, botão "Abrir prévia" | Três arquivos CSV |
| 4 | 15 | A prévia mostra o que será incluído e atualizado. Aviso: "Este arquivo inclui e atualiza alunos. Ele não encerra matrícula de quem não está na lista." | `docs/academy/capturas/gestao/gestao-importar-1440.png` | zoom no aviso da prévia, destaque amarelo no texto "não encerra matrícula" | Prévia e aviso |
| 5 | 12 | A contagem mostra quantos alunos ativos da escola não estão em alunos.csv. Toque em Ver alunos ausentes do arquivo para conferir nome e matrícula. | `docs/academy/capturas/gestao/gestao-importar-1440.png` | zoom no contador e botão "Ver alunos ausentes", lista de ausentes aparece | Alunos ausentes do arquivo |
| 6 | 10 | A comparação usa a matrícula mesmo se outra coluna tem erro. Corrija os erros antes de confirmar. Lista é consulta, sem desativação ou exclusão. Inclui ativos da escola inteira. | `docs/academy/capturas/gestao/gestao-importar-1440.png` | ícones de "compara por matrícula", "corrija antes", "consulta apenas" aparecem | Regras da comparação |
| 7 | 10 | Se a consulta falhar, a tela avisa que a contagem está indisponível. A importação pode continuar. Ausência no arquivo nunca encerra matrícula. | `docs/academy/capturas/gestao/gestao-importar-1440.png` | aviso "contagem indisponível" aparece, ícone "importação continua" | Contagem indisponível |
| 8 | 10 | No relatório, a lista corresponde à consulta feita imediatamente antes da gravação. Confirme a importação. | `docs/academy/capturas/gestao/gestao-importar-1440.png` | zoom no botão "Confirmar importação", destaque | Confirmar importação |
| 9 | 10 | Encerramento e reabertura ficam na tela Matrículas (após migração 0064). O CSV não substitui essa ação explícita. Reimportar não reabre matrícula encerrada. Segundo fator obrigatório. | `docs/academy/capturas/gestao/gestao-importar-1440.png` | ícones de "Matrículas para encerrar", "CSV não reabre", "segundo fator" aparecem | Encerramento é separado |
| 10 | 16 | Resumo. 1. Três CSVs: alunos, responsáveis, matrículas; prévia mostra o que muda; não encerra matrícula. 2. Ver alunos ausentes do arquivo; corrija erros antes de confirmar. 3. Encerrar/reabrir matrícula é na tela Matrículas; CSV não reabre; segundo fator. | `docs/academy/capturas/gestao/gestao-importar-1440.png` | três tópicos entram um a um; transição de saída | Resumo em 3 pontos |

Última cena: resumo em 3 pontos, na ordem acima.
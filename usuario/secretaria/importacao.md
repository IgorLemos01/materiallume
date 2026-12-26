# Importação de alunos por CSV

**Para que serve:** Importar e atualizar cadastros de alunos das escolas da rede via CSV.

**Quem usa:** Secretaria da rede.

**Onde fica:** /gestao/importar. Menu: Gestão › Importar.

## Passo a passo

### Importar alunos

1. Abra **Importar** no menu Gestão.
2. Escolha a escola e o ano.

   ![Importar - escolher escola e ano](../../capturas/gestao/gestao-importar-1440.png)

3. Envie os três arquivos:
   - `alunos.csv` (cadastro dos alunos)
   - `responsaveis.csv` (dados dos responsáveis)
   - `matriculas.csv` (vínculos aluno–turma)
4. Toque em **Abrir prévia**.

   ![Enviar arquivos](../../capturas/gestao/gestao-importar-1440.png)

### Ver a prévia e o relatório

1. A prévia mostra o que será incluído e atualizado.
2. O aviso diz: "Este arquivo inclui e atualiza alunos. Ele não encerra matrícula de quem não está na lista."
3. A contagem informa quantos alunos ativos da escola não estão em `alunos.csv`.
4. Toque em **Ver alunos ausentes do arquivo** para conferir nome e matrícula.

   ![Prévia e alunos ausentes](../../capturas/gestao/gestao-importar-1440.png)

5. A comparação considera a matrícula mesmo quando outra coluna da linha tem erro. Corrija os erros antes de confirmar.
6. A lista é uma consulta, sem desativação ou exclusão. Inclui alunos ativos da escola inteira, independentemente do ano escolhido.
7. Se a consulta falhar, a tela avisa que a contagem está indisponível. A importação pode continuar. Ausência no arquivo nunca encerra matrícula.
8. No relatório, a lista corresponde à consulta feita imediatamente antes da gravação.
9. Confirme a importação.

   ![Confirmar importação](../../capturas/gestao/gestao-importar-1440.png)

### Regras importantes

- O CSV **não encerra matrícula** de quem não está na lista. Encerramento e reabertura ficam na tela **Matrículas** (após a migração 0064).
- Reimportar também não reabre uma matrícula encerrada ou agendada.
- Corrija os erros na prévia antes de confirmar.

## Outras larguras

| Tela | Tablet (768) | Celular (375) |
|---|---|---|
| `/gestao/importar` | [768](../../capturas/gestao/gestao-importar-768.png) | [375](../../capturas/gestao/gestao-importar-375.png) |

## Se der errado

| O que aparece | O que fazer |
|---|---|
| "Erro no arquivo CSV" | Confira o formato das colunas. Corrija e envie de novo. |
| "Contagem indisponível" | A consulta de alunos ausentes falhou. A importação pode continuar. |
| "Linha com erro" | Corrija a linha indicada na prévia antes de confirmar. |
| "Sem permissão" | Confirme a verificação em duas etapas. |
| "Importação falhou" | Tente novamente. Se persistir, fale com quem administra o app. |

## Perguntas comuns

**O CSV apaga alunos que não estão no arquivo?** Não. O arquivo só inclui e atualiza. Ausência no arquivo nunca encerra matrícula.

**Como encerro matrícula de quem saiu?** Use a tela **Matrículas** (após migração 0064). O CSV não substitui essa ação explícita.

**Posso importar só uma escola por vez?** Sim. Escolha a escola no passo 2.

**Os três arquivos são obrigatórios?** Sim. `alunos.csv`, `responsaveis.csv` e `matriculas.csv`.

**Reimportar reabre matrícula encerrada?** Não. Reimportar também não reabre matrícula encerrada ou agendada.

Ainda com problema? Fale com quem administra o app.
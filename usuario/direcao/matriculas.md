# Matrículas

**Para que serve:** Encerrar, reabrir e consultar matrículas de alunos.

**Quem usa:** Direção da escola e secretaria da rede.

**Onde fica:** /gestao/matriculas. Menu: Gestão › Matrículas (autenticação em duas etapas).

## Passo a passo

### Encerrar matrícula

1. Abra **Matrículas** no menu Gestão.
2. Escolha a turma e clique em **Consultar turma**.

   ![Matrículas - consultar turma](../../capturas/gestao/gestao-matriculas-1440.png)

3. No aluno, abra **Encerrar matrícula**.
4. Informe a data em DD/MM/AAAA e o motivo: transferência, mudança ou outro.
5. Confira a confirmação com nome, turma e data.
6. Marque a caixa e confirme o encerramento.

   ![Encerrar matrícula](../../capturas/gestao/gestao-matriculas-1440.png)

### Reabrir matrícula

1. Abra **Reabrir matrícula**.
2. Confira o nome, a turma e a data da ação (a de hoje, em São Paulo; a tela também mostra o encerramento que será desfeito).
3. Marque a confirmação e confirme.

   ![Reabrir matrícula](../../capturas/gestao/gestao-matriculas-1440.png)

### Regras importantes

- A data vale desde o início daquele dia, no fuso de São Paulo (America/Sao_Paulo). Data futura aparece como **Encerramento agendado** e só passa a valer no dia escolhido.
- A data não pode ser anterior ao início da matrícula.
- O aluno em aula aberta continua até o fim daquela aula. Ele não entra na próxima.
- Chamada e mesas daquela aula continuam funcionando.
- Nas outras listas atuais, ele sai a partir da data informada: consentimentos, prova nova, indicadores e coach.
- Nada é apagado: notas, presenças e consentimentos ficam guardados.
- Para corrigir data ou motivo, reabra e registre o encerramento correto.
- O CSV só inclui e atualiza cadastros. Aluno ausente do arquivo nunca tem a matrícula encerrada. Reimportar também não reabre uma matrícula encerrada ou agendada.

## Outras larguras

| Tela | Tablet (768) | Celular (375) |
|---|---|---|
| `/gestao/matriculas` | [768](../../capturas/gestao/gestao-matriculas-768.png) | [375](../../capturas/gestao/gestao-matriculas-375.png) |

## Se der errado

| O que aparece | O que fazer |
|---|---|
| "Encerramento de matrícula ainda não disponível neste banco" | A função ainda não está disponível (migração 0064). As outras telas continuam funcionando. |
| "Data anterior ao início da matrícula" | Escolha uma data igual ou posterior ao início da matrícula. |
| "Aluno em aula aberta" | A matrícula encerra após o fim da aula atual. |
| "Matrícula já encerrada" | O aluno já teve a matrícula encerrada. Use Reabrir se foi engano. |

## Perguntas comuns

**A matrícula encerrada apaga notas e presenças?** Não. Nada é apagado: notas, presenças e consentimentos ficam guardados.

**O aluno sai da chamada imediatamente?** Se está em aula aberta, continua até o fim daquela aula. Nas próximas, não entra mais.

**Posso agendar o encerramento?** Sim. Data futura aparece como "Encerramento agendado" e só vale no dia escolhido.

**Reimportar CSV reabre matrícula?** Não. Reimportar também não reabre uma matrícula encerrada ou agendada.

**Secretaria da rede vê os nomes?** A secretaria acessa a mesma tela mas para escolas da rede.

Ainda com problema? Fale com quem administra o app.
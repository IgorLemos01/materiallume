# Professor-IA por turma

**Para que serve:** Liberar o Professor-IA para uma turma quando o professor falta, usando a chave mestra.

**Quem usa:** Direção da escola (com verificação em duas etapas confirmada).

**Onde fica:** /gestao/professor-ia. Menu: Gestão › Professor-IA.

## Passo a passo

### Emitir a chave mestra

1. Abra **Professor-IA** no menu Gestão.
2. Em **Chave mestra**, na sua escola, toque em **Emitir chave**.

   ![Professor-IA - emitir chave](../../capturas/gestao/gestao-professor-ia-1440.png)

3. Digite o código do autenticador (6 números).
4. Toque em **Confirmar emissão**.
5. Anote a chave em lugar seguro e toque em **Já guardei. Ocultar chave**.

   ![Chave mestra emitida](../../capturas/gestao/gestao-professor-ia-1440.png)

### Liberar uma turma

1. Em **Liberar professor-IA**, escolha a **Turma**.
2. Digite a **Chave mestra**.
3. Escolha **Liberar até**. O padrão é hoje. O limite é sete dias à frente, no horário de Brasília.
4. Toque em **Liberar turma**, confira turma e prazo e toque em **Confirmar liberação**.
5. Aparece "Professor-IA liberado para a turma."

   ![Liberar turma](../../capturas/gestao/gestao-professor-ia-1440.png)

### Ver liberações recentes

- A tela **Liberações recentes** mostra data, turma, quem liberou, prazo e situação em texto. Datas aparecem em DD/MM/AAAA.

   ![Liberações recentes](../../capturas/gestao/gestao-professor-ia-1440.png)

### Encerrar liberação de uma turma

1. Toque em **Encerrar para esta turma**.
2. Confira turma e prazo e confirme.
3. A chave continua ativa. O encerramento fica na auditoria.

   ![Encerrar turma](../../capturas/gestao/gestao-professor-ia-1440.png)

### Revogar a chave

1. Toque em **Revogar chave**.
2. Digite o código do autenticador e toque em **Confirmar revogação**.
3. Aparece "Chave revogada." Em **Avisos de segurança** fica o registro.

   ![Revogar chave](../../capturas/gestao/gestao-professor-ia-1440.png)

### Regras importantes

- Não libera sem a chave mestra.
- Não mostra a chave de novo. Ela aparece uma única vez, ao emitir.
- Cada pessoa da direção tem uma chave ativa por escola.
- Depois de 5 tentativas negadas em 15 minutos, bloqueia novas tentativas até o fim desse prazo.
- O servidor verifica a liberação a cada pergunta. Quando ela termina, a pergunta permanece no campo.
- Liberações antigas sem prazo contam como encerradas.
- Revogar a chave encerra também as turmas liberadas por ela.
- Sem a migração 0065, a tela avisa que a liberação por prazo ainda não está disponível. Emitir e revogar chaves continuam disponíveis.

## Outras larguras

| Tela | Tablet (768) | Celular (375) |
|---|---|---|
| `/gestao/professor-ia` | [768](../../capturas/gestao/gestao-professor-ia-768.png) | [375](../../capturas/gestao/gestao-professor-ia-375.png) |

## Se der errado

| O que aparece | O que fazer |
|---|---|
| "Professor-IA não liberado. Confira a chave. Após 5 tentativas, aguarde 15 minutos" | Confira a chave. Espere 15 minutos se errar várias vezes. |
| "Confirme novamente o código do autenticador. A confirmação vale por 5 minutos" | Digite um código novo. |
| "Não foi possível emitir. Verifique se já há uma chave ativa" | Use a chave que você já tem ou revogue e emita outra. |
| "Sem permissão" | Fale com quem administra o app. |
| "Liberação por prazo ainda não disponível" | Migração 0065 pendente. Emitir e revogar chaves funcionam. |

## Perguntas comuns

**Quantas chaves ativas por pessoa?** Uma por escola.

**A chave aparece de novo se eu sair da tela?** Não. Anote em lugar seguro na hora da emissão.

**Posso liberar por mais de 7 dias?** Não. O limite é sete dias à frente.

**Revogar a chave encerra as turmas liberadas?** Sim. Revogar a chave encerra também as turmas liberadas por ela.

**O que acontece quando o prazo acaba?** A pergunta permanece no campo do aluno. Liberações antigas sem prazo contam como encerradas.

**Precisa de segundo fator?** Sim. Para emitir, revogar e confirmar liberações.

Ainda com problema? Fale com quem administra o app.
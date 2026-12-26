# Virada do ano letivo

**Para que serve:** Criar as turmas do novo ano letivo e levar os alunos para elas. Nada do ano anterior se perde.

**Quem usa:** Direção da escola ou secretaria da rede (com verificação em duas etapas). Só a direção pode desfazer.

**Onde fica:** /gestao/virada-ano. Menu: Gestão › Virada do ano.

## Passo a passo

### Simular a virada

1. Abra **Virada do ano** no menu Gestão.
2. Escolha a escola e o ano de origem. O ano de destino é o seguinte.

   ![Virada do ano - escolher escola e ano](../../capturas/gestao/gestao-virada-ano-1440.png)

3. Clique em **Simular**. Nada é gravado.

   ![Simular](../../capturas/gestao/gestao-virada-ano-1440.png)

4. Confira a proposta (passo 2 da tela):
   - Turmas que serão criadas
   - Alunos de cada turma nova
   - Quem ficou sem destino, e por quê
   - Professores sugeridos para cada turma

### Ajustar a simulação

1. Em **Turmas de origem**, mude o código, a série ou o turno da turma do ano novo, ou decida de uma vez por todos os alunos da turma.
2. Crie uma turma nova (ex.: para alunos retidos), com a mesma série de origem.
3. Para cada aluno, escolha: passou, ficou retido, outra turma ou saiu. Use a busca por nome e o filtro **Só quem está sem destino**.

   ![Ajustar alunos](../../capturas/gestao/gestao-virada-ano-1440.png)

4. Cada mudança refaz a simulação no servidor. A tela não calcula nada sozinha. Repita até não sobrar aluno sem destino.

### Aplicar a virada

1. Clique em **Ir para aplicar**. O aviso diz quantas turmas serão criadas, quantos alunos vão para turma nova e quantos saem.
2. Marque a confirmação e clique em **Aplicar virada**.

   ![Aplicar virada](../../capturas/gestao/gestao-virada-ano-1440.png)

3. O sistema só sugere a série seguinte. **Nada é decidido por nota.** Quem confirma é você.

### Como a série e o código avançam

O sistema lê a série como a escola escreveu. Maiúsculas e espaços não importam.

| Série hoje | Série no ano novo |
|---|---|
| "6", "6º ano", "6o ano", "6° ano" | "7", "7º ano" |
| "1ª série", "2ª série" | "2ª série", "3ª série" |
| "9º ano" | "1ª série", se a escola tem turma de 1ª série neste ano ou no ano novo |
| "9º ano" sem ensino médio, "3ª série" | Conclui o ensino na escola |
| "Sexto ano", "Maternal II", qualquer outro texto | Sem sugestão: você decide |

O código da turma acompanha a série quando traz o mesmo número: EF6-MA vira EF7-MA, 6A vira 7A, A-6A vira A-7A. No 9º ano que vai para a 1ª série, EF9-MA vira EM1-MA e 9A vira 1A: mude se a escola usa outro código. Código sem relação com a série (P1, T9) fica como está.

### Turmas que concluem

Quem está na última série da escola conclui. A tela lista a turma em **Turmas que concluem** e cada aluno fica **sem destino** até você marcar **Saiu**. Quem ficou retido continua na mesma série, na turma comum dela no ano novo: nunca em turma só de retidos.

## O que muda

- A matrícula antiga termina em 31/12 do ano de origem.
- A matrícula nova começa em 01/01 do ano novo.
- Provas, notas, presenças e autorizações da família continuam na turma antiga.
- Indicadores do ano anterior e o arquivo do pedido da família continuam iguais.
- Professores não são copiados. Confirme cada um na tela **Equipe**.

## Quando a virada é recusada

- "Os dados mudaram desde a simulação." Alguém mexeu em turma ou matrícula depois dela. A tela simula de novo com os seus ajustes. Confira os números e aplique.
- "Há alunos sem destino." Decida o destino de cada um.
- "Há aula aberta na escola." Peça ao professor para fechar a aula.
- "Esta escola já virou este ano."
- Clicar duas vezes em **Aplicar virada** não duplica nada.

## Depois de aplicar

- A tela mostra o resultado: turmas criadas e matrículas novas.
- Em **Professores sugeridos**, veja quem estava em cada turma antiga. Nada é copiado. Use o atalho **Abrir a Equipe da escola** e confirme um por um.
- Em **Viradas desta escola** ficam todas as viradas, com o botão **Desfazer virada** (só para a direção).

## Desfazer

A direção pode desfazer a virada inteira enquanto nada foi lançado no ano novo. Depois de uma prova, chamada, aula, plano, professor na turma nova ou importação de alunos no ano novo, não dá mais. A tela mostra o motivo no lugar do botão.

## Privacidade

- Nomes de alunos aparecem só na tela. Não vão para o endereço da página, para registros do servidor nem para o armazenamento do navegador.
- Os ajustes ficam na memória da página: ao recarregar, você simula de novo.
- Toda virada e todo desfazer ficam na auditoria, sem nomes de alunos.

## Outras larguras

| Tela | Tablet (768) | Celular (375) |
|---|---|---|
| `/gestao/virada-ano` | [768](../../capturas/gestao/gestao-virada-ano-768.png) | [375](../../capturas/gestao/gestao-virada-ano-375.png) |

## Se der errado

| O que aparece | O que fazer |
|---|---|
| "Virada do ano ainda não disponível neste banco" | A função ainda não foi instalada (migrações 0072 e 0091). As outras telas continuam funcionando. |
| "Os dados mudaram desde a simulação" | A tela simula de novo com seus ajustes. Confira e aplique. |
| "Há alunos sem destino" | Decida o destino de cada um (passou, retido, outra turma, saiu). |
| "Há aula aberta na escola" | Peça ao professor para fechar a aula. |
| "Esta escola já virou este ano" | A virada já foi feita para este ano. |

## Perguntas comuns

**A virada apaga dados do ano anterior?** Não. Nada se perde: provas, notas, presenças e autorizações continuam na turma antiga.

**Professores são copiados?** Não. Confirme cada um na tela Equipe.

**Posso desfazer depois de lançar algo no ano novo?** Não. Depois de prova, chamada, aula, plano, professor na turma nova ou importação, não dá mais.

**O sistema decide por nota?** Não. **Nada é decidido por nota.** Quem confirma é você.

**Série "9º ano" vira o quê?** "1ª série" se a escola tem ensino médio; senão conclui o ensino na escola.

Ainda com problema? Fale com quem administra o app.
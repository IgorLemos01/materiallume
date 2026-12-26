# Equipe e convites

**Para que serve:** Gerenciar a equipe da escola e convidar novos professores.

**Quem usa:** Direção da escola.

**Onde fica:** /gestao/equipe e /gestao/convites. Menu: Gestão › Equipe da escola / Convites de acesso.

## Passo a passo

### Ver e gerenciar a equipe

1. Abra **Equipe da escola** no menu Gestão.
2. Escolha a escola (a direção só vê a própria escola).
3. Consulte os professores com vínculo. **Sem turma** significa que não há lotação vigente hoje no fuso da escola.

   ![Equipe da escola](../../capturas/gestao/gestao-equipe-1440.png)

4. Para pôr professor na turma, selecione professor e turma, informe componente e início em DD/MM/AAAA.

   ![Pôr professor na turma](../../capturas/gestao/gestao-equipe-1440.png)

5. Para chamar substituto, marque **É substituto** e informe a data de fim. A lotação do titular continua.

   ![Chamar substituto](../../capturas/gestao/gestao-equipe-1440.png)

6. Para trocar titular, abra **Encerrar ou ajustar data de fim**, informe o último dia e confirme. Depois vincule o novo professor.

   ![Encerrar lotação](../../capturas/gestao/gestao-equipe-1440.png)

### Convidar professor

1. Abra **Convites de acesso** no menu Gestão.
2. Informe o e-mail profissional do professor e, se já souber, as turmas e o componente.

   ![Convites de acesso](../../capturas/gestao/gestao-convites-1440.png)

3. Toque em **Enviar convite**. O convite vale **48 horas** e só pode ser usado **uma vez**.
4. Se reenviar, o link anterior é cancelado. Só o último vale.
5. O convite pendente **não dá acesso**. O vínculo só nasce no aceite.

## Outras larguras

| Tela | Tablet (768) | Celular (375) |
|---|---|---|
| `/gestao/equipe` | [768](../../capturas/gestao/gestao-equipe-768.png) | [375](../../capturas/gestao/gestao-equipe-375.png) |
| `/gestao/equipe/desligar` | [768](../../capturas/gestao/gestao-equipe-desligar-768.png) | [375](../../capturas/gestao/gestao-equipe-desligar-375.png) |
| `/gestao/convites` | [768](../../capturas/gestao/gestao-convites-768.png) | [375](../../capturas/gestao/gestao-convites-375.png) |

## Se der errado

| O que aparece | O que fazer |
|---|---|
| "Equipe ainda não disponível nesta escola" | A função do banco aguarda publicação humana. As outras telas continuam funcionando. |
| "Lista falhou ou foi cortada" | Tente novamente; uma lista parcial não é apresentada como completa. |
| "Convite ainda não disponível" | A função do banco aguarda aplicação humana. As outras telas continuam funcionando. |
| "Períodos sobrepostos" | Não é permitido mesmo professor, turma e componente em períodos sobrepostos. Ajuste as datas. |
| "Vínculo já existe" | O professor já tem lotação nessa turma e componente. |

## Perguntas comuns

**A direção pode convidar direção?** Não. Ninguém convida perfil igual ou maior.

**O convite cria conta automaticamente?** Não. O vínculo só nasce no aceite. Se o professor não tem conta, ele define a senha no fluxo do Supabase Auth.

**O que acontece se o link vencer?** Peça um novo convite à direção. O anterior não pode ser reaberto.

**A direção vê a senha do professor?** Não. A direção não vê nem define a senha.

**Precisa de segundo fator?** Sim. Quem convida precisa ter confirmado o segundo fator.

Ainda com problema? Fale com a coordenação da escola.
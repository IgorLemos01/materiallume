# Outras funções da secretaria

**Para que serve:** Visão geral das telas de gestão acessíveis pela secretaria da rede além de indicadores e importação.

**Quem usa:** Secretaria da rede.

**Onde fica:** Menu Gestão › várias opções.

## Matrículas (rede)

**Rota:** /gestao/matriculas
**Menu:** Gestão › Matrículas

A secretaria acessa matrículas de todas as escolas da rede. Funciona igual à direção, mas para múltiplas escolas.

- Escolha a escola, depois a turma, clique em **Consultar turma**.
- Encerrar, reabrir e agendar matrículas.
- Regras iguais: data no fuso de São Paulo, nada é apagado, CSV não encerra matrícula.

![Matrículas](../../capturas/gestao/gestao-matriculas-1440.png)

## Equipe da rede

**Rota:** /gestao/equipe
**Menu:** Gestão › Equipe da escola

A secretaria vê e gerencia a equipe de todas as escolas da rede.

- Escolha a escola.
- Consulte professores com vínculo. **Sem turma** = sem lotação vigente hoje.
- Pôr professor na turma, chamar substituto, trocar titular.
- Ninguém convida perfil igual ou maior.

![Equipe da rede](../../capturas/gestao/gestao-equipe-1440.png)

## Convites de acesso (convidar direção)

**Rota:** /gestao/convites
**Menu:** Gestão › Convites de acesso

A secretaria convida direção da própria rede.

- Informe o e-mail profissional da direção.
- O convite vale **48 horas** e uso único.
- Reenviar cancela o anterior. Pendente não dá acesso.
- Quem convida precisa de segundo fator confirmado.

![Convites](../../capturas/gestao/gestao-convites-1440.png)

## Correções de nota (totais por escola)

**Rota:** /gestao/correcoes-de-nota
**Menu:** Gestão › Correções de nota

A secretaria vê **apenas totais por escola**, sem nomes, justificativas ou professor.

- Filtros por período, turma e professor.
- Baixar CSV com totais.
- Não marca como vista (não é contagem pessoal).

![Correções de nota - totais](../../capturas/gestao/gestao-correcoes-de-nota-1440.png)

## Virada do ano letivo (rede)

**Rota:** /gestao/virada-ano
**Menu:** Gestão › Virada do ano

A secretaria pode fazer a virada das escolas da rede. Só a direção pode desfazer.

- Escolha a escola e o ano de origem.
- Simular, ajustar, aplicar.
- Professores não são copiados. Use **Abrir a Equipe da escola** depois.

![Virada do ano](../../capturas/gestao/gestao-virada-ano-1440.png)

## Acolhimento (rede)

**Rota:** /gestao/acolhimento
**Menu:** Gestão › Avisos de acolhimento

A secretaria vê avisos de acolhimento das escolas da rede. Mesmas funções da direção.

![Acolhimento](../../capturas/gestao/gestao-acolhimento-1440.png)

## Aparelhos (rede)

**Rota:** /gestao/aparelhos
**Menu:** Gestão › Aparelhos

A secretaria vê e gerencia aparelhos das escolas da rede: aprovar, revogar, ver sincronização.

![Aparelhos](../../capturas/gestao/gestao-aparelhos-1440.png)

## Consentimentos e pedido da família (rede)

**Rota:** /gestao/consentimentos
**Menu:** Gestão › Consentimentos

A secretaria consulta consentimentos e atende pedidos da família nas escolas da rede. Exige segundo fator.

![Consentimentos](../../capturas/gestao/gestao-consentimentos-1440.png)

## Professor-IA (rede)

**Rota:** /gestao/professor-ia
**Menu:** Gestão › Professor-IA

A secretaria pode liberar Professor-IA para turmas das escolas da rede. Chave mestra por pessoa/escola.

![Professor-IA](../../capturas/gestao/gestao-professor-ia-1440.png)

## Anulações de prova (rede)

**Rota:** /gestao/anulacoes
**Menu:** Gestão › Anulações

A secretaria anula questões de provas das escolas da rede.

![Anulações](../../capturas/gestao/gestao-anulacoes-1440.png)

## Outras larguras (resumo)

| Tela | Tablet (768) | Celular (375) |
|---|---|---|
| `/gestao/matriculas` | [768](../../capturas/gestao/gestao-matriculas-768.png) | [375](../../capturas/gestao/gestao-matriculas-375.png) |
| `/gestao/equipe` | [768](../../capturas/gestao/gestao-equipe-768.png) | [375](../../capturas/gestao/gestao-equipe-375.png) |
| `/gestao/convites` | [768](../../capturas/gestao/gestao-convites-768.png) | [375](../../capturas/gestao/gestao-convites-375.png) |
| `/gestao/correcoes-de-nota` | [768](../../capturas/gestao/gestao-correcoes-de-nota-768.png) | [375](../../capturas/gestao/gestao-correcoes-de-nota-375.png) |
| `/gestao/virada-ano` | [768](../../capturas/gestao/gestao-virada-ano-768.png) | [375](../../capturas/gestao/gestao-virada-ano-375.png) |
| `/gestao/acolhimento` | [768](../../capturas/gestao/gestao-acolhimento-768.png) | [375](../../capturas/gestao/gestao-acolhimento-375.png) |
| `/gestao/aparelhos` | [768](../../capturas/gestao/gestao-aparelhos-768.png) | [375](../../capturas/gestao/gestao-aparelhos-375.png) |
| `/gestao/consentimentos` | [768](../../capturas/gestao/gestao-consentimentos-768.png) | [375](../../capturas/gestao/gestao-consentimentos-375.png) |
| `/gestao/professor-ia` | [768](../../capturas/gestao/gestao-professor-ia-768.png) | [375](../../capturas/gestao/gestao-professor-ia-375.png) |
| `/gestao/anulacoes` | [768](../../capturas/gestao/gestao-anulacoes-768.png) | [375](../../capturas/gestao/gestao-anulacoes-375.png) |

## Se der errado (comum a várias telas)

| O que aparece | O que fazer |
|---|---|
| "Ainda não disponível neste banco" | Função aguarda migração. As outras telas continuam funcionando. |
| "Sem permissão" | Confirme a verificação em duas etapas. |
| "Lista falhou" | Tente novamente. Lista parcial não é apresentada como completa. |

## Perguntas comuns

**A secretaria vê nomes de alunos nos indicadores?** Não. Escola com < 5 alunos mostra "Menos de 5".

**A secretaria pode desfazer virada de ano?** Não. Só a direção pode desfazer.

**A secretaria convida professor?** Não. A secretaria convida **direção** da rede. A direção convida professor.

**Correções de nota: secretaria vê justificativas?** Não. Só totais por escola.

**Todas as escolas da rede de uma vez?** A secretaria escolhe a escola em cada tela. Não há visão consolidada automática.

Ainda com problema? Fale com quem administra o app.
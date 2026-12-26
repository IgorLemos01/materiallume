# Indicadores da rede

**Para que serve:** Ver o percentual de acerto por habilidade BNCC em cada escola da rede.

**Quem usa:** Secretaria da rede.

**Onde fica:** /gestao/indicadores. Menu: Gestão › Indicadores.

## Passo a passo

### Ver os indicadores

1. Abra **Indicadores** no menu Gestão.
2. Espere sair "Carregando indicadores…".

   ![Indicadores - carregando](../../capturas/gestao/gestao-indicadores-1440.png)

3. Veja o gráfico **Acerto por habilidade** (de 0 a 100%). Cada rótulo mostra o código e a descrição oficial da BNCC, em coluna própria, sem cobrir a barra. Texto longo abre em **Ver descrição completa de…** (teclado e leitor de tela).

   ![Gráfico acerto por habilidade](../../capturas/gestao/gestao-indicadores-1440.png)

4. Veja a tabela **Dados do gráfico**: escola, habilidade com código e descrição, alunos avaliados (ou "Menos de 5") e acerto.

   ![Tabela dados do gráfico](../../capturas/gestao/gestao-indicadores-1440.png)

5. Para filtrar, escolha uma opção em **Habilidade BNCC**. A opção inicial é "Todas as habilidades". Ao escolher uma, a descrição oficial aparece abaixo do filtro.

   ![Filtrar por habilidade](../../capturas/gestao/gestao-indicadores-1440.png)

6. Código fora da lista oficial aparece sozinho, com "sem descrição oficial nesta lista".

### Regras importantes para secretaria

- Escola com menos de 5 alunos em uma habilidade aparece como **"Menos de 5 alunos"** no acerto e **"Menos de 5"** na coluna de alunos, na tela e na planilha. Não há número nem percentual para descobrir.
- Como a tela não mostra total da escola nem da rede, não dá para achar o número por subtração, então nenhuma outra linha é escondida.
- Não mostra notas nem nomes de alunos.
- Não conta questões escritas. Só entram questões objetivas com nota confirmada ou publicada.

### Baixar a planilha

1. Aplique o filtro que quiser.
2. Toque em **Baixar planilha**.
3. O arquivo abre no Excel ou em planilhas do Google.

   ![Baixar planilha](../../capturas/gestao/gestao-indicadores-1440.png)

3. O nome do arquivo traz o período, como `indicadores-01-01-2027-a-31-12-2027.csv`. No Histórico completo, o nome é `indicadores-historico-completo.csv`. O botão só aparece quando há resultado.

### Período dos indicadores

- O padrão é o ano letivo corrente.
- A data usada é a de São Paulo (America/Sao_Paulo), não o fuso de cada escola.
- Escolha ano letivo, bimestre ou Histórico completo.
- As datas aparecem em DD/MM/AAAA.
- As quatro faixas de bimestre são sugestões ajustáveis na tela e não são gravadas.
- O CSV inclui o mesmo período no conteúdo e no nome.
- Sem provas, a tela informa "Sem provas neste período".
- Depende da migração 0063, a ser aplicada por uma pessoa após revisão.

## Outras larguras

| Tela | Tablet (768) | Celular (375) |
|---|---|---|
| `/gestao/indicadores` | [768](../../capturas/gestao/gestao-indicadores-768.png) | [375](../../capturas/gestao/gestao-indicadores-375.png) |

## Se der errado

| O que aparece | O que fazer |
|---|---|
| "Sem provas neste período" | Ainda não há notas confirmadas neste período. Escolha outro período ou volte depois. |
| "Indicadores por período ainda não disponíveis no banco" | A função do banco ainda não foi aplicada. As outras telas continuam funcionando. |
| "Não foi possível carregar" | Toque em **Tentar novamente**. |
| "Sem permissão para estes indicadores" | Peça a quem administra o app que confira seu acesso. |
| "Não foi possível baixar a planilha. Tente novamente" | Toque em **Baixar planilha** de novo. |

## Perguntas comuns

**Por que "Menos de 5" em algumas escolas?** Escola com menos de 5 alunos em uma habilidade não mostra o número exato para proteger privacidade.

**Posso somar as linhas para achar o total?** Não some as linhas. A quantidade é por habilidade; um aluno pode estar em várias.

**Questões escritas contam?** Não. Só questões objetivas com nota confirmada ou publicada.

**A direção vê a mesma coisa?** A direção vê por turma da escola. A secretaria vê por escola da rede.

**O CSV tem nomes?** Não. Não mostra nomes de alunos.

Ainda com problema? Fale com quem administra o app.
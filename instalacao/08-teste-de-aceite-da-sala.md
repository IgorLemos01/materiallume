# Etapa 8 · Teste de aceite da sala

**Tempo estimado:** 60 minutos (estimativa, ainda não medida).
**Quem faz:** técnico de TI, com um professor de teste.
**Ferramentas:** ficha de aceite impressa, 2 aparelhos de teste, dados sintéticos (nenhum aluno real).

Os ensaios H01 a H17 são do manual de campo "Homologação Windows e Linux" (PRD, §6). Esse manual não está neste repositório. Este roteiro só cobre o que o técnico confere com o que existe aqui. O mapa dos 17 ensaios fica em `LACUNAS.md`, item L-08. O aceite completo é de TI, pedagógico e de produto, por configuração.

Perda de dados, conteúdo privado no projetor ou voto com autoria errada **bloqueiam** a liberação.

## Roteiro do técnico

1. **Rede.** O painel, o PC e os aparelhos abrem o app. (etapa 2)
2. **Lousa.** Liga direto no Lume Quadro, em quiosque. Toque funciona nos quatro cantos. (etapa 3)
3. **Servidor.** `systemctl status lume-escola` mostra `active (running)`; nenhuma porta aberta (`sudo ss -ltnp | grep node` vazio). (etapa 5)
4. **Sincronização.** Chamada de teste chega à nuvem; `/gestao/sincronizacao` sem pendências. (etapa 5)
5. **Dia sem internet.** Corte o cabo no roteador, faça chamada e atividade, religue; nada perdido, nada duplicado.
6. **Aparelhos dos alunos.** Teste do aluno da etapa 6 passa.
7. **Mesas.** Cada mesa aparece "Ativa" em `/gestao/aparelhos`. (etapa 7)
8. **Privacidade.** Nada de dado de aluno aparece no projetor sem o professor mandar.
9. **Registro.** Escreva data (DD/MM/AAAA), quem testou, resultado de cada item.

## Passou se

Todos os itens conferem e nenhum bloqueio acima aconteceu. Qualquer falha: não libere a sala; veja a etapa 9 e abra tarefa com o passo, a hora e o que apareceu.

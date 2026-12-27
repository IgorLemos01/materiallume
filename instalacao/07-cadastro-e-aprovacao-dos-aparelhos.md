# Etapa 7 · Cadastro e aprovação dos aparelhos

**Tempo estimado:** mesa (aparelho do aluno): 2 minutos por aparelho. Lousa e servidor com aprovação nova: ainda não medido.
**Quem faz:** a direção da escola (com segundo fator), com o técnico ao lado.
**Ferramentas:** o aparelho em mãos, conta da direção.

Há dois fluxos. Um existe hoje (mesa). O outro, o da decisão do dono, está **em implantação**.

## A. Mesa do aluno (existe hoje)

Tela: **/gestao/aparelhos** ("Aparelhos da sala"). [CAPTURA: /gestao/aparelhos]

1. No navegador do **próprio aparelho** do aluno, a direção entra com segundo fator e abre `/gestao/aparelhos`.
2. Em "Este aparelho", digite o "Número da mesa" (1 a 200).
3. Toque em "Este aparelho é a mesa". O aparelho recebe uma marca assinada (cookie, vale 1 ano).
4. Confira: a tela diz "É a mesa N." e a lista "Mesas da escola" mostra a mesa como "Ativa", com a data (DD/MM/AAAA).
5. Perdeu o aparelho ou trocou: na lista, "Revogar" e depois "Sim, revogar". Funciona sem o aparelho na mão. A mesma tela tem "Revogar este aparelho".

Se falhar: mesa já ativa com esse número é recusada (só uma mesa ativa por número); revogue a antiga e cadastre de novo.

## B. Lousa e servidor: identidade e manifesto (em implantação)

O dono aprovou em 16/12/2026 a **opção B** do ADR-0008. Ainda **não foi implementada**: não há tela, tabela nem agente de primeiro boot. Hoje a lousa e o servidor seguem sendo instalados à mão (etapas 3 e 5). O fluxo abaixo é o desenho aprovado e pode mudar:

1. A Crânios grava uma imagem única, sem senha, só com a chave pública que assina manifestos.
2. A direção (ou a Crânios) pré-cadastra o equipamento lendo o QR da etiqueta e escolhendo papel e sala.
3. No primeiro boot, o aparelho gera um par de chaves e mostra um código curto (8 caracteres, vale 15 minutos).
4. A direção confirma em `/gestao/aparelhos` com um toque (pré-cadastro) ou digitando o código.
5. A nuvem assina o manifesto; o aparelho se configura e reinicia no papel certo.
6. Servidor da escola: aprovação feita pela Crânios, não pela escola.

Para o técnico, isso significa: etiqueta com QR em cada equipamento e anotar a sala. Ver `LACUNAS.md`, itens L-05 a L-07.

[FOTO: etiqueta QR colada no equipamento]

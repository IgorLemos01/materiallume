# Roteiro — Rede da escola

- **Público:** técnico da Crânios
- **Objetivo:** Preparar a rede local e a saída para a internet, sem abrir porta de entrada.
- **Duração total:** 4 min 50 s (290 s)
- **Manual:** [02-rede-da-escola.md](../../instalacao/02-rede-da-escola.md)

| Nº | Duração (s) | Narração | Imagem | O que animar | Texto na tela |
|---|---|---|---|---|---|
| 1 | 15 | Agora a rede da escola. Dura cerca de uma hora. | Animação: título | Título entra; relógio marca 60 min | Etapa 2 · Rede da escola |
| 2 | 40 | A aula roda na rede local. A internet só serve para a nuvem, e só de dentro para fora. | Animação: mapa com servidor, sala e nuvem | Setas locais acendem; seta única sai para a nuvem; internet ligada e desligada | Rede local · Só saída |
| 3 | 35 | Peça acesso ao roteador. Não anote a senha em papel solto. | [FOTO: o roteador da escola e o ponto de rede da sala] | Cadeado sobre o papel riscado | Sem senha no papel |
| 4 | 35 | Reserve um endereço fixo para o servidor e para o PC da lousa. Anote no caderno da Crânios. | Animação: tela genérica do roteador | Linhas de reserva aparecem, sem números reais | Endereço fixo |
| 5 | 35 | O nome espelho ponto escola ponto local precisa apontar para o servidor. | Animação: nome ligado ao servidor | Linha liga o nome ao servidor | espelho.escola.local |
| 6 | 35 | Libere a saída para app ponto salalume ponto com ponto br, na porta 443. | Animação: porta de saída | Seta sai da escola até o app | app.salalume.com.br · 443 |
| 7 | 30 | Nenhuma porta de entrada aberta para a internet. O suporte remoto só com a direção liberando. | Animação: escudo sobre o roteador | Setas de entrada batem no escudo | Nenhuma porta aberta |
| 8 | 40 | Teste: ping no nome local, curl no app e um celular no Wi-Fi da sala abrindo o app. | Animação: terminal e celular | Três testes ficam verdes um a um | ping · curl -I · celular |
| 9 | 25 | Confira a etapa. | Animação: checklist | Itens marcam um a um | ☐ IP fixo ☐ Nome local ☐ Saída liberada ☐ Entrada fechada ☐ Celular abre o app |

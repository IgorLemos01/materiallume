# Etapa 3 — Painel e lousa

**Tempo estimado:** 45 minutos.
**Roteiro de vídeo:** [03-painel-lousa](../roteiros/instalacao/03-painel-lousa.md)

O painel (ou moldura de toque) mostra o **Lume Quadro**. O toque aparece como dispositivo USB HID e o Linux reconhece sem driver. Não instale driver.

## Ferramentas e materiais
Painel ou moldura de toque, cabo HDMI, cabo USB do toque, suporte de parede, nível, parafusos, notebook de apoio.

## Passo a passo
1. Fixe o painel ou a moldura na parede, com o nível. `[FOTO: painel fixado, com nível sobre ele]`
2. Passe os cabos HDMI e USB até o local do PC da sala. Não deixe cabo solto no chão.
3. Ligue o HDMI do PC ao painel.
4. Ligue o USB do toque a uma porta USB do PC. Use cabo curto e firme.
5. Instale o PC da sala (etapa 4). Volte aqui quando o Lume Quadro abrir em tela cheia.
6. Calibre o toque **dentro do Lume Quadro**. Passos e nome da tela ainda não existem neste repositório. Lacuna 5.
7. Rode o ensaio de latência do Lume Quadro: abra `#/diagnostico` no app. Meta: p95 de até 50 ms. Lacuna 6.
8. Teste o toque nos quatro cantos e no centro com o dedo e com a caneta.

## Como conferir que deu certo
- A imagem do Lume Quadro ocupa a tela inteira, sem barras.
- O toque acompanha o dedo nos quatro cantos.
- O diagnóstico mostra p95 de até 50 ms.
- O professor vê só o Lume Quadro, sem terminal e sem menu do sistema.

## Se falhar
- Tela preta: troque o cabo HDMI ou a porta do PC.
- O toque não responde: reconecte o USB. Rode `libinput list-devices` no PC (usuário técnico) e veja se o painel aparece. `libinput-tools` já vem na imagem.
- O toque erra o ponto: refaça a calibração.
- p95 acima de 50 ms: anote o modelo do PC e do painel e avise a Crânios. Não feche o modelo do PC.
- Painel pede driver: pare. O estudo de interoperabilidade é feito pela Crânios.

## Origem
`docs/prd/A8-escola-offline-ia-local.md` (A8.3, A8.4), `infra/imagem-lousa/README.md` (toque USB HID, `libinput-tools` em `user-data`).

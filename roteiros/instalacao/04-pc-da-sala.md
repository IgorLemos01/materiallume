# Roteiro — PC da sala

- **Público:** técnico da Crânios
- **Objetivo:** Instalar o Ubuntu com a imagem da Crânios até o Lume Quadro abrir em quiosque.
- **Duração total:** 4 min 50 s (290 s)
- **Manual:** [04-pc-da-sala.md](../../instalacao/04-pc-da-sala.md)

| Nº | Duração (s) | Narração | Imagem | O que animar | Texto na tela |
|---|---|---|---|---|---|
| 1 | 15 | Agora o PC da sala. Cerca de uma hora. | Animação: título | Título entra; relógio marca 60 min | Etapa 4 · PC da sala |
| 2 | 30 | Ligue a rede, o HDMI e o teclado. Coloque os dois pendrives. | [FOTO: PC com cabos e dois pendrives ligados] | Pendrives numerados pulsam | Pendrive 1 · Pendrive 2 |
| 3 | 30 | Ligue e escolha o pendrive 1 no menu de boot. | [FOTO: menu de boot com o pendrive 1 em destaque] | Destaque na linha do pendrive 1 | Boot: pendrive 1 |
| 4 | 40 | Na tela de identidade, defina o nome do PC, o usuário técnico e a senha. A senha é só sua e da Crânios. | Animação: tela de identidade, sem dados reais | Três campos preenchem com exemplos genéricos | Nome do PC · Usuário técnico · Senha |
| 5 | 30 | O resto é automático. Espere, retire os pendrives e deixe reiniciar. O disco inteiro é apagado. | Animação: barra de progresso | Barra avança; aviso sobre o disco | Apaga o disco inteiro |
| 6 | 35 | O PC abre o Lume Quadro em tela cheia. Sem o aplicativo instalado, o quiosque não abre. A atualização vem do espelho em 5 minutos. | Animação: relógio e AppImage descendo do servidor | Arquivo desce do servidor para o PC; selo de assinatura | Só instala com assinatura GPG |
| 7 | 45 | Confira no terminal: systemctl status lume-quiosque ponto service deve estar active. | Animação: terminal | Três comandos digitam e ficam verdes | systemctl status lume-quiosque.service |
| 8 | 40 | Se o quiosque não abrir, leia o log com journalctl. Falhou duas vezes? Pare e avise a Crânios. | Animação: terminal com erro genérico | Linha do erro é destacada | journalctl -u lume-quiosque.service |
| 9 | 25 | Confira a etapa. | Animação: checklist | Itens marcam um a um | ☐ Quiosque ativo ☐ AppImage em /opt/lume-quadro ☐ Timer ativo ☐ Pendrives retirados |

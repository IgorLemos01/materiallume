# Etapa 4 — PC da sala

**Tempo estimado:** 60 minutos.
**Roteiro de vídeo:** [04-pc-da-sala](../roteiros/instalacao/04-pc-da-sala.md)

Instala o Ubuntu 24.04 LTS com a imagem da Crânios. O PC liga direto no Lume Quadro, em quiosque (`cage`, Wayland). O disco inteiro é apagado.

## Ferramentas e materiais
Pendrive 1 (instalador do Ubuntu), pendrive 2 (`CIDATA`), cabo de rede, teclado USB (só para a instalação), a rede pronta (etapa 2).

## Passo a passo
1. Ligue o cabo de rede no PC. Ligue o HDMI no painel. Ligue o teclado.
2. Coloque os dois pendrives no PC.
3. Ligue o PC. Escolha o pendrive 1 no menu de boot. `[FOTO: menu de boot com o pendrive 1 em destaque]`
4. Na tela de identidade, defina nome do PC, usuário técnico e senha. **A senha é só sua e da Crânios. Nunca fica no arquivo.** O resto é automático.
5. Espere terminar. Retire os dois pendrives.
6. O PC reinicia no Lume Quadro. Sem o Lume Quadro instalado, o quiosque não abre. A primeira atualização ocorre cerca de 5 minutos após ligar com rede.
7. Se o espelho ainda não existe, copie o `Lume-Quadro.AppImage` para `/opt/lume-quadro/` pelo usuário técnico. Lacuna 11.

## O que a imagem faz sozinha
- Usuário `lousa`: sem senha e sem sudo. Só abre o Lume Quadro.
- Atualizações de segurança automáticas, com reinício às 03:30.
- Verifica o Lume Quadro no espelho às 02:00 e 5 minutos após ligar. Só instala se a assinatura GPG conferir.
- Bluetooth e microfone desligados.
- Configuração em `/etc/lume/lousa.conf` (`LUME_ESPELHO_URL`, `LUME_CHAVE_PUBLICA`, `LUME_APP_DIR`, `LUME_APP_NOME`).

## Como conferir que deu certo
Entre como usuário técnico (a imagem não instala SSH; use o teclado no PC e outra tela de texto do Linux). Lacuna 14:
- `systemctl status lume-quiosque.service` mostra `active (running)`.
- `systemctl list-timers lume-atualizar-app.timer` mostra o próximo horário.
- `ls /opt/lume-quadro/` mostra `Lume-Quadro.AppImage`.
- `systemctl is-enabled bluetooth.service` responde `masked`.
- Na tela, o Lume Quadro abre em tela cheia.

## Se falhar
- Tela de login em vez do Lume Quadro: `journalctl -u lume-quiosque.service`.
- O log diz `Lume Quadro não instalado em ...`: falta o AppImage. Veja o passo 7.
- A atualização não instala: confira `/etc/lume/espelho.gpg` e a rede com o servidor (`curl -I http://espelho.escola.local/lume-quadro/Lume-Quadro.AppImage`). Rode `sudo systemctl start lume-atualizar-app.service` e leia `journalctl -u lume-atualizar-app.service`.
- O instalador não achou o `user-data`: o pendrive 2 precisa estar em FAT32, rótulo `CIDATA`, arquivos na raiz.
- Falhou duas vezes: pare e avise a Crânios. A imagem nunca foi testada em máquina real (Lacuna 8).

## Origem
`infra/imagem-lousa/README.md`, `infra/imagem-lousa/user-data`, `infra/imagem-lousa/validar.sh`, `docs/prd/A8-escola-offline-ia-local.md` (A8.4), `docs/adr/0008-identidade-e-manifesto-de-aparelho.md` (aprovação, parte 2).

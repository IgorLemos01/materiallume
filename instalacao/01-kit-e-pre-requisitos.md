# Etapa 1 — Kit e pré-requisitos

**Tempo estimado:** 30 minutos (antes de sair da Crânios) + 15 minutos na escola para conferir.
**Roteiro de vídeo:** [01-kit-e-pre-requisitos](../roteiros/instalacao/01-kit-e-pre-requisitos.md)

## Ferramentas e materiais
Por sala:
- 1 PC da lousa: mini PC Intel N150/N250 ou Ryzen de entrada, 16 GB de memória, SSD 256 GB, saída HDMI e USB para o toque. Lacuna 1.
- 1 painel ou moldura de toque, com cabo HDMI e cabo USB do toque. Lacuna 1.
- 2 pendrives: um para o instalador do Ubuntu e um pequeno para a configuração (rótulo `CIDATA`).
- 1 cabo de rede para o PC da lousa.
- `[FOTO: kit completo aberto sobre a mesa, cada item com etiqueta]`

Por escola:
- 1 servidor da escola (parte 2) e 1 nobreak de 1.200 VA.

Do técnico:
- notebook com internet; balenaEtcher ou `dd`; arquivos `user-data`, `meta-data` e `validar.sh` de `infra/imagem-lousa/`; chave pública `espelho.gpg`. Lacuna 9.
- ISO do **Ubuntu Server 24.04 LTS** baixada em ubuntu.com, com o SHA256 conferido.

## Antes de sair
1. Baixe o repositório e abra `infra/imagem-lousa/`.
2. No notebook, instale `cloud-init` e `python3` com PyYAML.
3. Rode a validação, sem instalar nada:
   ```
   infra/imagem-lousa/validar.sh
   ```
4. Baixe a ISO do Ubuntu Server 24.04 LTS e confira o SHA256 com o site.
5. Grave a ISO no pendrive 1 (balenaEtcher). Se usar `dd`: `sudo dd if=ubuntu.iso of=/dev/sdX bs=4M status=progress`. **Confira o `sdX`: o `dd` apaga o disco errado sem avisar.**
6. Formate o pendrive 2 em FAT32 com o rótulo `CIDATA`. Copie `user-data` e `meta-data` para a raiz dele.
7. Confira o endereço do espelho dentro do `user-data` (`LUME_ESPELHO_URL`) e coloque `espelho.gpg` no pendrive 2.
8. Peça à escola, por escrito: uma tomada por sala, um ponto de rede perto da lousa e uma pessoa com acesso ao roteador.

## Como conferir que deu certo
- `validar.sh` termina sem erro. Os avisos de `obj.pkl` são normais.
- O pendrive 2 tem `user-data`, `meta-data` e `espelho.gpg` na raiz e o rótulo `CIDATA`.
- Todos os itens do kit estão na caixa, conferidos com a lista.

## Se falhar
- `cloud-init não encontrado`: `apt install cloud-init`.
- SHA256 diferente: baixe a ISO de novo. Não use esta cópia.
- O pendrive não aparece no boot: refaça a gravação com outro pendrive.
- Falta item no kit: não vá. Avise a Crânios.

## Origem
`infra/imagem-lousa/README.md`, `infra/imagem-lousa/validar.sh`, `docs/prd/A8-escola-offline-ia-local.md` (A8.3).

# Etapa 2 — Rede da escola

**Tempo estimado:** 60 minutos.
**Roteiro de vídeo:** [02-rede-da-escola](../roteiros/instalacao/02-rede-da-escola.md)

## Como a rede funciona
- O servidor da escola e o PC da lousa falam pela **rede local**. A aula funciona sem internet.
- A internet só é usada **de dentro para fora**. Nenhuma porta é aberta para a internet.
- Os aparelhos dos alunos entram pelo Wi-Fi da escola e falam com o servidor.
- O suporte remoto usa a Tailscale, e só quando a direção liberar, a cada chamado.
- `[FOTO: o roteador da escola e o ponto de rede da sala]`

## Ferramentas e materiais
Notebook, cabo de rede, acesso de administrador ao roteador (peça à escola), caneta e papel.

## Passo a passo
1. Peça a uma pessoa da escola o acesso ao roteador. **Não anote a senha em papel solto.**
2. Escolha o endereço fixo (IP reservado no roteador) do servidor e do PC da lousa. Anote no caderno de instalação da Crânios, não neste manual.
3. Dê ao servidor um nome local. A imagem da lousa procura o espelho em `http://espelho.escola.local/lume-quadro`. O nome `espelho.escola.local` precisa apontar para o servidor. Lacuna 4.
4. Libere a **saída** (de dentro para fora) para:
   - `https://app.salalume.com.br` (porta 443), usado pelos aparelhos dos alunos;
   - a internet comum, para o servidor falar com a nuvem. A lista exata de domínios ainda não existe. Lacuna 2.
5. Confirme que **nenhuma porta de entrada** está aberta para a internet.
6. Na rede local, o servidor expõe a porta `8080` (PowerSync). Libere só entre aparelhos da escola.
7. Configure o Wi-Fi da sala. Os aparelhos dos alunos precisam alcançar o servidor. Lacuna 3.
8. Ligue o cabo de rede do PC da lousa.

## Como conferir que deu certo
Do notebook, ligado na mesma rede:
- `ping espelho.escola.local` responde.
- `curl -I https://app.salalume.com.br` devolve uma resposta HTTP.
- De fora da escola (por exemplo, pelo celular, sem Wi-Fi), o IP da escola não responde em nenhuma porta.
- Um celular no Wi-Fi da sala abre `https://app.salalume.com.br`.

## Se falhar
- `ping` não resolve o nome: o nome local não existe. Volte ao passo 3.
- `curl` falha só na escola: o roteador ou o filtro da escola bloqueia a saída. Peça a liberação.
- Wi-Fi cai com muitos aparelhos: avise a Crânios; não troque a configuração por conta própria.
- Alguma porta aparece aberta para fora: feche e avise a Crânios antes de continuar.

## Origem
`docs/prd/A8-escola-offline-ia-local.md` (A8.1, A8.10), `infra/imagem-lousa/user-data` (`LUME_ESPELHO_URL`), `infra/escola/powersync/docker-compose.yml` (porta `8080`), `docs/implantacao/aparelho-do-aluno/README.md` (endereço do app).

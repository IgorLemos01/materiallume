# Lacunas do Academy

O que o manual precisa e o repositório ainda não tem. Cada item: o que falta, onde aparece, quem decide.

## Instalação — parte 1 (SAL-285)

| # | O que falta | Aparece em | Dono |
|---|---|---|---|
| 1 | Lista fechada de itens do kit (modelo do mini PC, painel/moldura de toque, cabos, pendrives). A8.3 dá só faixas de preço e a cotação não saiu. | 01 | Crânios (compras) |
| 2 | Portas e domínios exatos que a escola deve liberar. O repositório só fixa: `app.salalume.com.br` (HTTPS) e a porta `8080` do PowerSync no servidor. Falta a lista de saída do servidor (Supabase, IA externa, `updates.salalume.com.br`). | 02 | DevOps |
| 3 | Configuração do Wi-Fi da sala (SSID, banda, isolamento de clientes, separar aluno e lousa). Não há documento. | 02 | DevOps |
| 4 | Endereço fixo do servidor da escola: o `user-data` usa `http://espelho.escola.local/lume-quadro`, mas nada cria esse nome (DNS local ou `hosts`). | 02, 04 | DevOps |
| 5 | Calibração do toque: A8.4 diz que fica dentro do Lume Quadro, mas o código está no repositório da lousa (cranioslume-dev/Lume). Faltam o nome da tela e os passos. | 03 | Junior (Lume Quadro) |
| 6 | Ensaio de latência: A8.3 cita `#/diagnostico` (meta p95 ≤ 50 ms) no Lume Quadro; não há o passo a passo aqui. | 03 | Junior |
| 7 | Desligar/reiniciar pelo app e o aviso "nova versão instalada": só descritos em A8.4. | 03, 04 | Junior |
| 8 | A imagem está só validada (`validar.sh`), nunca testada em máquina real ou VM. Tempos do manual são estimativas. | 04 | DevOps |
| 9 | Geração e entrega do `espelho.gpg` (chave pública) ao técnico. O README manda copiar do pendrive, sem dizer de onde vem. | 04 | DevOps |
| 10 | Primeiro uso após a instalação: tela de aprovação em `/gestao/aparelhos` e agente de provisionamento na imagem são propostas do ADR-0008 (ainda não aceito). | 04 | Dono |
| 11 | O AppImage é o que a imagem instala; A8.4 fala em `.deb`. Confirmar qual vale. | 04 | Junior |
| 12 | `docs/academy/capturas/` não existe (agente 37). Nenhuma captura de tela do app usada. | todas | Agente 37 |
| 13 | Diretório `services/escola/` citado na tarefa não existe; usamos `infra/escola/powersync/`. | 02 | Orquestrador |
| 14 | Como o técnico abre um terminal no PC em quiosque: a imagem desliga o SSH (`ssh: {install-server: false}`) e o `getty@tty1` é substituído pelo quiosque. Falta definir o caminho (outro TTY, atalho). | 04 | DevOps |

## Manual de instalação, parte 2 (SAL-286)

| Id | Lacuna | Onde aparece | O que falta |
| --- | --- | --- | --- |
| L-01 | Ponte entre a lousa e a pasta de entrada do servidor da escola | etapa 5 | Tarefa da réplica local (`servidor-da-escola/README.md`). |
| L-02 | `docs/implantacao/servidor-da-escola/` e `packages/escola/` do servidor ainda estão só na branch da SAL-282, não na main | etapa 5 | Juntar a SAL-282 na main; conferir caminhos depois. |
| L-03 | Como desligar sugestões e ditado do teclado virtual (ChromeOS e Gboard) | etapa 6 | Perguntas em aberto 4 e 5 (Chromebook) e 4 (Android). |
| L-04 | Quiosque de um app da web sem barra de endereço (Chromebook e Android) e Chrome gerenciado no Android | etapa 6 | Perguntas em aberto dos guias; validar no aparelho. |
| L-05 | Identidade do aparelho, manifesto assinado, salas, etiqueta QR, pré-cadastro e aprovação com um toque (ADR-0008, opção B, aprovada em 16/12/2026) | etapa 7 | Contrato, migrações, tela em `/gestao/aparelhos`, agente de primeiro boot. Nada implementado. |
| L-06 | Aprovação do servidor da escola pela Crânios | etapa 7 | Procedimento e tela. |
| L-07 | Revogação "perdido ou roubado" para lousa e servidor | etapa 7 | Só existe revogar mesa hoje. |
| L-08 | Texto dos ensaios H01 a H17: manual de campo "Homologação Windows e Linux" não está no repositório | etapa 8 | Colocar o manual (ou a ficha por máquina) no repositório e mapear cada H ao passo do técnico. |
| L-09 | Tempos de cada etapa medidos em campo | README | Só o servidor (20 min) vem de guia; o resto é estimativa. |
| L-10 | Parte 1 do manual (SAL-285) ainda não está nesta branch | README | Ligar o índice quando entrar. |
| L-11 | Capturas de `/gestao/aparelhos` e `/gestao/sincronizacao` em `docs/academy/capturas/` | etapas 5 e 7 | Script de capturas (agente 37, SAL-284). Hoje só há `[CAPTURA: rota]`. |
| L-12 | Fotos de hardware (servidor, etiqueta QR, aparelhos) | etapas 5 a 7 | Equipe de criação (`[FOTO: ...]`). |

## Manual do usuário, perfil professor (SAL-284)

| Id | Lacuna | Rota | Motivo |
| --- | --- | --- | --- |
| U-01 | Capturas só do estado padrão: sem vazio, carregando, erro, sucesso e diálogo aberto. Os passos usam a tela inicial da rota. | todas | Ficou para a F6-3.23. |
| U-02 | Lousa em 1920x1080 sem captura. | /professor/aula | Ficou para a F6-3.23. |
| U-03 | Tela própria para trocar senha logada não existe; há recuperação por e-mail (`/entrar/recuperar`, `/entrar/nova-senha`) e `/conta/seguranca`. | /conta/seguranca | Manual descreve só o que existe. |
| U-04 | Rotas de teste sem tópico: não são telas de uso. | /professor/provas/correcao/teste, /professor/provas/teste-fechamento | Só abrem com `LUME_E2E=1`. |
| U-05 | Corrigir nota publicada: a captura é a lista de provas; o diálogo de correção não foi capturado. | /professor/provas | Depende de U-01. |
| U-06 | Perfis direção e secretaria: capturas existem, manual não (aluno e coordenação: SAL-307). | /aluno/*, /gestao/* | Fora do escopo desta leva. |
| U-07 | Indicadores por período (SAL-229) ainda em revisão; não entrou no manual. | /professor/indicadores | Sem homologação. |

## Aluno e coordenação (SAL-307)

| Id | Lacuna | Rota | Motivo |
|---|---|---|---|
| A-01 | Capturas dos estados com dados: aula aberta (campo da senha, Você está na aula), atividade da mesa, quiz individual e em grupo, quadro, lista de notas, resultado com médias. Os passos usam a captura padrão de cada rota. | /aluno/aula, /aluno/notas, /aluno/resultado | O script só tira o estado padrão; hoje /aluno/aula sai como "Aula indisponível". Rodar por rota: `pnpm --dir tests/e2e capturas -- --so=/aluno/aula` depois de criar os estados. |
| A-02 | Tela do aluno para trocar a senha logado. | /entrar | Não existe; só recuperação por e-mail. |
| C-01 | Captura de /gestao/provas com aluno escolhido (folha, respostas, nota, ausência, correção). | /gestao/provas | A captura é só a tela inicial. |
| C-02 | Coordenação não acessa as outras rotas de /gestao (equipe, convites, matrículas, consentimentos, aparelhos etc.). | /gestao/* | `decidirAcesso` nega; o manual não as cobre. |
| C-03 | Captura de /gestao/resultado-ano com dados e do diálogo Conferir encerramento. | /gestao/resultado-ano | Só o estado padrão existe. |

# Etapa 5 · Servidor da escola

**Tempo estimado:** 20 minutos (fonte: `docs/implantacao/servidor-da-escola/instalacao.md`). Conferência de sincronização e do dia sem internet: mais 30 minutos.
**Quem faz:** técnico de TI com `sudo`.
**Ferramentas:** notebook, cabo de rede, acesso `sudo` ao servidor (Ubuntu 24.04), credencial da escola entregue pela direção por canal seguro (nunca e-mail comum nem grupo).
**Antes:** rede da escola pronta (etapa 2). [FOTO: servidor ligado ao nobreak e ao switch, com etiqueta]

> O servidor só faz conexões de saída. Não abra porta no roteador nem no firewall.

## 1. Preparar a máquina

1. Atualize e instale o Node:
   ```
   sudo apt update && sudo apt install -y nodejs
   node -v
   ```
2. Confira: a versão precisa ser 22.12 ou mais nova (Node 24 recomendado). Se for menor, instale o Node 24 pelo repositório oficial do NodeSource.

## 2. Usuário, pastas e código

1. Crie o usuário e as pastas:
   ```
   sudo useradd --system --home /var/lib/lume-escola --shell /usr/sbin/nologin lume-escola
   sudo install -d -o lume-escola -g lume-escola -m 0750 /var/lib/lume-escola /var/lib/lume-escola/entrada /var/log/lume-escola
   sudo install -d -o root -g lume-escola -m 0750 /etc/lume-escola /opt/lume-escola
   ```
2. Na máquina de desenvolvimento: `pnpm --filter @lume/escola build`. Copie `dist/` e `package.json` de `packages/escola` para `/opt/lume-escola` e, lá dentro, rode `sudo npm install --omit=dev`. A imagem pronta da escola já traz isso.

## 3. Ligar ao app (configurar)

1. Copie o modelo e proteja:
   ```
   sudo cp packages/escola/.env.example /etc/lume-escola/escola.env
   sudo chown root:lume-escola /etc/lume-escola/escola.env && sudo chmod 0640 /etc/lume-escola/escola.env
   sudoedit /etc/lume-escola/escola.env
   ```
2. No editor, preencha só estas duas linhas:
   - `LUME_NUVEM_URL` (endereço da nuvem, só HTTPS);
   - `LUME_NUVEM_ANON_KEY` (chave pública `sb_publishable_…`; nunca a chave de serviço).
3. Grave a credencial da escola em arquivo separado:
   ```
   sudo install -m 0600 -o lume-escola -g lume-escola /dev/stdin /etc/lume-escola/credencial
   ```
   Cole a credencial e termine com `Ctrl+D`. Ela não vai em `escola.env`.
4. Demais variáveis já vêm com valor padrão: fuso `America/Sao_Paulo`, ciclo de 5 segundos, log de 10 MB com 5 arquivos.

## 4. Ligar o serviço

```
sudo cp packages/escola/implantacao/lume-escola.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now lume-escola
systemctl status lume-escola
```

## 5. Como conferir que deu certo

- `systemctl status lume-escola` mostra `active (running)`.
- `tail /var/log/lume-escola/escola.log` mostra "servidor da escola iniciado".
- `sudo ss -ltnp | grep node` não mostra nada (o processo não abre porta).

## 6. Conferir a sincronização

1. A direção entra no app, com segundo fator, e abre **/gestao/sincronizacao** (título "Pendentes").
2. A lista deve estar vazia. Registro recusado pela nuvem aparece ali, com o motivo.
3. Faça uma chamada de teste na sala de teste (aluno sintético, nunca aluno real). Cada registro entra como arquivo `.json` na pasta `/var/lib/lume-escola/entrada`; o processo lê, valida, grava na fila local e renomeia para `.ok` (ou `.invalido`, que fica guardado).
4. Em até 30 segundos o registro aparece na nuvem (fonte: roteiro do ensaio físico, passo 1).

> **Em implantação:** a ponte entre a lousa e a pasta de entrada, pela rede da escola, ainda não existe. Ver `LACUNAS.md`, item L-01.

## 7. Conferir o dia sem internet

Ensaio simulado (máquina de desenvolvimento, com Postgres local no papel da nuvem):
```
node packages/escola/ensaio/dia-sem-internet.mjs
```
Ele corta a conexão no meio do dia, reinicia o processo, devolve a conexão e confere: nada perdido, nada duplicado, recusa visível em `/gestao/sincronizacao`.

Ensaio físico na escola (roteiro em `docs/implantacao/servidor-da-escola/roteiro-ensaio-fisico.md`, ainda não executado):
1. Com internet, faça uma chamada e anote a contagem.
2. Desligue o cabo de internet no roteador. `ping 1.1.1.1` deve falhar; o Wi-Fi da escola continua.
3. Faça outra chamada e uma atividade. Faça `sudo reboot` no meio do corte.
4. Confira que o serviço volta sozinho e que o log mostra fila pendente.
5. Religue o cabo. Espere até 20 minutos (a espera entre tentativas cresce até 15 min).
6. Confira na nuvem: tudo chegou, nada duplicado.

## Cuidados

- **Nunca apague** `/var/lib/lume-escola/outbox.db`: é o que ainda não foi para a nuvem.
- Atualizar: pare o serviço, troque `dist/`, inicie. A fila não muda.
- Credencial trocada ou perdida: a direção revoga e emite outra. Substitua `/etc/lume-escola/credencial` e rode `sudo systemctl restart lume-escola`.

## Se falhar

| O que aparece | O que fazer |
| --- | --- |
| `node -v` abaixo de 22.12 | Instale o Node 24 (NodeSource) e repita o passo 1. |
| Serviço não sobe | `journalctl -u lume-escola -n 50`. Confira `escola.env` e o modo 0600 da credencial. |
| Nada chega à nuvem com internet ligada | Confira `LUME_NUVEM_URL` (HTTPS) e a credencial. Veja `/gestao/sincronizacao`. |
| Registro recusado | É esperado se o aluno não é da turma. A direção vê o motivo na tela. |
| Dúvida grave | Guarde cópia de `outbox.db` e do log. Abra tarefa com o passo, a hora e o que apareceu. |

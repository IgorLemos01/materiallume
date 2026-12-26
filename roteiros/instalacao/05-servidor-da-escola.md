# Roteiro · Servidor da escola

Duração prevista: 3 min. Estilo: motion graphics. Narração em português do Brasil, frases curtas. Manual: `docs/academy/instalacao/05-servidor-da-escola.md`.

| Cena | Tempo | Na tela | Narração | Origem |
| --- | --- | --- | --- | --- |
| 1 | 0:00–0:15 | Título; [FOTO: servidor no nobreak] | O servidor guarda os registros da escola e envia à nuvem quando há internet. | README do servidor |
| 2 | 0:15–0:45 | Terminal: `node -v` | Antes, confira o Node: 22.12 ou mais novo. | instalacao.md §1 |
| 3 | 0:45–1:15 | Terminal: `useradd` e `install -d` | Crie o usuário e as pastas. | instalacao.md §2 |
| 4 | 1:15–1:50 | Arquivo `escola.env`, duas linhas destacadas; credencial por `Ctrl+D` | Preencha o endereço e a chave pública. A credencial vai em arquivo separado. | instalacao.md §3 |
| 5 | 1:50–2:20 | `systemctl enable --now lume-escola`; `active (running)` | Ligue o serviço e confira. | instalacao.md §4–5 |
| 6 | 2:20–2:40 | [CAPTURA: /gestao/sincronizacao] | A direção acompanha em Sincronização. Registro recusado aparece com o motivo. | tela sincronização |
| 7 | 2:40–3:00 | Cabo desconectado e religado; fila enchendo e esvaziando | Sem internet, o servidor guarda. Com ela de volta, envia tudo. Nunca apague o outbox. | roteiro-ensaio-fisico.md |

Pedidos à criação: ver `[FOTO: ...]` e `[CAPTURA: ...]` nas cenas. Lacunas: `docs/academy/LACUNAS.md`.

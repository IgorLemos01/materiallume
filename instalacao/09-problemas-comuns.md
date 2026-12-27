# Etapa 9 · Problemas comuns e como resolver

Só entram problemas que os guias do repositório já descrevem. O que ainda não foi visto em campo está em `LACUNAS.md`.

| Onde | O que aparece | O que fazer | Fonte |
| --- | --- | --- | --- |
| Servidor | `node -v` menor que 22.12 | Instalar Node 24 (NodeSource). | `servidor-da-escola/instalacao.md` |
| Servidor | Serviço não sobe | `journalctl -u lume-escola -n 50`; conferir `escola.env` e credencial (0600). | idem |
| Servidor | Nada vai para a nuvem | Conferir `LUME_NUVEM_URL` (HTTPS) e a credencial; ver `/gestao/sincronizacao`. | idem |
| Servidor | Credencial perdida | Direção revoga e emite outra; trocar `/etc/lume-escola/credencial`; `sudo systemctl restart lume-escola`. | idem |
| Servidor | Tentação de apagar `outbox.db` | **Não apague.** É o que não foi para a nuvem. | idem |
| Servidor | Registro recusado | Direção vê o motivo em `/gestao/sincronizacao`. | `servidor-da-escola/README.md` |
| Servidor | Volta da internet demora | Espere até 20 minutos (tentativas espaçadas até 15 min). | `roteiro-ensaio-fisico.md` |
| Aparelho do aluno | Outro site abre | Revisar `URLBlocklist` e `URLAllowlist`; reaplicar. | `aparelho-do-aluno/chromebook.md` |
| Aparelho do aluno | Política não chegou | Conferir `chrome://policy` ou o console do MDM. | `aparelho-do-aluno/README.md` |
| Aparelho do aluno | Corretor aparece | Sem solução confirmada. `LACUNAS.md` L-03. | `docs/qualidade/sem-corretor.md` |
| Mesa | Aparelho perdido ou trocado | `/gestao/aparelhos`, "Revogar", "Sim, revogar"; cadastrar o novo. | tela `Aparelhos da sala` |
| Lousa | Quiosque não abre | Sem o app instalado o quiosque não abre; a primeira atualização ocorre 5 minutos após ligar com rede. | `infra/imagem-lousa/README.md` |

Etapas 1 a 4 (kit, rede, lousa, PC): problemas na parte 1 do manual (SAL-285).

## Quando chamar a Crânios

Guarde cópia do `outbox.db` e do log. Abra tarefa com o passo, a hora e o que apareceu. Nunca envie dado de aluno nem credencial.

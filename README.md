# Academy Lume

Manuais e roteiros de vídeo da Sala Lume. As equipes de vídeo usam estes arquivos para fazer as vídeo-aulas.

## Para quem é
Professores, alunos, coordenação, direção e secretaria. Escritos: **professor**, **aluno** e **coordenação** (`usuario/<perfil>/`). A instalação está em `instalacao/`.

## Como está organizado
- `usuario/<perfil>/<tópico>.md`: o manual.
- `roteiros/usuario/<perfil>/<tópico>.md`: o roteiro de vídeo do mesmo tópico.
- `capturas/<perfil>/<rota-com-hifens>[-<estado>]-<largura>.png`: telas reais da main. `capturas/indice.json` lista rota, perfil, estado, largura, arquivo e commit.
- `LACUNAS.md`: o que o manual precisa e a main ainda não tem.

## Formato do tópico
Para que serve · Quem usa · Onde fica (rota e menu) · Passo a passo numerado, uma captura por passo · Outras larguras · Se der errado (mensagem e o que fazer) · Perguntas comuns.

## Formato do roteiro
Cabeçalho (público, objetivo em uma frase, duração de 1 a 4 min) e tabela de cenas: nº, duração (s), narração (frases curtas, "você"), captura (caminho), o que animar e texto na tela. A última cena é o resumo em 3 pontos.

## Gerar as capturas de novo
```
pnpm --dir tests/e2e capturas
```
Usa dados fictícios e sessão sintética de teste, nas larguras 1440x900, 768x1024 e 375x812. Sobe `next dev` e espera a tela estável (duas fotos seguidas iguais) antes de salvar. Opção: `--so=/rota` (só essa rota; não grava o índice).

**Não rode a rodada completa em máquina com pouca memória** (o servidor de desenvolvimento chega a ser morto). Peça ao orquestrador. A lousa em 1920x1080 e os estados extras (vazio, carregando, erro, diálogo) ficam para a F6-3.23: hoje cada tela tem só o estado padrão.

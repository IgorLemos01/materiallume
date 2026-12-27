# Estados de tela

Usam `.estado` e os tokens globais `--azul`, `--suave`, `--linha` e fundo branco. Links e botões herdam o foco visível global. Não há animação: a mensagem comunica a mudança sem movimento desnecessário.

O chamador mantém textos, nível do título e decisões de acesso. Não envolver outro estado ou região viva dentro destes componentes.

```tsx
<Carregando>Carregando indicadores…</Carregando>
<Vazio><h2>Nenhum resultado disponível</h2><p>Os indicadores aparecerão após a confirmação das notas de questões objetivas.</p></Vazio>
<Erro tentarNovamente={<button onClick={reset}>Tentar novamente</button>}>
  <h2>Não foi possível carregar</h2><p>Tente novamente em alguns instantes.</p>
</Erro>
<SemPermissao faltaMfa><h2>Sem permissão</h2><p>Entre com o perfil da direção ou secretaria e confirme a autenticação em duas etapas.</p></SemPermissao>
```

Carregamento, vazio e permissão usam `status`/`polite`. Erros usam `alert`/`assertive`. `faltaMfa` acrescenta o link existente para `/conta/seguranca`, sem decidir permissões. Erros de operações podem manter suas ações no conteúdo; use `tentarNovamente` para uma ação de recuperação explícita.

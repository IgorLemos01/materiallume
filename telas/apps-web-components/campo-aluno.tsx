import type { ComponentProps } from 'react';

// Aplicados depois das props: nenhuma tela pode reativar a assistência por engano.
const semAssistencia = {
  spellCheck: false,
  autoCorrect: 'off',
  autoCapitalize: 'off',
  autoComplete: 'off',
  'data-gramm': 'false',
} as const;

type Assistencia = keyof typeof semAssistencia;

/** Campo curto do aluno. Exemplo: <CampoAluno id="senha" name="senha" />. */
export function CampoAluno(props: Omit<ComponentProps<'input'>, Assistencia>) {
  return <input {...props} {...semAssistencia} />;
}

/** Texto livre do aluno. Exemplo: <TextoAluno id="pergunta" rows={3} />. */
export function TextoAluno(props: Omit<ComponentProps<'textarea'>, Assistencia>) {
  return <textarea {...props} {...semAssistencia} />;
}

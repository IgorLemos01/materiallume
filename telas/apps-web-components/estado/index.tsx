import Link from 'next/link';
import type { ReactNode } from 'react';

type Conteudo = { children: ReactNode };

/** Mensagem de espera anunciada sem interromper a leitura. */
export function Carregando({ children }: Conteudo) {
  return <section className="estado" role="status" aria-live="polite"><p>{children}</p></section>;
}

/** O chamador mantém o texto e a hierarquia de títulos da página. */
export function Vazio({ children }: Conteudo) {
  return <section className="estado" role="status" aria-live="polite">{children}</section>;
}

/** A ação existente é recebida como conteúdo para preservar seu comportamento. */
export function Erro({ children, tentarNovamente }: Conteudo & { tentarNovamente?: ReactNode }) {
  return <section className="estado" role="alert" aria-live="assertive">{children}{tentarNovamente}</section>;
}

/** A decisão de acesso e a necessidade de MFA continuam no chamador. */
export function SemPermissao({ children, faltaMfa = false }: Conteudo & { faltaMfa?: boolean }) {
  return <section className="estado" role="status" aria-live="polite">{children}{faltaMfa && <Link href="/conta/seguranca">Verificar autenticação</Link>}</section>;
}

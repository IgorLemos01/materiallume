import { cache } from 'react';
import { contextoClassroom } from '../../../../lib/classroom/acesso';
import { ContagemResumo } from './contagem-resumo';
import { lerContagem, type Contagem } from './contagem';

const carregar = cache(async (): Promise<Contagem> => {
  try {
    const contexto = await contextoClassroom();
    return contexto ? lerContagem(contexto.cliente, contexto.sessao.perfil, contexto.sessao.escolaId) : { estado: 'sem-permissao' };
  } catch { return { estado: 'erro' }; }
});
export async function ResumoCorrecoes() {
  const dados = await carregar();
  return <ContagemResumo dados={dados} />;
}

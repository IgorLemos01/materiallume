'use server';
import { acessoClassroom } from '../../../../lib/classroom/acesso';
import { MENSAGEM_FALHA_PARCIAL, mensagemDeEscopo } from '../../../../lib/importar/escopo';
import { opcoesDeEscopo } from '../../../../lib/importar/opcoes';
import { gravarImportacao } from '../../../../lib/importar/gravar';
import { gerarPrevia } from '../../../../lib/importar/previa';

import { consultarAusentes, type ComparacaoAusentes } from './ausentes';

export type Estado = { fase: 'inicio' | 'previa' | 'concluido' | 'erro'; mensagem?: string; ausentes?: ComparacaoAusentes; relatorio?: Awaited<ReturnType<typeof gerarPrevia>>; origem?: { escolaId: string; anoLetivo: string; series: string; turmas: string; alunos: string } };
export async function analisar(_anterior: Estado, form: FormData): Promise<Estado> {
  if (!await acessoClassroom()) return { fase: 'erro', mensagem: 'Sem permissão. Confirme sua sessão e a autenticação em duas etapas.' };
  try {
    const csv = { series: '', turmas: '', alunos: '' };
    for (const arquivo of ['series', 'turmas', 'alunos'] as const) {
      const recebido = form.get(arquivo);
      if (!(recebido instanceof File) || recebido.size === 0 || recebido.size > 250_000) {
        return { fase: 'erro', mensagem: `Envie ${arquivo}.csv com até 250 KB.` };
      }
      csv[arquivo] = await recebido.text();
    }
    const anoLetivo = String(form.get('anoLetivo'));
    const escolaId = String(form.get('escolaId') ?? '');
    const { escolas, anos } = await opcoesDeEscopo();
    if (!escolas.some((e) => e.id === escolaId)) return { fase: 'erro', mensagem: 'Escolha uma escola da sua rede.' };
    if (!anos.includes(Number(anoLetivo))) return { fase: 'erro', mensagem: 'Escolha o ano letivo atual ou o seguinte.' };
    return { fase: 'previa', ausentes: await consultarAusentes(escolaId, anoLetivo, csv.alunos), relatorio: await gerarPrevia({ anoLetivo, csv }), origem: { escolaId, anoLetivo, ...csv } };
  } catch {
    return { fase: 'erro', mensagem: 'Não foi possível analisar os arquivos. Confira o ano e o formato dos CSVs.' };
  }
}

/** Reanalisa no servidor o conteúdo enviado e grava. Repetir devolve "inalterados". */
export async function confirmar(anterior: Estado, form: FormData): Promise<Estado> {
  if (!await acessoClassroom()) return { fase: 'erro', mensagem: 'Sem permissão. Confirme sua sessão e a autenticação em duas etapas.' };
  if (form.get('ciente') !== 'sim') return { ...anterior, mensagem: 'Marque a confirmação antes de cadastrar.' };
  try {
    const campo = (n: string) => String(form.get(n) ?? '');
    const ausentes = await consultarAusentes(campo('escolaId'), campo('anoLetivo'), campo('alunos'));
    const relatorio = await gravarImportacao({ escolaId: campo('escolaId'), anoLetivo: campo('anoLetivo'), csv: { series: campo('series'), turmas: campo('turmas'), alunos: campo('alunos') } });
    return { fase: 'concluido', relatorio, ausentes };
  } catch (erro) {
    const escopo = mensagemDeEscopo(erro);
    if (escopo) return { ...anterior, fase: 'erro', mensagem: escopo };
    return { ...anterior, fase: 'erro', mensagem: MENSAGEM_FALHA_PARCIAL };
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { GestaoProvaComandoSchema } from '../../../../../../../packages/contracts/src/gestao-provas';
import { executarGestaoProva } from '../../../../../../../packages/server/src/gestao-provas/servico';
import { ClienteOcr } from '../../../../../../../packages/server/src/provas/lote/servico-ocr';
import { interpretarQr } from '../../../../../../../packages/server/src/provas/lote/qr';
import { contextoGestaoProvas } from '../../../../../lib/gestao-provas/acesso';
import { lerCorpoLimitado } from '../../../../../lib/professor/lote/corpo-limitado';
import { limparImagem } from '../../../../../lib/professor/lote/validar';
import { origemPermitida } from '../../../../../lib/professor/lote/servico';
import { chaveOpaca, reservarTentativa } from '../../../../../lib/seguranca/limites';
export const runtime='nodejs';
const json=(r:unknown,s=200)=>NextResponse.json(r,{status:s,headers:{'Cache-Control':'no-store'}});
export async function POST(req:NextRequest) {
 if(!origemPermitida({origin:req.headers.get('origin'),host:req.headers.get('host'),forwardedHost:null}))return json({erro:'sem_permissao'},403);
 const ctx=await contextoGestaoProvas();if(!ctx)return json({erro:'sem_permissao'},403);
 if(await reservarTentativa(chaveOpaca('gestao-foto',ctx.sessao.usuarioId),30,3600)>0)return json({erro:'limite_excedido'},429);
 try {
  const corpo=await lerCorpoLimitado(req.body,10*1024*1024);
  const f=await new Response(corpo,{headers:{'Content-Type':req.headers.get('content-type')??''}}).formData();
  const foto=f.get('foto');if(!(foto instanceof File))return json({erro:'entrada_invalida'},400);
  const bytes=limparImagem(new Uint8Array(await foto.arrayBuffer()));if(!bytes)return json({erro:'imagem_invalida'},400);
  const p=GestaoProvaComandoSchema.parse({acao:'foto',avaliacaoId:f.get('avaliacaoId'),alunoId:f.get('alunoId'),motivo:f.get('motivo'),chaveIdempotencia:f.get('chaveIdempotencia'),dados:{sha256:createHash('sha256').update(bytes).digest('hex')}});
  // Autorização, consentimento e registro acontecem antes de enviar a imagem ao serviço local.
  await executarGestaoProva(ctx.cliente,p);
  const q=await ctx.cliente.from('questoes').select('id,numero,tipo').eq('avaliacao_id',p.avaliacaoId).order('numero');
  if(q.error)throw new Error('banco');
  const questoes=z.array(z.object({id:z.uuid(),numero:z.number(),tipo:z.enum(['objetiva','escrita'])})).parse(q.data);
  const objetivas=questoes.filter(q=>q.tipo==='objetiva').length, escritas=questoes.length-objetivas;
  if(objetivas>20||escritas>2||questoes.some((q,i)=>q.numero!==i+1||(i<objetivas ? q.tipo!=='objetiva':q.tipo!=='escrita')))return json({erro:'layout_incompativel'},400);
  const url=process.env.LUME_OCR_URL,segredo=process.env.LUME_OCR_SEGREDO,chave=process.env.LUME_QR_HMAC;
  if(!url||!segredo||!chave)return json({erro:'leitura_indisponivel'},503);
  const ocr=new ClienteOcr({url,segredo}); const token=await ocr.qr(bytes);const qr=token?await interpretarQr(token,chave):null;
  if(!qr?.ok||qr.qr.avaliacaoId!==p.avaliacaoId||qr.qr.alunoId!==p.alunoId)return json({erro:'A foto não pertence à prova e ao aluno selecionados.'},400);
  const leitura=await ocr.folha(bytes,objetivas,escritas);
  if(!leitura||leitura.cargaQr.avaliacaoId!==p.avaliacaoId||leitura.cargaQr.alunoId!==p.alunoId)return json({erro:'Não foi possível ler. Confira a foto ou digite as respostas.'},400);
  const respostas=questoes.filter(q=>q.tipo==='objetiva').map(q=>({questaoId:q.id,lida:leitura.respostas.find(r=>r.questao===q.numero)?.alternativa??''}));
  return json({respostas,aviso:'Confira todas as alternativas, inclusive marcas duplas. Transcreva as escritas pela foto. Nada foi salvo como resposta.'});
 }catch{return json({erro:'Não foi possível ler a foto. Confira o acesso, a imagem e o motivo.'},400);}
}

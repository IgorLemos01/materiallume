import { identificarLeitura, type RespostaComModelo } from '../../../../lib/professor/leitura';

export function Leitura({ resposta }: { resposta: RespostaComModelo }) {
  const { texto, aviso } = identificarLeitura(resposta);
  return <><p>{texto}</p>{aviso && <p className="aviso">{aviso}</p>}</>;
}

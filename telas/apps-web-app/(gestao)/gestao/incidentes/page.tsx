import { carregar } from './servidor';
import Painel from './painel';
export const dynamic = 'force-dynamic';
export default async function Pagina() { return <Painel inicial={await carregar()} />; }

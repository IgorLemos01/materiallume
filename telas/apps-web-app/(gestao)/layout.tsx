import { AreaLayout } from "../../components/area-layout";
import { exigirPerfilDaArea, obterSessao } from "../../lib/sessao/servidor";
export default async function Layout({ children }: { children: React.ReactNode }) {
  await exigirPerfilDaArea("gestao");
  return <AreaLayout area="gestao" coordenacao={(await obterSessao())?.perfil === "coordenacao"}>{children}</AreaLayout>;
}

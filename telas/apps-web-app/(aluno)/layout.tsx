import { AreaLayout } from "../../components/area-layout";
import { exigirPerfilDaArea } from "../../lib/sessao/servidor";
export default async function Layout({ children }: { children: React.ReactNode }) {
  await exigirPerfilDaArea("aluno");
  return <AreaLayout area="aluno">{children}</AreaLayout>;
}

import { AreaLayout } from "../../components/area-layout";
import { exigirPerfilDaArea } from "../../lib/sessao/servidor";
export default async function Layout({ children }: { children: React.ReactNode }) {
  await exigirPerfilDaArea("professor");
  return <AreaLayout area="professor">{children}</AreaLayout>;
}

import type { Metadata } from "next";
import { AreaPage } from "../../../components/area-page";
export const metadata: Metadata = { title: "Professor" };
export default function Page() { return <AreaPage area="professor" />; }

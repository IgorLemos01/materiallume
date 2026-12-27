import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

// A mesma letra da lousa, servida pelo próprio app: funciona sem internet e respeita a CSP (font-src 'self').
const lume = localFont({ src: "./fontes/inter-tight-latin.woff2", weight: "100 900", display: "swap", variable: "--fonte-lume" });

export const metadata: Metadata = {
  title: { default: "Sala Lume", template: "%s · Sala Lume" },
  description: "Espaço de aprendizagem da escola.",
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR" className={lume.variable}><body><a className="skip-link" href="#conteudo">Pular para o conteúdo</a>{children}</body></html>;
}

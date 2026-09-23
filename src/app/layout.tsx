import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CacauLearn | Plataforma Inteligente para o ENEM",
  description: "Banco de questões e grafo de conhecimento para o Exame Nacional do Ensino Médio",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="antialiased min-h-screen bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import { Bricolage_Grotesque, Fredoka } from "next/font/google";
import { BuenaPataDialogProvider } from "@/components/BuenaPataDialog";
import "./globals.css";

const fredoka = Fredoka({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-fredoka",
});

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-bricolage",
});

export const metadata: Metadata = {
  title: "Buena Pata — Sistema de Gestión de Stock",
  description: "Gestión de Stock y Ventas por Peso para Petshop Buena Pata",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${fredoka.variable} ${bricolage.variable}`}>
      <body className="min-h-screen bg-[#FAF5EE] text-[#291811] antialiased">
        <BuenaPataDialogProvider>{children}</BuenaPataDialogProvider>
      </body>
    </html>
  );
}

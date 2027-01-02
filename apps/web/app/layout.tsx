import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./shadcn.css";
import "../components/nds/tokens.css";

export const metadata: Metadata = {
  title: {
    default: "Neora",
    template: "%s | Neora",
  },
  description: "Aplikasi web administrasi HR Neoprism.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}

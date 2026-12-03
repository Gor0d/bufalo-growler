import type { Metadata } from "next";
import { GarcaLab } from "@/features/lab/GarcaLab";

export const metadata: Metadata = { title: "Garça 500 ml — prova técnica" };

export default function GarcaLabPage() {
  return (
    <main>
      <GarcaLab />
    </main>
  );
}

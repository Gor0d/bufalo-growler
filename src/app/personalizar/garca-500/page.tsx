import type { Metadata } from "next";
import { PersonalizeJourney } from "@/features/journey/PersonalizeJourney";

export const metadata: Metadata = { title: "Personalize sua Garça 500 ml" };

export default function PersonalizarGarcaPage() {
  return (
    <main>
      <PersonalizeJourney />
    </main>
  );
}

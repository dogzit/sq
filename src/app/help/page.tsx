import type { Metadata } from "next";
import Guide from "./Guide";

export const metadata: Metadata = {
  title: "Тусламж",
  description: "Quest, босс, баг, streak, газрын зураг, нууцлал: бүх асуултын богино хариулт.",
};

export default function HelpPage() {
  return <Guide />;
}

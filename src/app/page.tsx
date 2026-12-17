import { Playground } from "@/components/Playground";
import { tiers } from "@/lib/config";

export default function Home() {
  return (
    <>
      <h1 className="text-2xl font-bold">Playground</h1>
      <p className="mt-1 mb-6 text-muted">
        Easy questions go to a cheap model, hard ones to a strong model. Every answer comes with a receipt.
      </p>
      <Playground models={{ cheap: tiers.cheap.chain[0].model, strong: tiers.strong.chain[0].model }} />
    </>
  );
}

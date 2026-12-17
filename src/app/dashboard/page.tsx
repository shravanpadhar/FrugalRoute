import type { Metadata } from "next";
import Link from "next/link";
import { Dashboard } from "@/components/Dashboard";
import { evalResults, headline } from "@/lib/evalResults";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <>
      <h1 className="text-2xl font-bold">Dashboard</h1>
      <p className="mt-1 mb-4 text-muted">
        Live traffic from this demo. Costs are shadow costs: real token counts at published paid prices.
      </p>
      {evalResults && (
        <p className="mb-4">
          Offline benchmark:{" "}
          <Link href="/benchmark" className="underline">
            {headline(evalResults)}
          </Link>
        </p>
      )}
      <Dashboard />
    </>
  );
}

"use client";
import Shell from "@/components/Shell";
import { Card, Empty, Header, Stat } from "@/components/ui";
import { useCollection, useFeed } from "@/lib/api";

export default function Page() {
  const [leads] = useCollection("leads");
  const [facts] = useFeed("facts", 8000);
  return (
    <Shell>
      <Header title="Bot" />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Bot status" value="Not connected" />
        <Stat label="Approved facts for the bot" value={facts.filter((f) => f.status === "Approved").length} />
        <Stat label="Leads in the CRM" value={leads.length} />
      </div>
      <Card><h2 className="mb-3 text-sm font-medium">Conversations</h2><Empty text="No conversations yet." /></Card>
    </Shell>
  );
}

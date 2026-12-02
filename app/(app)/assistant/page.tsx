import { AssistantChat } from "@/components/ai/assistant-chat";
import { PageHeader } from "@/components/layout/page-header";
import { Panel, PanelHeader } from "@/components/shared/panel";
import { requireWorkspace } from "@/lib/auth/workspace";
import { isLlmConfigured } from "@/lib/ai/llm";
import { createClient } from "@/lib/supabase/server";

export default async function AssistantPage() {
  const workspace = await requireWorkspace();
  const supabase = await createClient();
  const { data: messages } = await supabase
    .from("assistant_messages")
    .select("role, content, created_at")
    .eq("organization_id", workspace.organization.id)
    .eq("user_id", workspace.userId)
    .order("created_at", { ascending: true })
    .limit(40);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Procurement assistant"
        description={`Org-scoped Q&A for ${workspace.organization.name}. Never invents other companies' data or auto-changes commitments.`}
      />
      <Panel>
        <PanelHeader
          title="Ask your workspace"
          description={
            isLlmConfigured()
              ? "LLM polish enabled via AI_API_KEY"
              : "Deterministic answers from live org facts (set AI_API_KEY for LLM polish)"
          }
        />
        <div className="p-4">
          <AssistantChat recent={messages ?? []} />
        </div>
      </Panel>
    </div>
  );
}

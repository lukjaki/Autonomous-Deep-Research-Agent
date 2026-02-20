import { ResearchAgentClient } from "@/components/research-agent-client";

export default function HomePage() {
  return (
    <main>
      <h1>Autonomous Deep Research Agent</h1>
      <p className="muted">
        Stateful research workflow with Planner, Executor, Critic, Writer, and Notifier nodes.
      </p>
      <ResearchAgentClient />
    </main>
  );
}

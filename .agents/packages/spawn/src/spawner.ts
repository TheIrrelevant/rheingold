/*
 * ---metadata---
 * type: library-source
 * @description: The spawner of @rheingold/spawn: applies the subagent protocol (child guard, model rules, child and resume prompts, persona check) on any Provider.
 * @layer: business
 * @depends: policy.ts, prompt.ts, provider.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: moved from index.ts so index.ts only re-exports (rheingold close-out C2, Profile C); earlier: Cursor provider removed: no pool fallback, no login; models report `included`
 */
import { assertNotChild, markSpawner, resolveModel } from "./policy.ts";
import { childPrompt, resumePrompt } from "./prompt.ts";
import type { AuthStatus, ModelInfo, Provider, RunOutcome } from "./provider.ts";

export interface SpawnInput {
  persona: string;
  task: string;
  model?: string;
  mode?: "agent" | "plan";
  allowPaid?: boolean;
  parentSession?: string;
}

export interface ResumeOptions {
  /** Overrides the model the child was spawned with. */
  model?: string;
  allowPaid?: boolean;
}

export interface Spawner {
  models(): Promise<Array<ModelInfo & { included: boolean }>>;
  status(): Promise<AuthStatus>;
  spawn(input: SpawnInput): Promise<RunOutcome & { persona: string }>;
  resume(agentId: string, message: string, options?: ResumeOptions): Promise<RunOutcome>;
}

async function requireLogin(provider: Provider): Promise<void> {
  if (!(await provider.status()).loggedIn) {
    throw new Error(`No credentials for ${provider.id}: set OPENROUTER_API_KEY in ~/.zshrc (check with spawn_status).`);
  }
}

/**
 * Wraps a provider with the subagent protocol. `workspace` is the root the child runs in;
 * `personaExists` rejects unknown personas before any spend.
 */
export function createSpawner(provider: Provider, workspace: string, personaExists: (id: string) => boolean): Spawner {
  // Model per child, so a resume continues on the model it was spawned with. Lost on restart: then the default applies.
  const childModels = new Map<string, string>();
  return {
    async models() {
      return (await provider.models()).map((model) => ({ ...model, included: provider.rules.isIncluded(model) }));
    },
    status: () => provider.status(),

    async spawn(input) {
      assertNotChild();
      if (!personaExists(input.persona)) {
        throw new Error(`Unknown persona: ${input.persona}`);
      }
      if (!input.task.trim()) {
        throw new Error("A task is required.");
      }
      await requireLogin(provider);
      const model = resolveModel(await provider.models(), input.model, provider.rules, input.allowPaid);
      markSpawner();
      const outcome = await provider.spawn({
        prompt: childPrompt({ ...input, startup: provider.startup, provider: provider.id, model: model.id }),
        persona: input.persona,
        modelId: model.id,
        mode: input.mode ?? "agent",
        cwd: workspace,
        name: `rheingold-${input.persona}`
      });
      childModels.set(outcome.agentId, model.id);
      return { ...outcome, persona: input.persona };
    },

    async resume(agentId, message, options = {}) {
      assertNotChild();
      if (!message.trim()) {
        throw new Error("A follow-up message is required.");
      }
      await requireLogin(provider);
      const model = resolveModel(await provider.models(), options.model ?? childModels.get(agentId), provider.rules, options.allowPaid);
      markSpawner();
      childModels.set(agentId, model.id);
      return provider.resume(agentId, resumePrompt(message), workspace, model.id);
    }
  };
}

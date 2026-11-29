/*
 * ---metadata---
 * type: app-source
 * @description: MCP tools of the ComfyUI plugin (ADR 0014): comfy_status, comfy_templates, comfy_generate (template owners only; the generate-gate hook needs "go generate"), comfy_job, comfy_cancel.
 * @layer: backend
 * @depends: features/comfy/logic.ts, kernel/tool-result.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (12f D3, from the public copy's comfy-tools.ts)
 */
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { jsonResult, type Paths } from "../../kernel/index.ts";
import { insideRoot, type ComfyPort } from "./logic.ts";

const reply = (body: unknown, isError = false) => ({ ...jsonResult(body), isError });

async function guarded(work: () => unknown) {
  try {
    return reply(await work());
  } catch (error) {
    return reply({ error: error instanceof Error ? error.message : String(error) }, true);
  }
}

export function registerComfyTools(server: McpServer, deps: { comfy: ComfyPort; paths: Paths; userName: string }): void {
  const { comfy, paths, userName: user } = deps;
  server.registerTool(
    "comfy_status",
    { description: "ComfyUI server health (version, GPU devices, VRAM), the queue, and whether the server address is configured. Read-only. Load the comfy use skill before any comfy_* call." },
    () => guarded(() => comfy.status())
  );
  server.registerTool(
    "comfy_templates",
    { description: "List the ComfyUI workflow templates: name, kind (image | video | 3d), owner personas, named inputs, required models. Examples are marked example: true." },
    () => guarded(() => comfy.templates())
  );
  server.registerTool(
    "comfy_generate",
    {
      description: `Queue one ComfyUI generation. Only in a turn where ${user}'s own message says "go generate"; the generate-gate hook denies it otherwise. Refused unless \`persona\` owns the template. Returns the job record (jobId); then poll comfy_job.`,
      inputSchema: {
        template: z.string().describe("Template name from comfy_templates."),
        params: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).describe("Named inputs from the template meta. Image inputs take a workspace image path (uploaded first) or a server-side name."),
        persona: z.string().describe("Persona id doing the generation; must be an owner in the template meta."),
        label: z.string().describe("Job label with a digit, such as p03-hero; outputs are saved as <label>-NN.<ext>."),
        destination: z.string().describe("Asset folder inside the workspace: the brand's content folder for the month, then assets/ (see the comfy use skill)."),
        cost: z.string().optional().describe("Cost note for the jobs log, such as \"local GPU, no charge\".")
      }
    },
    (input) => guarded(() => comfy.generate({ template: input.template, params: input.params, persona: input.persona, label: input.label, destDir: insideRoot(paths, input.destination), cost: input.cost }))
  );
  server.registerTool(
    "comfy_job",
    { description: "Status of a ComfyUI job. When it is done, downloads its outputs once into the job's destination folder and returns the paths. Without jobId: the 20 latest jobs.", inputSchema: { jobId: z.string().optional().describe("Job id from comfy_generate.") } },
    ({ jobId }) => guarded(() => comfy.job(jobId))
  );
  server.registerTool(
    "comfy_cancel",
    { description: "Cancel a ComfyUI job: removes it from the queue when pending, interrupts it when it is the running job.", inputSchema: { jobId: z.string().describe("Job id from comfy_generate.") } },
    ({ jobId }) => guarded(() => comfy.cancel(jobId))
  );
}

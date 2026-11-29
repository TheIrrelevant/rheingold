/*
 * ---metadata---
 * type: app-source
 * @description: Workflow templates: ComfyUI API-format JSON plus a <name>.meta.json sidecar (kind, owners, named inputs to node fields); load, list, render with param validation.
 * last-updated: 2026-11-26
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export type TemplateKind = "image" | "video" | "3d";
export type InputType = "string" | "integer" | "number" | "boolean" | "image";
export type ParamValue = string | number | boolean;

export interface TemplateInput {
  /** `<node id>.inputs.<field>`, such as `6.inputs.text`. */
  target: string;
  type: InputType;
  required?: boolean;
  description?: string;
}

export interface TemplateMeta {
  kind: TemplateKind;
  /** Persona ids allowed to generate with this template. */
  owners: string[];
  description?: string;
  /** True for shipped examples that need models or custom nodes on the server. */
  example?: boolean;
  /** Models and custom nodes the server needs. */
  requires?: string[];
  inputs: Record<string, TemplateInput>;
}

export interface Template {
  name: string;
  meta: TemplateMeta;
  workflow: Record<string, { inputs?: Record<string, unknown>; class_type?: string }>;
}

const NAME = /^[a-z0-9][a-z0-9-]*$/;
const KINDS = new Set(["image", "video", "3d"]);
const TYPES = new Set(["string", "integer", "number", "boolean", "image"]);

function parseTarget(target: string): { node: string; field: string } {
  const match = /^([^.]+)\.inputs\.([^.]+)$/.exec(target);
  if (!match) throw new Error(`target "${target}" must look like <node>.inputs.<field>`);
  return { node: match[1], field: match[2] };
}

/** Checks a meta against its workflow; throws with every problem found. */
export function validateMeta(name: string, meta: TemplateMeta, workflow: Template["workflow"]): void {
  const problems: string[] = [];
  if (!KINDS.has(meta?.kind)) problems.push(`kind must be image, video or 3d`);
  if (!Array.isArray(meta?.owners) || meta.owners.length === 0) problems.push("owners must list at least one persona id");
  for (const [param, input] of Object.entries(meta?.inputs ?? {})) {
    if (!TYPES.has(input?.type)) problems.push(`${param}: unknown type "${input?.type}"`);
    try {
      const { node, field } = parseTarget(input.target);
      if (!workflow[node]) problems.push(`${param}: node ${node} not in workflow`);
      else if (!(field in (workflow[node].inputs ?? {}))) problems.push(`${param}: node ${node} has no input ${field}`);
    } catch (error) {
      problems.push(`${param}: ${(error as Error).message}`);
    }
  }
  if (problems.length) throw new Error(`Template ${name}: ${problems.join("; ")}`);
}

/** Loads one template by name from `dir`. Names are lowercase letters, digits and hyphens. */
export function loadTemplate(dir: string, name: string): Template {
  if (!NAME.test(name)) throw new Error(`Invalid template name "${name}": use lowercase letters, digits and hyphens`);
  const flow = join(dir, `${name}.json`);
  const side = join(dir, `${name}.meta.json`);
  if (!existsSync(flow) || !existsSync(side)) throw new Error(`Template ${name} not found in ${dir} (needs ${name}.json and ${name}.meta.json)`);
  const workflow = JSON.parse(readFileSync(flow, "utf8")) as Template["workflow"];
  const meta = JSON.parse(readFileSync(side, "utf8")) as TemplateMeta;
  validateMeta(name, meta, workflow);
  return { name, meta, workflow };
}

/** Every valid template in `dir`; broken ones are reported in `errors`, not thrown. */
export function listTemplates(dir: string): { templates: Template[]; errors: string[] } {
  if (!existsSync(dir)) return { templates: [], errors: [`Workflow folder ${dir} does not exist`] };
  const templates: Template[] = [];
  const errors: string[] = [];
  for (const file of readdirSync(dir).sort()) {
    if (!file.endsWith(".meta.json")) continue;
    try {
      templates.push(loadTemplate(dir, file.slice(0, -".meta.json".length)));
    } catch (error) {
      errors.push((error as Error).message);
    }
  }
  return { templates, errors };
}

function coerce(param: string, input: TemplateInput, value: ParamValue): ParamValue {
  switch (input.type) {
    case "integer":
    case "number": {
      const n = typeof value === "number" ? value : Number(value);
      if (!Number.isFinite(n) || (input.type === "integer" && !Number.isInteger(n))) throw new Error(`${param} must be ${input.type === "integer" ? "an integer" : "a number"}`);
      return n;
    }
    case "boolean":
      if (typeof value === "boolean") return value;
      if (value === "true" || value === "false") return value === "true";
      throw new Error(`${param} must be true or false`);
    default:
      if (typeof value !== "string" || value.length === 0) throw new Error(`${param} must be a non-empty string`);
      return value;
  }
}

/**
 * Returns a patched copy of the workflow. Unknown params and missing required params are errors.
 * Image params must already hold the server-side name (see submit, which uploads local files first).
 */
export function render(template: Template, params: Record<string, ParamValue>): Template["workflow"] {
  const inputs = template.meta.inputs;
  const unknown = Object.keys(params).filter((key) => !(key in inputs));
  const missing = Object.entries(inputs).filter(([key, input]) => input.required !== false && params[key] === undefined).map(([key]) => key);
  const problems = [...unknown.map((key) => `unknown param "${key}"`), ...missing.map((key) => `missing param "${key}"`)];
  if (problems.length) throw new Error(`Template ${template.name}: ${problems.join(", ")}. Inputs: ${Object.keys(inputs).join(", ")}`);
  const workflow = structuredClone(template.workflow);
  for (const [param, value] of Object.entries(params)) {
    const { node, field } = parseTarget(inputs[param].target);
    (workflow[node].inputs ??= {})[field] = coerce(param, inputs[param], value);
  }
  return workflow;
}

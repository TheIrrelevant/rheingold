---
type: package-guide
description: Purpose, profile, public API, dependencies, file map, setup and test command of @rheingold/comfy.
profile: C
layer: external
kind: integration
last-updated: 2026-11-29
last-model: claude-opus-5-5 (example-engineer)
last-change: taken into the workspace from the public copy as Profile C (rheingold 12f D3, ADR 0014); earlier: create
---

# @rheingold/comfy

## Purpose

Connects the rheingold MCP to a ComfyUI server so the agency's owner personas (art director: images, video director: video, architectural designer: 3D assets and architectural visuals) can generate assets from fixed workflow templates. It queues API-format workflows, polls them, downloads finished outputs into a brand asset folder, and logs every job. Generation itself is gated by the user's explicit go (`src/hooks/generate-gate.ts` in the MCP) and the `comfy` use skill.

## Public API (`src/index.ts`)

- `ComfyClient(options)`: `health()` (GET /system_stats, never throws), `queueInfo()` (GET /queue), `upload(file)` (POST /upload/image), `queue(workflow, clientId?)` (POST /prompt -> prompt id), `status(promptId)` (GET /history/{id}, then GET /queue), `outputs(promptId)`, `download(output, destDir, name?)` (GET /view, never overwrites, stays inside destDir), `wait(promptId)`, `cancel(promptId)` (pending: POST /queue delete; running: POST /interrupt only when it is this job).
- `resolveConfig(options)`: `url`, `token`, `timeoutMs`, `workflowsDir`, `jobsLog`, relative to `root`.
- Templates: `loadTemplate(dir, name)`, `listTemplates(dir)`, `render(template, params)`, `validateMeta`.
- Job flow: `submit(client, { template, params, persona, label, destDir, root?, cost? })` (owner check, uploads workspace images, render, queue, log), `collect(client, jobId)` (status; when done downloads outputs once as `<label>-NN.<ext>`), `cancelJob(client, jobId)`, `assertOwner`.
- Job log: `readJobs`, `readJob`, `appendJob`, `updateJob`, `paramsHash`, `localTime`.
- `@rheingold/comfy/testing`: `startMockComfy(options)`, a local mock of the endpoints for tests.

## Config (env, explicit options win)

| Env | Default | Meaning |
|---|---|---|
| `RHEINGOLD_COMFY_URL` | `http://127.0.0.1:8188` | ComfyUI base URL |
| `RHEINGOLD_COMFY_TOKEN` | none | Sent as `Authorization: Bearer <token>`; for a reverse proxy in front of ComfyUI. Env only, never written to a file, log or error |
| `RHEINGOLD_COMFY_TIMEOUT_MS` | `30000` | Per request timeout |
| `RHEINGOLD_COMFY_WORKFLOWS` | `comfy/workflows` | Template folder, relative to the workspace root |
| `RHEINGOLD_COMFY_JOBS` | `comfy/jobs.jsonl` | Job log, relative to the workspace root |
| `RHEINGOLD_TZ` | system zone | IANA zone for job timestamps |

## Templates

A template is `<name>.json` (a ComfyUI workflow exported with "Save (API Format)") plus `<name>.meta.json`:

```json
{ "kind": "image", "owners": ["art-director"], "example": false, "requires": ["checkpoint ..."],
  "inputs": { "prompt": { "target": "6.inputs.text", "type": "string" },
              "seed": { "target": "3.inputs.seed", "type": "integer", "required": false } } }
```

`kind` is image, video or 3d. `owners` are persona ids; the generic ids `art-director`, `video-director` and `architectural-designer` are mapped by each workspace to its own persona ids. Input types: string, integer, number, boolean, image (a workspace image path is uploaded first; a name already on the server is passed through). Unknown and missing required params are errors. Names: lowercase letters, digits, hyphens.

`examples/workflows/` ships three EXAMPLES (`image-txt2img` SDXL, `video-img2vid` Stable Video Diffusion, `3d-img2mesh` Hunyuan3D v2). They need the listed models and nodes on the server; copy them into the workflow folder and adapt.

## Local setup (reference)

1. Run ComfyUI on the same machine (`python main.py`; the HTTP API is served on `127.0.0.1:8188` by default). Install the models the templates list.
2. No env needed: the default URL is local and no token is sent.
3. Copy `examples/workflows/*` to `<workspace>/comfy/workflows/` and adapt; check with the MCP tool `comfy_status`, then `comfy_templates`.
4. Jobs are logged in `<workspace>/comfy/jobs.jsonl` (gitignore it); outputs are downloaded into the destination given to `comfy_generate` (the brand's asset folder).

## Remote setup (GPU workstation over LAN or VPN)

1. Start ComfyUI on the workstation listening beyond localhost (`python main.py --listen 0.0.0.0 --port 8188`), reachable only on the LAN or VPN. ComfyUI has no auth of its own: put a reverse proxy with a bearer token in front if the network is not trusted.
2. Set `RHEINGOLD_COMFY_URL=http://<host>:8188` (and `RHEINGOLD_COMFY_TOKEN` for the proxy) in the host env, never in a file.
3. Workflows and the jobs log stay in the workspace; inputs are uploaded and outputs downloaded over HTTP. Check with `comfy_status`.

## Architecture

Profile C library (`.agents/architecture/RULE.md` 5) that is almost all adapter: it talks to a ComfyUI server over HTTP and to the disk (templates, job log, downloads). Only `src/outputs.ts` (history parsing) is pure business. The rheingold MCP reaches it only through `src/features/comfy/external.ts`; generation is gated by the `generate-gate` hook rule ("go generate", ADR 0014).

## Adapters

- `src/config.ts`
- `src/client.ts`
- `src/jobs.ts`
- `src/templates.ts`
- `src/submit.ts`
- `src/mock-server.ts`

## Dependencies

None beyond Node built-ins (`fetch`, `FormData`, `node:http` for the mock). Node >= 22.13 with `--experimental-strip-types`.

## File Map

- `src/config.ts` - config from options and env
- `src/client.ts` - ComfyClient over the HTTP API (polling)
- `src/outputs.ts` - history parsing: state, run time, error, output files by extension
- `src/templates.ts` - template load, list, validate, render
- `src/jobs.ts` - JSON lines job log
- `src/submit.ts` - job flow: submit, collect, cancel
- `src/index.ts` - public exports
- `src/mock-server.ts` - ComfyUI mock for tests
- `src/client.test.ts`, `src/templates.test.ts`, `src/submit.test.ts` - tests
- `examples/workflows/` - three example templates and `_metadata.yaml`

## Test

`npm test` in this folder (`node --experimental-strip-types --test src/*.test.ts`). No real network: all tests use the local mock. Response shapes follow the ComfyUI API and are verified against the mock only.

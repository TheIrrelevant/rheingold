/*
 * ---metadata---
 * type: app-source
 * @description: Which workspace files the file rules check: excluded folders, exempt file names, binary extensions and the Tools/ manifest exception. Pure: callers pass the relative path parts, base name and extension.
 * @layer: shared
 * @depends: none
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S2): moved from hooks/rules.ts isChecked, which keeps its signature and calls checkedParts
 */

export const EXCLUDED_DIRS = new Set([
  "node_modules", "dist", "build", ".git", ".next", ".cache", "coverage", "__pycache__", ".turbo", ".vercel"
]);

export const EXEMPT_FILES = new Set([
  "package.json", "package-lock.json", "pnpm-lock.yaml", "yarn.lock", "bun.lockb",
  "tsconfig.json", "tsconfig.app.json", "tsconfig.node.json",
  ".gitignore", ".env", ".env.local", ".env.example", "LICENSE", "index.html", "_metadata.yaml",
  "vite.config.ts", "eslint.config.js", "tailwind.config.ts", "postcss.config.js", "next.config.js", "next.config.mjs"
]);

export const BINARY_EXTS = new Set([
  "png", "jpg", "jpeg", "gif", "svg", "ico", "webp", "woff", "woff2", "ttf", "otf", "eot",
  "mp3", "mp4", "wav", "mov", "pdf", "zip", "tar", "gz", "lock", "map", "lockb", "psd", "glb", "gltf"
]);

function isToolManifest(parts: string[]): boolean {
  return (parts.length === 2 && parts[1] === "TOOLS.md") || (parts.length === 3 && parts[2] === "TOOL.md");
}

/**
 * True when the rules apply to a file inside the workspace, given its workspace-relative path parts, base name
 * and lower-case extension without the dot: not excluded, not exempt, not binary.
 */
export function checkedParts(parts: string[], base: string, ext: string): boolean {
  if (parts.some((part) => EXCLUDED_DIRS.has(part))) {
    return false;
  }
  // Tools/ holds third-party tools kept unmodified for upstream updates, plus their user data.
  // Only our own manifests stay checked: Tools/TOOLS.md and Tools/<tool>/TOOL.md.
  if (parts[0] === "Tools" && !isToolManifest(parts)) {
    return false;
  }
  return !EXEMPT_FILES.has(base) && !BINARY_EXTS.has(ext);
}

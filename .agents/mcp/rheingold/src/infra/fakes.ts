/*
 * ---metadata---
 * type: app-source
 * @description: In-memory fakes of the storage ports (Fs, TempStore) for unit tests of data code; the contract suites run on the fakes and the real adapters alike, so both keep the same behaviour.
 * @layer: infra
 * @depends: kernel/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: listDeep (pilot S5a); earlier: create (pilot S2)
 */
import type { Fs, TempArea, TempStore } from "../kernel/index.ts";

const parentOf = (path: string): string => path.split("/").slice(0, -1).join("/") || "/";

/** Posix-path in-memory file system: files and folders as two maps. */
export function memoryFs(seed: Record<string, string> = {}): Fs {
  const files = new Map<string, string>();
  const dirs = new Set<string>(["/"]);
  const mkdir = (path: string) => {
    let dir = path.replace(/\/+$/, "") || "/";
    while (!dirs.has(dir)) {
      dirs.add(dir);
      dir = parentOf(dir);
    }
  };
  const put = (path: string, text: string) => {
    if (!dirs.has(parentOf(path))) throw new Error(`ENOENT: no such directory ${parentOf(path)}`);
    files.set(path, text);
  };
  for (const [path, text] of Object.entries(seed)) {
    mkdir(parentOf(path));
    files.set(path, text);
  }
  return {
    exists: (path) => files.has(path) || dirs.has(path),
    read: (path) => files.get(path),
    write: put,
    append: (path, text) => put(path, (files.get(path) ?? "") + text),
    mkdir,
    list: (path) => {
      const prefix = path === "/" ? "/" : `${path}/`;
      const names = new Set<string>();
      for (const entry of [...files.keys(), ...dirs]) {
        if (entry !== path && entry.startsWith(prefix)) names.add(entry.slice(prefix.length).split("/")[0]);
      }
      return [...names].sort();
    },
    listDeep: (path) => {
      const prefix = path === "/" ? "/" : `${path}/`;
      return [...dirs, ...files.keys()].filter((entry) => entry !== path && entry.startsWith(prefix)).map((entry) => entry.slice(prefix.length)).sort();
    },
    stat: (path) => {
      if (files.has(path)) return { isFile: true, isDirectory: false, size: Buffer.byteLength(files.get(path) ?? ""), mtimeMs: 0 };
      return dirs.has(path) ? { isFile: false, isDirectory: true, size: 0, mtimeMs: 0 } : undefined;
    }
  };
}

export function memoryTempStore(): TempStore & { debugLines: string[]; debug: boolean } {
  const data = new Map<string, string>();
  const key = (area: TempArea, k: string) => `${area}:${k.replace(/[^A-Za-z0-9_-]/g, "_") || "unknown"}`;
  const store = {
    debug: false,
    debugLines: [] as string[],
    read: (area: TempArea, k: string) => data.get(key(area, k)),
    write: (area: TempArea, k: string, text: string) => {
      data.set(key(area, k), text);
    },
    append: (area: TempArea, k: string, text: string) => {
      data.set(key(area, k), (data.get(key(area, k)) ?? "") + text);
    },
    debugOn: () => store.debug,
    debugAppend: (line: string) => {
      store.debugLines.push(line);
    }
  };
  return store;
}

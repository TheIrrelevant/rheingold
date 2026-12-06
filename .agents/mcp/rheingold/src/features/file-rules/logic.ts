/*
 * ---metadata---
 * type: app-source
 * @description: File rules: a write may not add Turkish lines and must keep a metadata header (legacy files without one stay editable); the first read of a file with a header returns only the header; an Edit's result text. Pure over Paths, EditSnapshot and the FileText / SeenList ports.
 * @layer: business
 * @depends: kernel/ports.ts, kernel/checked-path.ts, kernel/file-checks.ts, kernel/types.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: blocked characters from Config instead of fixed Turkish (2026-11-30); earlier: create (pilot S7a): moved from hooks/checks.ts
 */
import { ALLOW, hasMetadata, isChecked, metadataPreview, newBlockedLines, type BlockedChars, type EditSnapshot, type Paths, type Verdict } from "../../kernel/index.ts";

/** Current text of a file: undefined when missing or unreadable. */
export interface FileText {
  read(path: string): string | undefined;
}

/** Files whose header was already shown in a session (metadata-first reading). */
export interface SeenList {
  has(session: string, path: string): boolean;
  add(session: string, path: string): void;
}

export interface FileRulesDeps {
  paths: Paths;
  snapshot: EditSnapshot;
  files: FileText;
  seen: SeenList;
  /** Characters a write may not add (Config.blockedChars); undefined blocks nothing. */
  blocked?: BlockedChars;
}

/** An unreadable file counts as missing here, as before. */
function beforeText(snapshot: EditSnapshot, path: string): string | undefined {
  try {
    return snapshot.before(path);
  } catch {
    return undefined;
  }
}

/**
 * Write check. `after` is the full file content once the write lands.
 * Metadata: required in the result unless the existing file already had none (legacy file).
 * Blocked characters (Config.blockedChars): blocks only lines the write adds, so legacy lines do not lock a file.
 */
export function checkWrite(deps: FileRulesDeps, root: string, path: string, after: string): Verdict {
  if (!isChecked(deps.paths, root, path)) {
    return ALLOW;
  }
  const before = beforeText(deps.snapshot, path);
  const added = newBlockedLines(deps.blocked, before ?? "", after);
  if (added.length > 0) {
    return {
      allow: false,
      reason: `${deps.blocked?.name} characters in ${path}. Files may not carry them; they stay in conversation. First line: ${added[0].trim().slice(0, 120)}`
    };
  }
  const required = hasMetadata(deps.paths, path, after);
  const legacy = before !== undefined && hasMetadata(deps.paths, path, before) === false;
  if (required === false && !legacy) {
    return {
      allow: false,
      reason: `Missing metadata header in ${path}. Add the header block (YAML frontmatter for .md, ---metadata--- comment block for code) in the first 20 lines.`
    };
  }
  return ALLOW;
}

/** Metadata-first reading: the first read of a file with a header is denied with the header; the next read passes. */
export function checkRead(deps: FileRulesDeps, root: string, path: string, session: string): Verdict {
  if (!isChecked(deps.paths, root, path)) {
    return ALLOW;
  }
  const content = deps.files.read(path);
  const preview = content === undefined ? undefined : metadataPreview(content);
  if (!preview) {
    return ALLOW;
  }
  if (deps.seen.has(session, path)) {
    return ALLOW;
  }
  deps.seen.add(session, path);
  return {
    allow: false,
    reason: `Metadata first for ${path}:\n${preview}\nIf you still need the content, read the same file again; it will pass.`
  };
}

/** The file text after an Edit, or undefined when the edit cannot apply. */
export function applyEdit(files: FileText, path: string, oldText: string, newText: string, all: boolean): string | undefined {
  const current = files.read(path);
  if (current === undefined || !current.includes(oldText)) {
    return undefined;
  }
  return all ? current.split(oldText).join(newText) : current.replace(oldText, () => newText);
}

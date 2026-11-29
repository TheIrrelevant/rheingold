/*
 * ---metadata---
 * type: app-source
 * @description: System ports of the rheingold kernel (draft section 8.1): Paths, Clock, Hash, Log, Fs, TempStore, Git, Calendar, Transcript, UsageSnapshot, Pinger. Methods follow today's call sites; adapters live in src/infra. Config joined in S4; SessionPort and EditSnapshot in S7a; HostDeps in S8b; Catalog joins in its own step.
 * @layer: shared
 * @depends: layout.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: SessionView.approvedPosts (12f D2); earlier: SessionView.generateApproved (12f D1); earlier: SessionView.archTouched (12d-4); earlier: SessionPort owner note (pilot S10b); earlier: HostDeps (pilot S8b); earlier: Config.exampleBrand (CP2 leak item 3); earlier: Config.personaNames (CP2 leak item 2); earlier: SessionView, SessionPort, EditSnapshot (pilot S7a); Config.defaultGuideline (pilot S5b); Fs.listDeep (pilot S5a); Config port (pilot S4); earlier: create (pilot S2)
 */
import type { Layout } from "./layout.ts";

/** Path operations and the two fixed roots; business code never imports node:path. */
export interface Paths {
  readonly root: string;
  readonly home: string;
  readonly sep: string;
  join(...parts: string[]): string;
  resolve(...parts: string[]): string;
  relative(from: string, to: string): string;
  dirname(path: string): string;
  basename(path: string, suffix?: string): string;
  /** Extension with the dot, as node:path returns it (`.ts`, or `` for none). */
  extname(path: string): string;
  isAbsolute(path: string): boolean;
}

/** The only source of "now". */
export interface Clock {
  now(): Date;
}

export interface Hash {
  /** Full lower-case hex sha1 of a text; callers slice the length they need. */
  sha1(text: string): string;
}

export interface Log {
  error(message: string): void;
}

export interface FileStat {
  isFile: boolean;
  isDirectory: boolean;
  size: number;
  mtimeMs: number;
}

/** Workspace file access (sync, as every caller today). Storage primitive: data, external, infra and entry only. */
export interface Fs {
  exists(path: string): boolean;
  /** UTF-8 text, or undefined when the file is missing or unreadable. */
  read(path: string): string | undefined;
  write(path: string, text: string): void;
  append(path: string, text: string): void;
  /** Creates the folder and its parents. */
  mkdir(path: string): void;
  /** Entry names of a folder (empty when it is missing). */
  list(path: string): string[];
  /** Every entry below a folder as relative paths, in node's recursive readdir order (empty when it is missing). */
  listDeep(path: string): string[];
  stat(path: string): FileStat | undefined;
}

/** Areas under the system temp folder (F9): `session` -> rheingold-session/<key>.json, `read` -> rheingold-read/<key>.txt. */
export type TempArea = "session" | "read";

/** Per-session runtime state that must survive between hook processes. Storage primitive. */
export interface TempStore {
  read(area: TempArea, key: string): string | undefined;
  write(area: TempArea, key: string, text: string): void;
  append(area: TempArea, key: string, text: string): void;
  /** Hook payload trace: on only while `<tmp>/rheingold-hook-debug` exists. */
  debugOn(): boolean;
  debugAppend(line: string): void;
}

export interface Git {
  /** `git -C <repo> <args>` stdout, or undefined when git fails. Not trimmed. */
  run(repo: string, args: string[]): string | undefined;
  /** Writes an executable hook script into `<repo>/.git/hooks/<name>`. */
  installHook(repo: string, name: string, body: string): void;
}

/** Bridge result as the native helper prints it (`ok`, `error`, `events`, sync counters). */
export type CalendarResult = Record<string, unknown>;

export interface Calendar {
  /** Events of every calendar from today 00:00 for `days` days. Never throws. */
  read(days: number): CalendarResult;
  /** Writes the items JSON into the named calendar (only rheingold:<id> events). Never throws. */
  sync(calendar: string, itemsJson: string): CalendarResult;
}

/** Host transcripts (JSONL). */
export interface Transcript {
  /** The last `bytes` of a transcript, or undefined when it is missing. */
  tail(path: string, bytes: number): string | undefined;
  /** The whole transcript, or undefined when it is missing. */
  text(path: string): string | undefined;
}

/** The usage snapshot the Claude statusline writes; parsing stays in business. */
export interface UsageSnapshot {
  read(): string | undefined;
}

/** Plays a sound category in the background; returns at once, never throws. */
export interface Pinger {
  play(category: string): void;
}

/** Per-session state (shape of hooks/session-gate.ts GateState, unchanged until S10b). */
export interface SessionView {
  persona?: string;
  firstPrompt?: string;
  /** Git repositories written to in this session. */
  touched?: string[];
  /** Session-end protocol started, how often Stop was blocked, and whether session_end passed. */
  ending?: boolean;
  stopBlocks?: number;
  ended?: boolean;
  /** A spawned child (persona marker in its prompt): the session-end protocol belongs to the parent. */
  child?: boolean;
  /** Profile lock opened by the user's "profile unlock" for the current turn only. */
  profileUnlocked?: boolean;
  /** Architecture approval opened by the user's "approve architecture" for the current turn only (ADR 0013). */
  archApproved?: boolean;
  /** .ts files written in Profile B packages since the last prompt; the next prompt gets their arch-check findings (ADR 0013, 12d-4). */
  archTouched?: string[];
  /** Generation opened by the user's "go generate" for the current turn only (ADR 0014). */
  generateApproved?: boolean;
  /** Content-band posts (normalized ids) the user approved with "approve P03" in the current turn (ADR 0014). */
  approvedPosts?: string[];
  /** Persona mode (agency, creative): the mode persona replaced `previousPersona` until the mode's off trigger. */
  mode?: string;
  previousPersona?: string;
  /** Claude sub-agents started and not yet stopped, for the spawn log. */
  pendingSpawns?: Array<{ type: string; model: string; task: string; before: string; at: number }>;
}


/** Session state, single owner features/session/store.ts (ADR 0007). `owner` names the writing feature and must match SESSION_OWNERS (kernel/session-owners.ts). */
export interface SessionPort {
  read(id: string): Readonly<SessionView>;
  patch<K extends keyof SessionView>(id: string, owner: string, key: K, value: SessionView[K]): void;
}

/** Text of a file before an edit lands: undefined when the file is missing; throws when it exists but cannot be read. */
export interface EditSnapshot {
  before(path: string): string | undefined;
}

/** What the Codex and Pi payload rewrites (src/hosts) need from outside; built once in hook.ts from infra. */
export interface HostDeps {
  paths: Paths;
  snapshot: EditSnapshot;
}

/** Environment flags of F8, read once by infra/config.ts (names unchanged). */
export interface ConfigFlags {
  /** RHEINGOLD_ADVISOR_MAX_CONTEXT when it is a positive number. */
  advisorMaxContext?: number;
  /** RHEINGOLD_NO_CALENDAR set. */
  noCalendar: boolean;
  /** RHEINGOLD_USAGE_FILE when set. */
  usageFile?: string;
  /** RHEINGOLD_CHILD set (spawned child). */
  child: boolean;
}

/** Workspace configuration: neutral defaults in infra/config.ts, personal values only in the workspace rheingold.config.json. */
export interface Config {
  layout: Layout;
  /** How prompts and hints name the user ("the user" by default). */
  userName: string;
  /** Preset name of characters blocked in files (for example "turkish"); undefined blocks nothing. */
  blockedChars?: string;
  /** Node binary for installed git hooks: RHEINGOLD_NODE, else the config `node`, else the running node. */
  node: string;
  /** Mode id -> persona id (for example agency -> the agency lead). */
  modes: Record<string, string>;
  /** Content band role -> persona ids. */
  band: Record<string, string[]>;
  /** Brand id agency_open names as its example ("<Platform>/<Brand>"). */
  exampleBrand: string;
  /** Guideline agency_open points to when a brand has none (brand name and workspace-relative path). */
  defaultGuideline?: { brand: string; path: string };
  /** Persona id -> the name prompts use for it (for example a short nickname); missing ids use the id. */
  personaNames: Record<string, string>;
  /** Advisor model name used in the budget note; undefined keeps the note neutral. */
  advisorName?: string;
  flags: ConfigFlags;
  /** Set when the config file is missing in a workspace that needs one, or broken; defaults are then in use. */
  warning?: string;
}

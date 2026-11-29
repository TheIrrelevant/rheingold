/*
 * ---metadata---
 * type: app-source
 * @description: Quote-aware shell tokenizer: splits a command line into simple command segments with their words and redirect targets; heredoc bodies become one placeholder word. Pure.
 * @layer: shared
 * @depends: none
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: moved verbatim from hooks/shell-words.ts (pilot S2), which re-exports it
 */

/** One simple command: its words (quotes removed) and the files its output redirects write to. */
export interface Segment {
  words: string[];
  redirects: string[];
}

/** Word that stands for a heredoc body; it carries the body's text when the caller wants to inspect it. */
export function heredocWord(body: string): string {
  return `<heredoc:${body}>`;
}

const HEREDOC = /<<-?[ \t]*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\1/g;

/** Replaces each heredoc operator with one quoted placeholder word and drops the body lines. */
export function stripHeredocs(command: string): string {
  const lines = command.split("\n");
  const out: string[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const ends: string[] = [];
    const bodies: string[][] = [];
    let line = lines[i].replace(HEREDOC, (match, _q, tag: string, at: number, all: string) => {
      if (all[at + 2] === "<" || all[at - 1] === "<") {
        return match; // `<<<` is a here-string, not a heredoc.
      }
      ends.push(tag);
      bodies.push([]);
      return `\u0000${ends.length - 1}\u0000`;
    });
    for (let h = 0; h < ends.length; h += 1) {
      while (i + 1 < lines.length && lines[i + 1].trim() !== ends[h]) {
        bodies[h].push(lines[(i += 1)]);
      }
      i += 1; // the terminator line
    }
    line = line.replace(/\u0000(\d+)\u0000/g, (_m, n: string) => ` '${heredocWord(bodies[Number(n)].join("\n")).replace(/'/g, "")}' `);
    out.push(line);
  }
  return out.join("\n");
}

/** Index after the `)` that closes the `$(` opening at `start` (the index of `$`). */
function closeParen(text: string, start: number): number {
  let depth = 0;
  for (let i = start + 1; i < text.length; i += 1) {
    if (text[i] === "(") depth += 1;
    else if (text[i] === ")" && (depth -= 1) === 0) return i + 1;
  }
  return text.length;
}

/** Splits a command line into segments on ; & | && || newlines, subshell brackets and command substitutions. */
export function shellSegments(command: string): Segment[] {
  const text = stripHeredocs(command);
  const result: Segment[] = [];
  let seg: Segment = { words: [], redirects: [] };
  let cur = "";
  let has = false;
  let toRedirect = false;
  let quote: "" | "'" | '"' = "";

  const endWord = () => {
    if (has) (toRedirect ? seg.redirects : seg.words).push(cur);
    if (has) toRedirect = false;
    cur = "";
    has = false;
  };
  const endSegment = () => {
    endWord();
    if (seg.words.length || seg.redirects.length) result.push(seg);
    seg = { words: [], redirects: [] };
    toRedirect = false;
  };
  /** Parses `>`, `>>`, `>|`, `>&N` at index i; returns the index after the operator. */
  const redirect = (i: number): number => {
    if (has && /^\d+$/.test(cur)) {
      cur = "";
      has = false; // a file descriptor number, not a word
    }
    endWord();
    let j = i + 1;
    if (text[j] === ">" || text[j] === "|") j += 1;
    if (text[j] === "&") {
      j += 1;
      if (/[\d-]/.test(text[j] ?? "")) {
        while (/[\d-]/.test(text[j] ?? "")) j += 1;
        return j; // duplicates a descriptor, writes no file
      }
    }
    toRedirect = true;
    return j;
  };

  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quote === "'") {
      if (c === "'") quote = "";
      else cur += c;
      continue;
    }
    if (quote === '"') {
      if (c === '"') quote = "";
      else if (c === "\\" && /["\\$`]/.test(text[i + 1] ?? "")) cur += text[(i += 1)];
      else if (c === "$" && text[i + 1] === "(") {
        const end = closeParen(text, i + 1);
        result.push(...shellSegments(text.slice(i + 2, end - 1)));
        i = end - 1;
      } else if (c === "`") {
        const end = text.indexOf("`", i + 1);
        const stop = end < 0 ? text.length : end;
        result.push(...shellSegments(text.slice(i + 1, stop)));
        i = stop;
      } else cur += c;
      continue;
    }
    if (c === "'" || c === '"') {
      quote = c;
      has = true;
    } else if (c === "\\") {
      if (text[i + 1] !== "\n") {
        cur += text[i + 1] ?? "";
        has = true;
      }
      i += 1;
    } else if (c === " " || c === "\t") {
      endWord();
    } else if (c === "#" && !has) {
      while (i + 1 < text.length && text[i + 1] !== "\n") i += 1;
    } else if (c === ">") {
      i = redirect(i) - 1;
    } else if (c === "&" && text[i + 1] === ">") {
      i = redirect(i + 1) - 1;
    } else if (c === "<") {
      endWord();
      while (text[i + 1] === "<") i += 1; // input redirect or here-string: the next word is read, not written
    } else if (c === "$" && text[i + 1] === "(") {
      endSegment();
      i += 1;
    } else if ("\n;&|()`".includes(c)) {
      endSegment();
    } else {
      cur += c;
      has = true;
    }
  }
  endSegment();
  return result;
}

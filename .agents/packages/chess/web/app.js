/*
 * ---metadata---
 * type: app-source
 * @description: Raul chess page logic: chessground board bound to the server state (polling), the user's moves, new game, resign, picture-in-picture.
 * @depends: /vendor/cg/chessground.js, server API
 * last-updated: 2026-11-03
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create
 */
import { Chessground } from "/vendor/cg/chessground.js";

const $ = (id) => document.getElementById(id);
const isPip = new URLSearchParams(location.search).has("pip");
if (isPip) document.body.classList.add("pip");

let last = null;
let busy = false;
const cg = Chessground($("board"), {
  coordinates: !isPip,
  animation: { duration: 220 },
  movable: { free: false, showDests: true, events: { after: onMove } },
  premovable: { enabled: false },
  drawable: { enabled: true },
});

async function api(path, body) {
  const r = await fetch(path, body === undefined ? {} : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error || r.status);
  return data;
}

function promotionFor(orig, dest) {
  const piece = cg.state.pieces.get(dest);
  if (piece?.role !== "pawn") return "";
  return dest[1] === "8" || dest[1] === "1" ? "q" : "";
}

async function onMove(orig, dest) {
  busy = true;
  try {
    render(await api("/api/move", { uci: orig + dest + promotionFor(orig, dest) }));
  } catch {
    last = null;
  } finally {
    busy = false;
  }
}

function movesHtml(san) {
  const out = [];
  for (let i = 0; i < san.length; i += 2) {
    out.push(`${i / 2 + 1}. <b>${san[i]}</b>${san[i + 1] ? " " + san[i + 1] : ""}`);
  }
  return (isPip ? out.slice(-2) : out).join("&nbsp; ");
}

function statusText(v) {
  if (v.result) {
    const won = (v.result === "1-0" && v.masterColor === "white") || (v.result === "0-1" && v.masterColor === "black");
    return v.result === "1/2-1/2" ? "Draw" : won ? "You won" : "Raul won";
  }
  return v.toMove === "master" ? (v.check ? "Check / your move" : "Your move") : "Raul thinks";
}

function render(v) {
  last = v;
  if (!v) {
    $("sub").textContent = "No game / start one below or ask Raul";
    $("status").textContent = "Waiting";
    cg.set({ fen: "start", movable: { color: undefined } });
    return;
  }
  const mine = v.toMove === "master";
  cg.set({
    fen: v.fen,
    orientation: v.masterColor,
    turnColor: v.turn,
    lastMove: v.lastMove ?? undefined,
    check: v.check ? v.turn : false,
    movable: { color: mine ? v.masterColor : undefined, dests: new Map(Object.entries(v.dests)) },
  });
  $("sub").textContent = `Elo ${v.elo} / you play ${v.masterColor}`;
  $("status").textContent = statusText(v);
  $("status").classList.toggle("raul", v.toMove === "raul");
  $("moves").innerHTML = movesHtml(v.san);
  $("say").textContent = v.comment ? `Raul: "${v.comment}"` : "";
}

async function poll() {
  if (!busy && !document.body.classList.contains("in-pip")) {
    try {
      const v = await api("/api/state");
      if (!last || !v || v.updatedAt !== last.updatedAt || v.comment !== last.comment) render(v);
    } catch {
      $("status").textContent = "Offline";
    }
  }
  setTimeout(poll, 700);
}

for (const b of document.querySelectorAll("[data-color]")) {
  b.addEventListener("click", async () => render(await api("/api/new", { color: b.dataset.color, elo: last?.elo ?? 3000 })));
}
$("resign").addEventListener("click", async () => last && !last.result && render(await api("/api/resign", {})));

$("pip").addEventListener("click", async () => {
  if (!("documentPictureInPicture" in window)) return alertless("Picture-in-picture needs Chrome 116+");
  const win = await window.documentPictureInPicture.requestWindow({ width: 320, height: 380 });
  win.document.body.style.cssText = "margin:0;background:#161515;overflow:hidden";
  const frame = win.document.createElement("iframe");
  frame.src = "/?pip=1";
  frame.style.cssText = "border:0;width:100vw;height:100vh;display:block";
  win.document.body.append(frame);
  document.body.classList.add("in-pip");
  win.addEventListener("pagehide", () => {
    document.body.classList.remove("in-pip");
    last = null;
  });
});

function alertless(text) {
  $("status").textContent = text;
}

poll();

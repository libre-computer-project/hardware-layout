/* Libre Computer Board Layout — where every part sits on the board.
 *
 * The viewer itself (drawing, copper, parts, holes, nets, hit-testing, the
 * sidebar and the keys) is js/pcb-viewer/pcb-viewer.js, VENDORED from the
 * board viewer of the PCB tools repository by tools/sync-viewer.py: edit it
 * there, never here (tools/check-site.py refuses a hand edit). What is this
 * site's own is below -- the lc-kit shell and its notices, the board list and
 * ?hidden=1, the board pages (<id>/index.html, tools/render.mjs) and their
 * links, the product links beside the picker, and the plain-HTML parts list.
 *
 * The data is what tools/gen-layout-data.py writes out of the ODB++ export:
 * data/<id>.json is the placement, and data/<id>.copper.json is the routing,
 * fetched the first time a copper layer is switched on and not before.
 */

"use strict";

import { boardNotice, mountShell, noteAsked, resolveBoard, setBoardLinks, showHiddenFlag, token } from "./lc-kit.js";
import { partsHtml } from "./parts.js";
import { startViewer } from "./pcb-viewer/pcb-viewer.js";

/* The site's root, from this module's own address: the home page is at the
   root, a board's own page (<id>/index.html, written by tools/render.mjs) one
   level down, and the data is fetched from the same place for both. */
const SITE = new URL("../", import.meta.url);
const dataUrl = (file) => new URL(`data/${file}`, SITE).href;

/* The board a board's own page is for (its body's data-board); null on the
   home page. */
const pageBoard = () => document.body?.dataset.board || null;

/* Pre-production and unreleased boards ship in the data but stay out of the
   picker until ?hidden=1 asks for them. The same vocabulary as the pinout
   site, plus `reference` for a silicon vendor's own design. */
const STATUS_LABEL = {
  preprod: "pre-production",
  unreleased: "unreleased",
  reference: "vendor reference design",
};

const params = new URLSearchParams(location.search);
const showHidden = ["1", "true", "yes"].includes((params.get("hidden") || "").toLowerCase());

/* Where another board is opened from here. On the home page that is the same
   page with ?board= (?hidden=1 kept). On a board's own page it is that board's
   own page, ../<id>/, with this address's other parameters (?embed=, ?theme=,
   ?hidden=) and without board/asked -- unless the board has no page (a hidden
   one: render.mjs writes pages only for the boards listed by default), which
   opens on the home page with ?board= as before. */
let boardIndex = [];
function boardHref(id) {
  if (!pageBoard()) return `?board=${encodeURIComponent(id)}${showHidden ? "&hidden=1" : ""}`;
  const row = boardIndex.find((b) => b.id === id);
  const paged = row && !row.hidden;
  const url = new URL(paged ? `../${encodeURIComponent(id)}/` : "../", location.href);
  url.search = location.search;
  url.searchParams.delete("board");
  url.searchParams.delete("asked");
  if (!paged) url.searchParams.set("board", id);
  return url.href;
}

startViewer({
  dataUrl,
  token,
  classes: { notice: "lc-notice", toggle: "lc-toggle", swatch: "lc-swatch",
             name: "lc-name", count: "lc-count" },
  mount: mountShell,
  statusLabel: (row) => STATUS_LABEL[row.status] || null,
  boardHref,

  visible(rows) {
    boardIndex = rows;
    return rows.filter((b) => showHidden || !b.hidden);
  },

  /* Say so, loudly, when the picker is showing boards nobody can buy yet. */
  listed(rows) {
    if (!showHidden) return;
    showHiddenFlag(rows.filter((b) => b.hidden).length,
      "?hidden=1 — pre-production, unreleased and reference designs are listed");
  },

  start(rows, visible, notice) {
    // the board asked for here, else the one the previous tool was asked for,
    // else the board this page is for
    const wanted = params.get("asked") || params.get("board") || pageBoard();
    const { id: found, how } = resolveBoard(wanted, visible.map((b) => b.id));
    const start = visible.find((b) => b.id === found) ||
                  visible.find((b) => b.id === "aml-a311d-cc") ||
                  visible[0];
    /* A query string cannot 404 — index.html exists, so ?board=<anything> is a
       200 on any host. Falling back silently would therefore show a DIFFERENT
       board's layout to someone who asked for a specific one, and a board view
       looks authoritative whichever board it is. Say so instead. */
    if (wanted && start && start.id !== wanted) {
      const existsButUnlisted = rows.some((b) => b.id === wanted);
      notice(boardNotice(wanted, start.name, how, existsButUnlisted));
    }
    if (start) noteAsked(wanted, start.id);
    return start;
  },

  /* On a board's own page, another board is its own page (boardHref). */
  pick(id) {
    if (pageBoard() && id !== pageBoard()) {
      location.assign(boardHref(id));
      return true;
    }
    noteAsked(null, null);  // a board picked here is the one asked for now
    return false;
  },

  shown(id, board) {
    /* The plain-HTML parts list follows the board shown. A board's own page
       already carries its board's list (tools/render.mjs drew it, from the
       same function), so it is redrawn only when another board is shown. */
    const partsText = document.getElementById("parts-text");
    if (partsText && id !== pageBoard()) partsText.innerHTML = partsHtml(board);
    setBoardLinks(id);

    const url = new URL(location.href);
    url.searchParams.set("board", id);
    if (showHidden) url.searchParams.set("hidden", "1");
    history.replaceState(null, "", url);
  },
});

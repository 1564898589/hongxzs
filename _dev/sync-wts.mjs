// 只同步世界生态批次指定的内联块到 index.html（严禁运行 build.mjs）
import fs from "node:fs";

const PAIRS = [
  { id: "world/wtime.js", src: "src/world/wtime.js", before: '<script data-build="world/archive.js">' },
  { id: "world/speech.js", src: "src/world/speech.js", before: '<script data-build="world/archive.js">' },
  { id: "world/gov.js", src: "src/world/gov.js", before: '<script data-build="world/archive.js">' },
  { id: "world/society.js", src: "src/world/society.js", before: '<script data-build="world/archive.js">' },
  { id: "world/econ.js", src: "src/world/econ.js", before: '<script data-build="world/archive.js">' },
  { id: "world/opinion.js", src: "src/world/opinion.js", before: '<script data-build="world/archive.js">' },
  { id: "world/seats.js", src: "src/world/seats.js", before: '<script data-build="world/archive.js">' },
  { id: "world/live.js", src: "src/world/live.js", before: '<script data-build="world/archive.js">' },
  { id: "world/weather.js", src: "src/world/weather.js", before: '<script data-build="world/archive.js">' },
  { id: "world/diplomacy.js", src: "src/world/diplomacy.js", before: '<script data-build="world/archive.js">' },
  { id: "world/culture.js", src: "src/world/culture.js", before: '<script data-build="world/archive.js">' },
  { id: "world/hub.js", src: "src/world/hub.js", before: '<script data-build="world/archive.js">' }
];

let s = fs.readFileSync("index.html", "utf8");
if (s.replace(/\r\n/g, "").includes("\n")) throw new Error("index.html 非纯 CRLF，中止");

function escRe(t) { return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

for (const p of PAIRS) {
  const body = fs.readFileSync(p.src, "utf8").replace(/\r\n/g, "\n").replace(/\n/g, "\r\n").replace(/^\uFEFF/, "").trim();
  const tag = `<script data-build="${p.id}">`;
  const block = tag + "\r\n" + body + "\r\n</script>";
  const re = new RegExp(escRe(tag) + "[\\s\\S]*?</script>");
  if (re.test(s)) {
    s = s.replace(re, block);
    console.log("replaced inline", p.id);
  } else {
    const anchor = s.indexOf(p.before);
    if (anchor < 0) throw new Error("anchor missing: " + p.before);
    s = s.slice(0, anchor) + block + "\r\n" + s.slice(anchor);
    console.log("inserted inline", p.id);
  }
}
fs.writeFileSync("index.html", s, "utf8");
// 校验纯 CRLF
const out = fs.readFileSync("index.html", "utf8");
if (out.replace(/\r\n/g, "").includes("\n")) throw new Error("写回后出现裸 LF");
console.log("sync-wts OK");

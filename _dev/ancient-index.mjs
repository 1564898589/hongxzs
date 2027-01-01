#!/usr/bin/env node
// 古风曲库索引工具：只为 assets/audio/ancient/ 里真实存在的音频建索引，不虚构文件。
//   node _dev/ancient-index.mjs            扫描目录 → 生成/更新 assets/audio/ancient/index.json（保留已填的标注，补新文件，去缺失文件）
//   node _dev/ancient-index.mjs --check    校验索引：id 唯一、文件都在、情绪/场景词合法
//   node _dev/ancient-index.mjs --list     列出当前索引
// 时长用 ffprobe 实测（没有 ffprobe 就留 0，游戏加载后也能在运行期读到）。
// 情绪、节奏、适用场景这些标注工具猜不出来：留空，由人按 _dev/古风音乐素材接入说明.md 填。
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(ROOT, "assets", "audio", "ancient");
const IDX = path.join(DIR, "index.json");
const AUDIO = /\.(mp3|ogg|wav|m4a|flac|aac|opus)$/i;
export const MOODS = ["menu", "daily", "official", "court", "scheme", "talk", "tense", "escalate", "rise", "fall", "parting", "death", "heavy", "grief", "memory", "history", "travel"];
export const PHASES = ["pre", "escalate", "heavy", "grief", "memory"];
export const TEMPOS = ["slow", "mid", "fast"];

function readIdx() { try { return JSON.parse(fs.readFileSync(IDX, "utf8")); } catch (e) { return null; } }
function hasFfprobe() { try { execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path.join(ROOT, "music", "shanhe.mp3")], { stdio: ["ignore", "pipe", "ignore"] }); return true; } catch (e) { return false; } }
function durOf(file) {
  try {
    const out = execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { stdio: ["ignore", "pipe", "ignore"], encoding: "utf8" });
    const d = parseFloat(String(out).trim());
    return isFinite(d) ? Math.round(d) : 0;
  } catch (e) { return 0; }
}
function build() {
  if (!fs.existsSync(DIR)) { console.error("ERROR 目录不存在：" + path.relative(ROOT, DIR) + "（把古风音乐放进去再运行）"); process.exit(1); }
  const files = fs.readdirSync(DIR).filter((f) => AUDIO.test(f)).sort();
  if (!files.length) { console.error("ERROR " + path.relative(ROOT, DIR) + " 里没有音频文件（mp3/ogg/wav/m4a/flac/aac/opus）"); process.exit(1); }
  const old = readIdx();
  const byId = {}, byFile = {};
  if (old && Array.isArray(old.tracks)) old.tracks.forEach((t) => { if (t && t.id) byId[t.id] = t; if (t && t.file) byFile[t.file] = t; });
  const ff = hasFfprobe();
  let added = 0, kept = 0, measured = 0;
  const tracks = files.map((f) => {
    const id0 = f.replace(/\.[^.]+$/, "");
    const prev = byFile[f] || byId[id0] || byId[f];
    const t = prev ? Object.assign({}, prev) : { id: id0, file: f, title: id0, dur: 0, mood: [], tempo: null, scenes: [], not: [], loop: "auto", gain: 1, fadeIn: 0, fadeOut: 0, phase: null, note: "" };
    if (prev) kept++; else added++;
    t.file = f; if (!t.id) t.id = id0;
    if (!t.title || t.title === id0) t.title = id0;
    if (ff && (!t.dur || !prev)) { const d = durOf(path.join(DIR, f)); if (d) { t.dur = d; measured++; } }
    if (!Array.isArray(t.mood)) t.mood = []; if (!Array.isArray(t.scenes)) t.scenes = []; if (!Array.isArray(t.not)) t.not = [];
    return t;
  });
  const out = { version: 1, generator: "_dev/ancient-index.mjs", updatedAt: new Date().toISOString().slice(0, 10), lingerMs: (old && old.lingerMs) || 150000, tracks };
  fs.writeFileSync(IDX, JSON.stringify(out, null, 2) + "\n", "utf8");
  const tagged = tracks.filter((t) => t.mood.length || t.scenes.length).length;
  console.log(`OK 索引已写入 ${path.relative(ROOT, IDX)}：共 ${tracks.length} 首（新增 ${added}，保留标注 ${kept}，ffprobe 实测时长 ${measured}${ff ? "" : "，未装 ffprobe，时长留 0"}）；已有情绪/场景标注 ${tagged} 首，待标注 ${tracks.length - tagged} 首`);
  if (tracks.length - tagged) console.log("下一步：按 _dev/古风音乐素材接入说明.md 填写每首的 mood（情绪）与可选的 scenes/not/tempo/loop/gain/fadeIn/phase，再运行 --check");
}
function check() {
  const j = readIdx();
  if (!j || !Array.isArray(j.tracks)) { console.error("FAIL 没有索引或格式不对：" + path.relative(ROOT, IDX)); process.exit(1); }
  const errs = [], seen = {};
  j.tracks.forEach((t) => {
    const tag = t.id || t.file || "?";
    if (!t.file) errs.push(tag + " 缺 file");
    else if (!fs.existsSync(path.join(DIR, t.file))) errs.push(tag + " 文件不存在：" + t.file);
    if (seen[t.id]) errs.push(tag + " id 重复"); seen[t.id] = 1;
    (t.mood || []).forEach((m) => { if (!MOODS.includes(m)) errs.push(tag + " 情绪词不合法：" + m); });
    (t.not || []).forEach((m) => { if (!MOODS.includes(m)) errs.push(tag + " 不适用词不合法：" + m); });
    if (t.tempo && !TEMPOS.includes(t.tempo)) errs.push(tag + " 节奏词不合法：" + t.tempo);
    if (t.phase && !PHASES.includes(t.phase)) errs.push(tag + " 阶段词不合法：" + t.phase);
    if (!["auto", "yes", "no"].includes(t.loop)) errs.push(tag + " loop 只能是 auto/yes/no");
    if (!(t.gain > 0 && t.gain <= 1.5)) errs.push(tag + " gain 应在 0～1.5");
  });
  if (errs.length) { console.error("FAIL 索引校验 " + errs.length + " 项"); errs.slice(0, 30).forEach((e) => console.error(" - " + e)); process.exit(1); }
  const untagged = j.tracks.filter((t) => !(t.mood || []).length && !(t.scenes || []).length);
  console.log(`OK 索引校验通过：${j.tracks.length} 首，已标注 ${j.tracks.length - untagged.length}，未标注 ${untagged.length}` + (untagged.length ? "（未标注的曲目不会被任何场景选中）" : ""));
}
function list() {
  const j = readIdx();
  if (!j || !Array.isArray(j.tracks)) { console.log("（没有索引）"); return; }
  j.tracks.forEach((t) => console.log(`  ${t.id.padEnd(22)} ${String(t.dur || 0).padStart(3)}s  [${(t.mood || []).join(",") || "未标注"}]${t.scenes && t.scenes.length ? " 绑定:" + t.scenes.join(",") : ""}  ${t.title || ""}`));
}
const a = process.argv.slice(2);
if (a.includes("--check")) check(); else if (a.includes("--list")) list(); else build();

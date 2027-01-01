#!/usr/bin/env node
// 古风曲库内嵌工具：把 assets/audio/ancient/index.json 与 9 首 mp3 打包进 index.html 的 BUILTIN（base64 字段 d）。
// 目的：古风音乐不依赖网络拉流，页面一打开就能播（线上 CDN 慢/断流时也能听）。
//   node _dev/ancient-embed.mjs          重新生成 index.html 里的 BUILTIN 内嵌数据
//   node _dev/ancient-embed.mjs --check  校验 index.html 的 BUILTIN 与 index.json / mp3 文件逐字节一致
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(ROOT, "assets", "audio", "ancient");
const IDX = path.join(DIR, "index.json");
const HTML = path.join(ROOT, "index.html");
const RE = /^(  var BUILTIN = )\{[^\r\n]*\};(\r?)$/m;

function readIdx() { return JSON.parse(fs.readFileSync(IDX, "utf8")); }
function sha(buf) { return crypto.createHash("sha256").update(buf).digest("hex"); }
function buildJson() {
  const j = readIdx();
  const tracks = j.tracks.map((t) => {
    const fp = path.join(DIR, t.file);
    if (!fs.existsSync(fp)) { console.error("FAIL 文件不存在：" + t.file); process.exit(1); }
    const b64 = fs.readFileSync(fp).toString("base64");
    return { id: t.id, file: t.file, title: t.title, dur: t.dur, mood: t.mood || [], tempo: t.tempo || null,
      loop: t.loop || "auto", gain: t.gain || 1, phase: t.phase || null, d: b64 };
  });
  return JSON.stringify({ version: 1, tracks });
}

const args = process.argv.slice(2);
if (args.includes("--check")) {
  const html = fs.readFileSync(HTML, "utf8");
  const m = RE.exec(html);
  if (!m) { console.error("FAIL index.html 里找不到 BUILTIN 行"); process.exit(1); }
  let b;
  try { b = JSON.parse(m[0].replace(/^  var BUILTIN = /, "").replace(/;\r?$/, "")); } catch (e) { console.error("FAIL BUILTIN 不是合法 JSON：" + e.message); process.exit(1); }
  const j = readIdx();
  const errs = [];
  if (!b.tracks || b.tracks.length !== j.tracks.length) errs.push(`曲目数不一致：BUILTIN ${b.tracks ? b.tracks.length : 0} / index.json ${j.tracks.length}`);
  j.tracks.forEach((t, i) => {
    const bt = (b.tracks || []).find((x) => x.id === t.id) || (b.tracks || [])[i];
    if (!bt) { errs.push("BUILTIN 缺曲目：" + t.id); return; }
    if (bt.file !== t.file) errs.push(`${t.id} file 不一致：${bt.file} / ${t.file}`);
    if (!bt.d) { errs.push(t.id + " 缺内嵌数据 d"); return; }
    const raw = Buffer.from(bt.d, "base64");
    const disk = fs.readFileSync(path.join(DIR, t.file));
    if (sha(raw) !== sha(disk)) errs.push(t.id + " 内嵌音频与磁盘文件不一致");
    if (raw.length !== disk.length) errs.push(t.id + " 内嵌音频长度不一致");
    // 响度校验：防止再次把静音片段嵌进游戏（1.1.3 曾出现 8 首 -91dB 静音）
    try {
      const p = spawnSync("ffmpeg", ["-hide_banner", "-i", path.join(DIR, t.file), "-af", "volumedetect", "-f", "null", "-"], { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
      const mm = (p.stderr || "").match(/mean_volume: ([-\d.]+) dB/);
      if (p.status === 0 && mm) {
        const mean = parseFloat(mm[1]);
        if (!(mean > -40)) errs.push(`${t.id} 音频近乎静音（mean_volume ${mean} dB）`);
      }
    } catch (e) { /* 没装 ffmpeg 时跳过响度项 */ }
  });
  if (errs.length) { console.error("FAIL 内嵌校验 " + errs.length + " 项"); errs.slice(0, 20).forEach((e) => console.error(" - " + e)); process.exit(1); }
  const kb = b.tracks.reduce((a, t) => a + Math.floor((t.d || "").length * 3 / 4), 0) / 1024;
  console.log(`OK 内嵌校验通过：${b.tracks.length} 首，内嵌音频共 ${kb.toFixed(0)}KB，与 index.json / 磁盘 mp3 一致`);
} else {
  const html = fs.readFileSync(HTML, "utf8");
  if (!RE.test(html)) { console.error("FAIL index.html 里找不到 BUILTIN 行"); process.exit(1); }
  const json = buildJson();
  const out = html.replace(RE, (mm, p1, p2) => p1 + json + ";" + p2);
  fs.writeFileSync(HTML, out, "utf8");
  const kb = Math.floor(json.length * 3 / 4 / 1024);
  console.log(`OK BUILTIN 已重建：${readIdx().tracks.length} 首，行内数据约 ${(json.length / 1024 / 1024).toFixed(2)}MB（音频约 ${kb}KB）`);
}

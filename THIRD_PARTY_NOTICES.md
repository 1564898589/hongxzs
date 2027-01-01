# 第三方资产与许可声明（THIRD_PARTY_NOTICES）

《红线之上》为完全原创的架空世界单机策略模拟游戏：国家、地区、人物、制度、历史与新闻均为虚构。
本项目**不联网、不收集玩家数据**（`index.html` 仅在启用古风曲库时读取同目录下的静态索引 `assets/audio/ancient/index.json`，无任何外部请求、统计或上报）。

随游戏分发或引用的第三方资产如下：

## 1. 字体
- **Noto Serif SC**（思源宋体简体），53 个 woff2 切片，位于 `assets/fonts/noto-serif-sc/`。
- 许可：**SIL Open Font License 1.1**，许可全文见 `assets/fonts/noto-serif-sc/OFL.txt`。允许商用、嵌入与再分发。

## 2. 配乐
- `music/*.mp3`（43 首在役 + 1 首历史兼容）：谱面编曲为项目原创，经 **GeneralUser GS SoundFont v1.47.1** 离线渲染。
- 音源作者：**S. Christian Collins**；许可：**GeneralUser GS License v2.0**（允许自由使用、修改、再分发与商业使用，须保留署名与许可声明）。
- 许可全文：`music/LICENSE-GeneralUser-GS.txt`；制作与署名说明：`music/CREDITS.md`。

## 2b. 古风曲库（玩家自备素材）
- `assets/audio/ancient/*.mp3`（9 首，`01_jianghu_yixiao.mp3` … `09_chuntingxue.mp3`，曲名见同目录 `index.json`）由玩家自行放入，**版权归各曲原作者与版权方所有**，不属于项目原创或 CC0 资产；本项目仅作本地播放，不主张任何权利。
- 1.1.2 / 1.1.3 为适配弱网与离线播放，把这 9 首剪辑为约 46 秒 / 约 20 秒的循环片段，并以 base64 形式内嵌进 `index.html`（`BUILTIN` 的 `d` 字段）；剪辑前的完整版音频保留在项目版本历史记录中。上述片段仍属原曲的衍生使用，权利归原作者与版权方。
- 曲目情绪与场景标注（`index.json` 的 `mood` / `gain` / `phase`）为按曲名与曲风初步归类，可按需调整。
- 若需公开分发或商用，请自行取得相应授权，或替换为可自由使用的素材。

## 3. 音效与环境音
- `assets/sfx/*.mp3`（骰子/扑克 20 个）：**Wyzowl SFX Kit**，**CC0 1.0 Universal**（公有领域），制作说明见 `assets/sfx/CREDITS.md`。
- `audio/sfx/*.wav`（87 个）与 `audio/env/*.mp3`（16 个）：CC0 1.0 公共领域拟音素材离线加工叠层，可商用、无需署名。

## 4. 美术与界面
- 场景图（`assets/scenes/`、`assets/world/` 等 177 条 `source:"aigen"` + 1 条 `source:"svg"`）、肖像（`portraits/` 273 张）、音乐封面、结局图、国旗与首都矢量图：均为项目原创（AI 辅助生成 + 矢量绘制），在场景库中登记为 `license:"project"`；登记与盘点见 `_dev/ART_ASSETS.md`、`_dev/视听审计/01_资源盘点与审计报告.md`。
- 未使用任何第三方版权照片、插画或商业字体。

## 5. 运行环境
- 纯前端单文件 `index.html`，无外部依赖、无 CDN、无后端服务；存档仅保存在玩家浏览器本地（localStorage + IndexedDB）。

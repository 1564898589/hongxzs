# 古风曲库目录

把古风音乐素材（mp3 / ogg / wav / m4a / flac / aac / opus）放在这个目录里，然后：

1. `node _dev/ancient-index.mjs` 生成/更新 `index.json`（只登记真实存在的文件，时长用 ffprobe 实测）
2. 在 `index.json` 里给每首填 `mood`（情绪标签），`node _dev/ancient-index.mjs --check` 校验
3. 刷新游戏，设置面板「曲库」→「古风沉浸」

完整说明（字段、情绪词表、剧情阶段）：`_dev/古风音乐素材接入说明.md`

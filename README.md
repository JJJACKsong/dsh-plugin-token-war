# dsh-plugin-token-war · Token War

**DeepSeek Harness 侧边栏全自动放置小游戏：循环任务产 Token、招募十家厂商模型军团、打穿名场面 Boss 与毕业里程碑，还能一键生成战报梗图卡。**

[![license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![dsh](https://img.shields.io/badge/dsh-%3E%3D0.2.0-4f8ef7.svg)](#开发与隐私)
[![npm](https://img.shields.io/npm/v/dsh-plugin-token-war.svg)](https://www.npmjs.com/package/dsh-plugin-token-war)

> A zero-maintenance idle mini-game for the DeepSeek Harness sidebar. Auto-run cyclic tasks, recruit 60 models across 10 vendors, battle meme Bosses, unlock 5 graduation milestones, and export a 2x share report card locally.

## 界面预览

| 主战场 | 战报梗图卡 | 紧凑窗口 |
|---|---|---|
| ![主界面](docs/screenshots/01-main-1000x672.png) | ![战报卡](docs/screenshots/12-share-card.png) | ![紧凑布局](docs/screenshots/05-compact-620x480.png) |

## 玩法与操作

- **全自动循环**：打开面板即自动运行 20 个循环任务产出 Token，自动招募与投资推进无限关卡（每 10 关出现 1 位带挑衅台词与击破奖励的 20 名场面 Boss）。
- **军团与构筑**：收录 10 家厂商 60 个型号，按厂商共享战场角色并激活 13 组同系「羁绊」与 30 组跨厂「连携」加成。
- **事件、里程碑与蒸馏**：本地随机触发 70 个 AI 圈热梗事件与气泡吐槽；「蒸馏」重置本代经济并累计永久权重，集齐 5 项毕业里程碑解锁额外算力加成与 20 个头衔。
- **一键战报卡与社区投稿**：点击顶部 `📸 战报` 或蒸馏页按钮即可本地生成 `@2x` PNG 军团战报梗图卡（支持随机换嘴替、复制剪贴板与下载）；欢迎通过 [GitHub Issue 模板](.github/ISSUE_TEMPLATE/meme-event.yml) 投喂新梗，采纳后图鉴永久署名 `@你的ID`。
- **离线补算与会话提醒**：面板隐藏即停表，回来按同规则补算（最多 30 天）；Agent 待批或完成时顶部弹出返回提醒。

| 操作 | 说明 |
|---|---|
| 任务 / 训练倍率 | 右侧或窄屏底部 Tab 点击 `×1 / ×10 / MAX` |
| 面板切换 | `蒸馏` / `模型` / `羁绊` / `连携`（窄屏含 `任务`）与事件图鉴抽屉 |
| 战报卡 / 互动 / 暂停 | 点击 `📸 战报` 预览晒图；点击角色触发吐槽；顶部切换暂停与 `6/12/24 FPS` |

## 安装

**从 npm 安装：**

```bash
dsh plugin --profile <profile> add dsh-plugin-token-war
```

也可从本地目录安装，或直接用浏览器打开仓库内自包含的 `index.html`：

```bash
dsh plugin --profile <profile> add /path/to/dsh-plugin-token-war
```

## 开发与隐私

- **纯本地与存档**：零网络请求、不调用外部模型 API，不读写会话或工作区；存档带自动备份与多标签页防冲突锁，写入 `localStorage`（`dshtoken-war.save.v1`、`dshtoken-war.prefs.v1`）。
- **测试**：运行 `npm test` 执行全量单测；修改 `lib/` 或 `data/` 后可运行 `npm run verify` 重建并校验素材。
- **许可**：代码采用 [MIT](LICENSE) © 2026 JJJACKsong；角色素材与商标说明详见 [NOTICE](NOTICE)。

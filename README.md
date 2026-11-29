# dsh-plugin-token-war · Token War

**DeepSeek Harness 侧边栏全自动放置小游戏：循环任务产 Token、招募十家厂商模型军团并触发羁绊与蒸馏，打开即跑、切走补算。**

[![license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![dsh](https://img.shields.io/badge/dsh-%3E%3D0.2.0-4f8ef7.svg)](#开发与隐私)
[![npm](https://img.shields.io/npm/v/dsh-plugin-token-war.svg)](https://www.npmjs.com/package/dsh-plugin-token-war)

> A zero-maintenance idle mini-game for the DeepSeek Harness sidebar. Auto-run cyclic tasks, recruit 60 models across 10 vendors, activate bonds and cross-vendor combos, and catch up offline without interrupting your session.

## 界面预览

| 主战场 | 厂商模型库 | 紧凑窗口 |
|---|---|---|
| ![主界面](docs/screenshots/01-main-1000x672.png) | ![模型页](docs/screenshots/10-models.png) | ![紧凑布局](docs/screenshots/05-compact-620x480.png) |

## 玩法与操作

- **全自动循环**：打开面板即自动运行 20 个循环任务产出 Token，自动招募与投资推进无限关卡（每 10 关出现 Boss）。
- **军团与构筑**：收录 10 家厂商 60 个型号，按厂商共享战场角色并激活 13 组同系「羁绊」与 26 组跨厂「连携」加成。
- **厂商事件与蒸馏**：本地随机触发 53 个行业梗事件与气泡吐槽；达到条件可手动或自动「蒸馏」换取永久权重与头衔。
- **离线补算与会话提醒**：面板隐藏即停表，回来按同规则补算（最多 30 天）；Agent 待批或完成时顶部弹出返回提醒。

| 操作 | 说明 |
|---|---|
| 任务 / 训练倍率 | 右侧或窄屏底部 Tab 点击 `×1 / ×10 / MAX` |
| 面板切换 | `蒸馏` / `模型` / `羁绊` / `连携`（窄屏含 `任务`）与事件图鉴抽屉 |
| 角色互动 / 暂停 | 点击战场角色触发日常吐槽；顶部按钮切换暂停与 `6/12/24 FPS` |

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

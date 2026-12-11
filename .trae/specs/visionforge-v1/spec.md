# VisionForge · 造影工坊 — 规范文档

**版本**: v1.0 (2026-12-10)
**代码库**: `EcomGen` → 重命名为 `VisionForge`
**参考项目**: EcomGen (本地运行中) + MxPage (GitHub v0.4.1)

---

## 1. 问题

电商卖家需要一套专业级 AI 生图工作台：上传一张商品原图，经过 AI 规划、Prompt 校对、风格预检，最终一键产出整套电商头图和详情页。现有 EcomGen 工作流过短（三步），缺少 Prompt 统一确认、风格预检、逐分镜状态机和详情长图导出。

## 2. 用户与目标

**用户**: 电商运营、跨境卖家、自部署团队、个人开发者

**产品名称**: VisionForge · 造影工坊

**核心目标**:
- 六步工作流（SETUP → PRODUCTIFY → STORYBOARD → STYLE_SHOT → PROMPT_REVIEW → GENERATE → DELIVER）
- 风格样图预检（Style Shot Precheck）——生整套前先出 1 HERO + 1 DETAIL 确认风格
- 统一 Prompt 确认页——所有分镜 compiledPrompt 在一个页面展开、可批量编辑
- 逐分镜状态机——每张分镜独立状态（QUEUED/RUNNING/SUCCEEDED/FAILED/UNCERTAIN），失败独立重试
- 详情长图拼接 + 手机样机预览 + ZIP 分图下载
- 原生 Android APP 支持远程监控 + 风格确认 + 结果画廊

## 3. 非目标

- 商业计费/用户系统（个人使用，无多租户）
- 图片翻译（已有 MxPage 独立能力，不在本次）
- 小红书图文排版（不在本次）
- 云端部署（本次只做本地运行 + 原生 APP）

## 4. 六步工作流状态机

```
┌─────────┐  上传商品图/选模型
│  SETUP  │────────────────────┐
└────┬────┘                     │
     ▼                          ▼ 可跳过（用户手动填事实）
┌──────────────┐          ┌──────────────┐
│  PRODUCTIFY   │          │  SKIP         │
│  AI 反推事实  │          │  (手动模式)    │
└────┬─────────┘          └────┬─────────┘
     └──────────┬───────────────┘
                ▼
     ┌────────────────┐
     │  STORYBOARD     │  Pi Agent 规划分镜
     │  标注角色       │  HERO/DETAIL/SCENE
     └────┬───────────┘
          ▼
     ┌────────────────┐
     │  STYLE_SHOT     │  🔥 先出 2 张（1 HERO + 1 DETAIL）
     │  PRECHECK       │     用户确认风格 OK → 一键生成整套
     └────┬───────────┘
          ▼
     ┌────────────────┐
     │  PROMPT_REVIEW  │  🔥🔥 所有分镜 compiledPrompt
     │  统一确认        │     一个页面展开、可批量编辑、统一确认
     └────┬───────────┘
          ▼
     ┌───────────┐
     │  GENERATE │  派发整套生图（逐分镜独立状态）
     └────┬──────┘
          ▼
     ┌───────────┐
     │  DELIVER  │  手机样机预览 + ZIP + 详情长图
     └───────────┘
```

## 5. 功能需求

### 5.1 Phase 1 — 桌面版六步工作流骨架 + 统一 Prompt 确认页

| AC# | 验收标准 | 类型 |
|---|---|---|
| AC-1.1 | 项目重命名为 VisionForge，所有 @ecomgen/* 包名、品牌、标题同步更新 | rule |
| AC-1.2 | Workbench 顶栏 StageBar 从 3 步扩展为 **7 步**：配置 → 反推 → 分镜 → 风格预检 → Prompt 校对 → 生图 → 交付 | rule |
| AC-1.3 | PRODUCTIFY 步骤：新建 PLAN 任务（type=PRODUCTIFY），调用推理模型反推商品卖点/规格/目标用户 | rule |
| AC-1.4 | STYLE_SHOT 步骤：自动派 2 个 GENERATE 任务（HERO + DETAIL 各 1 张、低质量预览、快速超时） | rule |
| AC-1.5 | PROMPT_REVIEW 步骤页面：所有分镜的 compiledPrompt 在一个页面展开显示，每行可编辑，底部"统一确认并生图"按钮 | rule |
| AC-1.6 | PROMPT_REVIEW 页面支持批量替换/追加（正则或包含替换），改动实时保存到分镜 | rule |
| AC-1.7 | Generate 派发逻辑：只派发 PROMPT_REVIEW 状态为 CONFIRMED 的分镜，未确认的跳过 | rule |

### 5.2 Phase 2 — 逐分镜状态机 + 风格预检 + 长图拼接 + 手机样机

| AC# | 验收标准 | 类型 |
|---|---|---|
| AC-2.1 | 分镜 item 新增独立状态枚举：PENDING / STYLE_CHECKED / PROMPT_CONFIRMED / QUEUED / RUNNING / SUCCEEDED / FAILED / UNCERTAIN | rule |
| AC-2.2 | 每张分镜独立的重试按钮，不影响其他已完成分镜 | rule |
| AC-2.3 | 不确定请求（超时/返回不明）标记为 UNCERTAIN，不自动重试，需用户手动确认 | rule |
| AC-2.4 | 风格预检结果页：2 张 style shot 并排展示，用户点"风格 OK"→ 自动进入 PROMPT_REVIEW | rule |
| AC-2.5 | 详情长图拼接：按 HERO → DETAIL → USAGE 角色排序，自动拼成一张长图，支持间距/背景色参数 | rule |
| AC-2.6 | 手机样机预览：结果页可切换手机样机视图（iPhone/Android 可选），生成图自动套入样机屏幕 | rule |
| AC-2.7 | ZIP 分图下载 + 详情长图单张下载 | rule |

### 5.3 Phase 3 — 原生 Android APP

| AC# | 验收标准 | 类型 |
|---|---|---|
| AC-3.1 | Android APP 源码（React Native + Expo），通过 APK 可安装到手机 | rule |
| AC-3.2 | APP 连接远程 VisionForge API（需配置 API URL + 可选密钥） | rule |
| AC-3.3 | 任务监控：实时查看所有项目的生图进度（轮询或 SSE 推送） | rule |
| AC-3.4 | 风格确认：Style Shot 推到 APP → 用户点 OK/重来 → 电脑端继续工作流 | rule |
| AC-3.5 | 结果画廊：按角色分组查看生成图，支持放大/保存到手机相册 | rule |
| AC-3.6 | APK 构建脚本：`pnpm build:apk` 产出可安装 APK | rule |

## 6. 技术约束

- **后端**: Fastify + SQLite (better-sqlite3) + BullMQ/Redis，沿用现有 EcomGen 架构
- **前端桌面**: React + Vite + Ant Design + React Router，升级现有 apps/web
- **APP**: React Native + Expo（Android 优先）
- **生图 Provider**: 支持 OpenAI-compatible（中转站）/ Gemini/fal.ai，沿用现有多 Provider 适配
- **推理模型**: 沿用现有 Pi Agent + reasoning model adapter
- **契约**: 所有跨应用类型在 packages/contracts 用 TypeBox 单源维护
- **Windows 本地运行**: 所有开发/部署脚本兼容 Windows PowerShell 5

## 7. 依赖与假设

- 用户已有 Node.js 22+、pnpm 11+、Redis 6.2+、Android Studio（仅 Phase 3 需要）
- 中转站（llm.lyzm.xyz）+ 推理模型（192.168.3.207:8080）继续可用
- Windows 开发环境下 Redis 可用（系统服务）

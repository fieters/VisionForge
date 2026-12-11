# VisionForge v1 — 实施计划

**状态**: 实施中（Phase 1）
**规范**: `.trae/specs/visionforge-v1/spec.md`

---

## Phase 1: 重命名 + 六步工作流 + 统一 Prompt 确认页

### Task 1.1: 项目重命名 EcomGen → VisionForge

| 属性 | 旧值 | 新值 |
|---|---|---|
| 根 package.json name | ecomgen | visionforge |
| @ecomgen/* 包名 | @ecomgen/core, @ecomgen/api... | @visionforge/core, @visionforge/api... |
| 品牌/标题 | EcomGen | VisionForge |
| 中文标题 | — | 造影工坊 |

**影响文件**（全量替换）:
- `pnpm-workspace.yaml` — packages 路径
- 所有 `package.json` — name, dependencies, devDependencies
- `apps/web/index.html` — title
- `apps/web/src/app/App.tsx` — 品牌文案
- `apps/web/src/components/AppTopbar.tsx` — logo 文案
- 所有 TypeScript import 路径中 `@ecomgen/` → `@visionforge/`
- `.env.example` — 注释中的项目名
- Docker 相关

**Strategy**: 用 PowerShell `-replace` 批量替换所有 `.ts`, `.tsx`, `.json`, `.yaml`, `.yml`, `.md` 中的 `@ecomgen` → `@visionforge` 和 `EcomGen` → `VisionForge`，然后手动修正品牌文案。

---

### Task 1.2: 六步工作流骨架 — StageBar + WorkbenchPage 改造

**ACs**: AC-1.2

**改动**:
1. `packages/contracts/src/enums.ts` — 新增 WorkbenchStage 枚举：`SETUP, PRODUCTIFY, STORYBOARD, STYLE_SHOT, PROMPT_REVIEW, GENERATE, DELIVER`
2. `apps/web/src/lib/stages.ts` — 升级 `parseView` 和 `deriveView` 到七阶段
3. `apps/web/src/components/StageBar.tsx` — Stage 数量从 3 → 7
4. `apps/web/src/features/workbench/WorkbenchPage.tsx` — 增加 PRODUCTIFY/STYLE_SHOT/PROMPT_REVIEW 三个新视图分支
5. `apps/web/src/features/workbench/ProductifyStage.tsx` — 🆕 AI 反推事实页面
6. `apps/web/src/features/workbench/StyleShotStage.tsx` — 🆕 风格样图预检页面
7. `apps/web/src/features/workbench/PromptReviewStage.tsx` — 🆕 统一 Prompt 确认页面（最核心）

---

### Task 1.3: Worker 新增 PRODUCTIFY 任务 + STYLE_SHOT 任务

**ACs**: AC-1.3, AC-1.4

**改动**:
1. `packages/contracts/src/enums.ts` — JobType 新增 `PRODUCTIFY`, `STYLE_SHOT`
2. `apps/worker/src/worker.ts` — BullMQ 处理器分发新增两种任务类型
3. `apps/worker/src/job-productify.ts` — 🆕 反推商品事实（卖点/规格/目标用户）
4. `apps/worker/src/job-style-shot.ts` — 🆕 风格样图快速生图（低质量、超时 90s）
5. `apps/api/src/routes/jobs.ts` — 新增 POST /api/v1/jobs/productify, POST /api/v1/jobs/style-shot

---

### Task 1.4: PromptReview 页面 — 统一展开、可编辑、批量替换

**ACs**: AC-1.5, AC-1.6

**改动**:
1. `apps/web/src/features/workbench/PromptReviewStage.tsx` — 核心页面：所有分镜的 compiledPrompt 在卡片列表中展示，每行 Ant Input.TextArea 可编辑，底部工具栏：
   - 「正则批量替换」对话框
   - 「只替换包含 X 的」对话框
   - 「统一确认并生图」按钮（派发所有 CONFIRMED 分镜的 GENERATE 任务）
2. `packages/contracts/src/storyboard-schemas.ts` — storyboard item 新增 `promptConfirmedAt`, `promptRevision` 字段
3. `apps/api/src/routes/storyboard.ts` — 新增 PATCH /api/v1/storyboard/items/:id/prompt 和 POST /api/v1/storyboard/batch-confirm

---

### Task 1.5: 逐分镜派发逻辑

**ACs**: AC-1.7

**改动**:
1. `apps/worker/src/job-generation.ts` — 只派发 promptConfirmedAt 非空的分镜；未确认跳过
2. `apps/web/src/features/workbench/WorkbenchPage.tsx` — GENERATE 步骤开始时弹确认："将派发 N 张已确认的分镜，M 张未确认的跳过。继续？"

---

### Task 1.6: Phase 1 验证

- 全量 `pnpm build && pnpm test` 通过
- 启动 dev:api + dev:worker + dev:web，浏览器走一遍完整的 SETUP → PRODUCTIFY → STORYBOARD → STYLE_SHOT → PROMPT_REVIEW → GENERATE → DELIVER 流程
- 所有新 API 端点可用

---

## Phase 2: 逐分镜状态机 + 长图拼接 + 手机样机（待实施）

### Task 2.1: 分镜独立状态枚举 + UI 展示

### Task 2.2: 逐分镜独立重试按钮

### Task 2.3: UNCERTAIN 不确定请求处理

### Task 2.4: 风格预检结果 OK → PROMPT_REVIEW 自动跳转

### Task 2.5: 详情长图拼接 Worker 任务

### Task 2.6: 结果页手机样机预览

### Task 2.7: ZIP + 长图下载导出

---

## Phase 3: 原生 Android APP（待实施）

### Task 3.1: React Native Expo 项目脚手架

### Task 3.2: 远程 API 网关 + 认证

### Task 3.3: 任务监控 + SSE 推送

### Task 3.4: 风格确认交互（手机 → 电脑触发继续）

### Task 3.5: 结果画廊 + 相册保存

### Task 3.6: APK 构建脚本 + 产出 APK

---

## 交付策略

Phase 1 完成 → 给你一个能跑完整六步工作流的桌面版 VisionForge
Phase 2 完成 → 给你逐分镜状态机 + 长图 + 样机
Phase 3 完成 → 给你一个 APK，可安装到 Android 手机

import type { ProjectDetail } from "../api/adapters/projectDetail";

/** VisionForge V1 六步工作流视图序列。 */
export const VIEWS = ["setup", "productify", "storyboard", "style-shot", "prompt-review", "results"] as const;

export type WorkbenchView = (typeof VIEWS)[number];

export const VIEW_META: Record<WorkbenchView, { label: string; index: number }> = {
  setup: { label: "配置", index: 0 },
  productify: { label: "反推", index: 1 },
  storyboard: { label: "分镜", index: 2 },
  "style-shot": { label: "风格预检", index: 3 },
  "prompt-review": { label: "Prompt 校对", index: 4 },
  results: { label: "生图交付", index: 5 },
};

export function isView(value: string | null | undefined): value is WorkbenchView {
  return typeof value === "string" && (VIEWS as readonly string[]).includes(value);
}

export function parseView(value: string | null | undefined, fallback: WorkbenchView): WorkbenchView {
  if (isView(value)) return value;
  if (value === "assets" || value === "plan") return "setup";
  if (value === "generate" || value === "review" || value === "export" || value === "deliver") return "results";
  return fallback;
}

/**
 * VisionForge V1 自动阶段推进。
 * 按数据存在性保守判断：有 outputs → results，有 storyboard → style-shot，有 assets → setup。
 * Productify 是可选路径，永远不会自动跳到 productify（用户点"开始 AI 反推"才进入）。
 */
export function deriveView(detail: ProjectDetail): WorkbenchView {
  const generating = detail.jobs.some(
    (job) => job.type === "GENERATE" && (job.status === "QUEUED" || job.status === "RUNNING"),
  );
  if (detail.outputs.length > 0 || generating) return "results";
  // 已经确认了分镜 → 进入 style-shot（VisionForge 新流程）
  if (detail.storyboard?.status === "CONFIRMED" || detail.items.length > 0) return "style-shot";
  // 有 assets 但没 storyboard → 还在配置阶段，等待生成分镜
  if (detail.assets.length > 0) return "setup";
  return "setup";
}

/**
 * StageBar 完成态标记。
 * 每步独立判断，避免 storyboard 一存在就把后续所有步骤都勾上。
 */
export function completedViews(detail: ProjectDetail): ReadonlySet<WorkbenchView> {
  const done = new Set<WorkbenchView>();
  const verifiedFacts = detail.verifiedFacts ?? [];
  const prohibitedClaims = detail.prohibitedClaims ?? [];
  const styleShotJobs = detail.jobs.filter(
    (job) => job.type === "GENERATE"
      && job.status === "SUCCEEDED"
      && (job.input as Record<string, unknown> | undefined)?.styleShot === true,
  );
  const fullGenerateJobs = detail.jobs.filter(
    (job) => job.type === "GENERATE"
      && job.status === "SUCCEEDED"
      && (job.input as Record<string, unknown> | undefined)?.styleShot !== true,
  );

  if (detail.assets.length > 0) done.add("setup");
  if (verifiedFacts.length > 0 || prohibitedClaims.length > 0) done.add("productify");
  if (detail.storyboard !== null || detail.items.length > 0) done.add("storyboard");
  if (styleShotJobs.length >= 2 || styleShotJobs.some((j) => j.storyboardItemId)) done.add("style-shot");
  if (detail.storyboard?.status === "CONFIRMED") done.add("prompt-review");
  if (fullGenerateJobs.length > 0 || detail.outputs.length > 0) done.add("results");
  return done;
}

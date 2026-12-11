import { Button, Spin, Typography } from "antd";
import { CheckCircle, Image as ImageIcon } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import type { ProjectDetail } from "../../api/adapters/projectDetail";
import { api } from "../../api/client";
import styles from "../workbench/workbench.module.css";

interface Props {
  detail: ProjectDetail;
  onStyleApproved: () => void;
}

/** 风格样图预检阶段。
 *
 * 自动派发 2 张快速生图任务（1 HERO 头图 + 1 DETAIL 详情），
 * 使用低质量、90s 快速超时，让用户在正式整套生成前确认风格方向。
 *
 * 用户点击「风格 OK，开始整套生图」后进入 PROMPT_REVIEW。
 */
export function StyleShotStage({ detail, onStyleApproved }: Props) {
  const { mutate, isPending } = useMutation({
    mutationFn: () =>
      (api.POST as any)(`/api/v1/projects/${detail.id}/style-shot`, {}),
  });

  // API 端创建的是 GENERATE job，input 里带 styleShot: true 标记（不是独立 JobType）
  const hasStyleShots = detail.jobs.some(
    (job) => job.type === "GENERATE"
      && job.status === "SUCCEEDED"
      && (job.input as Record<string, unknown> | undefined)?.styleShot === true,
  );

  if (hasStyleShots) {
    return (
      <div className={styles.setupPreview}>
        <div className={styles.previewHeader}>
          <p className={styles.eyebrow}>风格样图</p>
          <span className={styles.previewCount}>2 张预览</span>
        </div>
        <div style={{ padding: 40, textAlign: "center" }}>
          <CheckCircle size={48} color="#52c41a" strokeWidth={2} style={{ marginBottom: 16 }} />
          <Typography.Title level={4}>风格样图已生成</Typography.Title>
          <Typography.Paragraph type="secondary">
            请在结果页查看风格样图，确认 OK 后点击下方按钮进入 Prompt 校对阶段。
          </Typography.Paragraph>
          <Button type="primary" size="large" onClick={onStyleApproved}>
            风格 OK，进入 Prompt 校对
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.setupPreview}>
      <div className={styles.previewHeader}>
        <p className={styles.eyebrow}>风格预检</p>
        <span className={styles.previewCount}>2 张样图</span>
      </div>
      <div style={{ padding: "40px 24px", textAlign: "center", maxWidth: 520, margin: "0 auto" }}>
        <ImageIcon style={{ fontSize: 48, color: "var(--accent)", marginBottom: 16 }} />
        <Typography.Title level={4}>先生成 2 张风格样图</Typography.Title>
        <Typography.Paragraph type="secondary">
          自动派发 1 张头图 + 1 张详情图的低质量快速预览（约 90 秒），
          在正式整套生成前确认风格方向。确认 OK 后再派发整套，避免整套跑偏。
        </Typography.Paragraph>
        <Button type="primary" size="large" onClick={() => mutate()} loading={isPending}>
          {isPending ? <><Spin size="small" /> 正在派发生成…</> : "生成风格样图"}
        </Button>
        <Button style={{ marginLeft: 12 }} onClick={onStyleApproved}>
          跳过，直接进入 Prompt 校对
        </Button>
      </div>
    </div>
  );
}

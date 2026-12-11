import { Button, Empty, Spin, Typography } from "antd";
import { Sparkles } from "lucide-react";
import { useMutation } from "@tanstack/react-query";

import type { ProjectDetail } from "../../api/adapters/projectDetail";
import { api } from "../../api/client";
import styles from "../workbench/workbench.module.css";

interface Props {
  detail: ProjectDetail;
  onDone: () => void;
}

/** AI 商品事实反推阶段。
 *
 * 扫描用户上传的商品参考图，调用推理模型反推：
 * 卖点提炼、目标用户画像、规格参数、使用场景、禁止夸大声明。
 *
 * 完成后写入 project.verifiedFacts / prohibitedClaims / brandGuidelines，
 * 供后续 STORYBOARD 的 Pi Agent 使用。
 */
export function ProductifyStage({ detail, onDone }: Props) {
  const { mutate, isPending, isError } = useMutation({
    mutationFn: () =>
      (api.POST as any)(`/api/v1/projects/${detail.id}/productify`, {}),
  });

  const verifiedFacts = (detail.verifiedFacts ?? []) as string[];
  const prohibitedClaims = (detail.prohibitedClaims ?? []) as string[];
  const hasFacts = verifiedFacts.length > 0 || prohibitedClaims.length > 0;

  if (isPending) {
    return (
      <div className={styles.setupPreview}>
        <div className={styles.previewHeader}>
          <p className={styles.eyebrow}>AI 反推中</p>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 80 }}>
          <Spin size="large" />
          <Typography.Paragraph type="secondary" style={{ marginTop: 16 }}>
            正在从商品图中识别卖点、规格和目标用户…
          </Typography.Paragraph>
        </div>
      </div>
    );
  }

  if (hasFacts && !isPending) {
    return (
      <div className={styles.setupPreview}>
        <div className={styles.previewHeader}>
          <p className={styles.eyebrow}>商品事实</p>
          <span className={styles.previewCount}>已识别</span>
        </div>
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="商品事实已识别，进入分镜规划"
        >
          <Button type="primary" onClick={onDone}>进入分镜规划</Button>
        </Empty>
      </div>
    );
  }

  return (
    <div className={styles.setupPreview}>
      <div className={styles.previewHeader}>
        <p className={styles.eyebrow}>AI 反推商品事实</p>
        <span className={styles.previewCount}>让 AI 帮你提炼卖点</span>
      </div>
      <div style={{ padding: "40px 24px", textAlign: "center", maxWidth: 520, margin: "0 auto" }}>
        <Sparkles size={40} strokeWidth={1.5} style={{ color: "var(--accent)", marginBottom: 16 }} />
        <Typography.Title level={4}>
          从商品图反推专业卖点
        </Typography.Title>
        <Typography.Paragraph type="secondary">
          AI 将识别商品参考图，自动填充：产品卖点、目标用户、规格参数、使用场景、
          禁止夸大声明和品牌调性。你也可以在左侧配置面板手动填写。
        </Typography.Paragraph>
        <Button type="primary" size="large" onClick={() => mutate()} loading={isPending}>
          开始 AI 反推
        </Button>
        <Button style={{ marginLeft: 12 }} onClick={onDone}>
          跳过，手动填写
        </Button>
        {isError ? (
          <Typography.Paragraph type="danger" style={{ marginTop: 12 }}>
            反推失败，请在左侧面板手动填写商品事实
          </Typography.Paragraph>
        ) : null}
      </div>
    </div>
  );
}

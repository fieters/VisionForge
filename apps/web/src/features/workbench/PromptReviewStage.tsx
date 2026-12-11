import { Button, Card, Empty, Input, Select, Space, Tooltip, Typography, message, Modal } from "antd";
import { PlayCircle, CheckCircle, Edit3, Wand2 } from "lucide-react";
import { useState } from "react";
import type { ProjectDetail } from "../../api/adapters/projectDetail";
import { api } from "../../api/client";
import styles from "../workbench/workbench.module.css";

interface Props {
  detail: ProjectDetail;
  onDispatched: () => void;
}

/** 统一 Prompt 确认页（VisionForge V1 核心功能）。
 *
 * 所有分镜的 compiledPrompt 在一个页面展开，每行可单独编辑。
 * 底部工具栏支持：正则批量替换 / 包含关键词替换 / 统一确认并生图。
 *
 * 设计灵感来自 MxPage v0.4.1 的「生成前统一确认」阶段，
 * 但这里做了更激进的批量编辑体验和逐条状态追踪。
 */
export function PromptReviewStage({ detail, onDispatched }: Props) {
  const items = detail.items ?? [];
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [confirming, setConfirming] = useState(false);

  const getPrompt = (id: string, original: string) => edits[id] ?? original;
  const setPrompt = (id: string, value: string) => setEdits((prev) => ({ ...prev, [id]: value }));

  const saveAllEdits = async () => {
    const dirty = Object.entries(edits).filter(([, v]) => v.trim());
    for (const [id, prompt] of dirty) {
      try {
        // 实际路由: PATCH /api/v1/storyboard-items/:itemId，body 支持 promptInstruction
        await (api.PATCH as any)(`/api/v1/storyboard-items/${id}`, {
          body: { promptInstruction: prompt },
        });
      } catch (e) {
        message.error(`保存分镜 ${id.slice(0, 8)} 失败`);
      }
    }
    message.success(`已保存 ${dirty.length} 处修改`);
  };

  const dispatchAllConfirmed = async () => {
    setConfirming(true);
    try {
      // 先保存所有未保存的编辑
      await saveAllEdits();
      // 派发所有已确认的分镜
      await (api.POST as any)(`/api/v1/projects/${detail.id}/prompt-confirm`, {});
      message.success("已派发整套生图任务");
      onDispatched();
    } catch (e) {
      message.error("派发失败：" + (e as Error).message);
    } finally {
      setConfirming(false);
    }
  };

  const runBatchReplace = () => {
    Modal.confirm({
      title: "批量替换 Prompt",
      icon: <Wand2 style={{ color: "var(--accent)" }} />,
      content: (
        <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 12 }}>
          <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>
            选择替换方式：
          </Typography.Paragraph>
          <ReplaceModeSelect onApply={(mode, search, replace) => {
            const count = items.reduce((acc, item) => {
              const orig = getPrompt(item.id, item.promptInstruction);
              let next = orig;
              if (mode === "contains") {
                if (orig.includes(search)) next = orig.replaceAll(search, replace);
              } else if (mode === "regex") {
                try {
                  next = orig.replace(new RegExp(search, "gi"), replace);
                } catch {
                  message.error("正则表达式无效");
                  return acc;
                }
              }
              if (next !== orig) {
                setEdits((prev) => ({ ...prev, [item.id]: next }));
                acc++;
              }
              return acc;
            }, 0);
            message.success(`已修改 ${count} 张分镜的 Prompt（未保存，记得点击「保存全部修改」）`);
          }} />
        </div>
      ),
      okText: "应用替换",
      cancelText: "取消",
      footer: (_, { OkBtn, CancelBtn }) => (
        <Space>
          <CancelBtn />
          <OkBtn />
        </Space>
      ),
    });
  };

  if (items.length === 0) {
    return (
      <div className={styles.setupPreview}>
        <div className={styles.previewHeader}>
          <p className={styles.eyebrow}>Prompt 校对</p>
          <span className={styles.previewCount}>等待分镜规划</span>
        </div>
        <Empty description="还没有分镜，请先进入「分镜」步骤规划">
          <Button onClick={() => onDispatched()}>返回分镜</Button>
        </Empty>
      </div>
    );
  }

  return (
    <div className={styles.setupPreview} style={{ gap: 16 }}>
      <div className={styles.previewHeader}>
        <p className={styles.eyebrow}>统一 Prompt 校对</p>
        <span className={styles.previewCount}>{items.length} 张分镜 · 全部确认后派发</span>
      </div>

      <div className={styles.promptList ?? "promptList"} style={{ display: "flex", flexDirection: "column", gap: 12, width: "100%" }}>
        {items.map((item) => {
          const currentPrompt = getPrompt(item.id, item.promptInstruction);
          const isDirty = edits[item.id] !== undefined && edits[item.id] !== item.promptInstruction;
          return (
            <Card
              key={item.id}
              size="small"
              title={
                <Space>
                  <TagBadge text={item.shotRole ?? ""} />
                  <Typography.Text strong>{item.displayName}</Typography.Text>
                  {isDirty ? (
                    <Tooltip title="已修改，未保存">
                      <Edit3 size={14} style={{ color: "#faad14" }} />
                    </Tooltip>
                  ) : null}
                </Space>
              }
              extra={
                item.promptInstruction ? (
                  <span style={{ color: "var(--text-3)", fontSize: 12 }}>{item.promptInstruction.length} 字</span>
                ) : null
              }
              style={{ width: "100%" }}
            >
              <Input.TextArea
                value={currentPrompt}
                onChange={(e) => setPrompt(item.id, e.target.value)}
                autoSize={{ minRows: 3, maxRows: 8 }}
                placeholder="这张分镜的生图 Prompt…"
                style={{ fontFamily: "monospace", fontSize: 13 }}
              />
            </Card>
          );
        })}
      </div>

      <div style={{ position: "sticky", bottom: 0, background: "var(--bg-2)", padding: "16px 20px", borderTop: "1px solid var(--line-1)", display: "flex", gap: 12, alignItems: "center", zIndex: 10 }}>
        <Space>
          <Button onClick={runBatchReplace} icon={<Wand2 size={16} />}>
            批量替换
          </Button>
          <Button onClick={saveAllEdits} icon={<CheckCircle size={16} />}>
            保存全部修改
          </Button>
        </Space>
        <div style={{ flex: 1 }} />
        <Typography.Text type="secondary">
          已修改 {Object.values(edits).filter((v, i) => v !== items[i]?.promptInstruction).length} / {items.length}
        </Typography.Text>
        <Button type="primary" size="large" onClick={dispatchAllConfirmed} loading={confirming} icon={<PlayCircle size={18} />}>
          统一确认并生图
        </Button>
      </div>
    </div>
  );
}

function TagBadge({ text }: { text: string }) {
  const color =
    text === "HERO" ? "gold" :
    text === "DETAIL" ? "blue" :
    text === "SCENE" ? "purple" :
    text === "COMPARISON" ? "cyan" :
    text === "PAIN_POINT" ? "red" :
    "default";
  return (
    <span style={{
      display: "inline-block",
      padding: "1px 8px",
      borderRadius: 10,
      fontSize: 11,
      background: `var(--${color === "gold" ? "amber-bg" : color}-bg, rgba(22,119,255,0.1))`,
      color: `var(--${color}-text, #1677ff)`,
      border: `1px solid var(--${color}-border, rgba(22,119,255,0.3))`,
    }}>
      {text}
    </span>
  );
}

function ReplaceModeSelect({ onApply }: { onApply: (mode: string, search: string, replace: string) => void }) {
  const [mode, setMode] = useState<"contains" | "regex">("contains");
  const [search, setSearch] = useState("");
  const [replace, setReplace] = useState("");
  return (
    <Space.Compact style={{ width: "100%" }}>
      <Select value={mode} onChange={setMode} style={{ width: 140 }} options={[
        { value: "contains", label: "包含关键词" },
        { value: "regex", label: "正则表达式" },
      ]} />
      <Input placeholder={mode === "regex" ? "正则，如 \\bwoman\\b" : "要替换的文本"} value={search} onChange={(e) => setSearch(e.target.value)} style={{ width: "40%" }} />
      <Input placeholder="替换为" value={replace} onChange={(e) => setReplace(e.target.value)} style={{ width: "40%" }} />
      <Button type="primary" icon={<Wand2 size={14} />} onClick={() => search.trim() && onApply(mode, search, replace)}>应用</Button>
    </Space.Compact>
  );
}

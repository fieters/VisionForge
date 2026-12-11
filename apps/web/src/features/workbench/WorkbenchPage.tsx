import { Button, Drawer, Result, Skeleton, Tooltip } from "antd";
import { Aperture, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";

import { useProjectEvents } from "../../api/hooks/useProjectEvents";
import { useProject } from "../../api/hooks/useProjects";
import { AppTopbar } from "../../components/AppTopbar";
import { StageBar } from "../../components/StageBar";
import { useDevice } from "../../hooks/useDevice";
import { completedViews, deriveView, parseView, type WorkbenchView } from "../../lib/stages";
import { errorText } from "../../lib/errorText";
import { loadSidebarCollapsed, saveSidebarCollapsed } from "../../lib/panelState";
import { ResultsWorkspace } from "./ResultsWorkspace";
import { AssetsStage } from "./AssetsStage";
import { SetupPanel } from "./SetupPanel";
import { StoryboardStage } from "./StoryboardStage";
import { ProductifyStage } from "./ProductifyStage";
import { StyleShotStage } from "./StyleShotStage";
import { PromptReviewStage } from "./PromptReviewStage";
import styles from "./workbench.module.css";

export function WorkbenchPage() {
  const { projectId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const device = useDevice();
  const isMobile = device === "mobile";
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(isMobile);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const toggleSidebar = () => {
    const next = !sidebarCollapsed;
    saveSidebarCollapsed(next);
    setSidebarCollapsed(next);
  };
  const sidebarToggleLabel = sidebarCollapsed ? "展开配置面板" : "收起配置面板";
  const project = useProject(projectId);
  useProjectEvents(projectId);
  const derived = project.data ? deriveView(project.data) : "setup";
  const view = parseView(searchParams.get("view") ?? searchParams.get("stage"), derived);
  const done = useMemo(
    () => (project.data ? completedViews(project.data) : new Set<WorkbenchView>()),
    [project.data],
  );

  const setView = (next: WorkbenchView) => {
    if (!projectId) return;
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("view", next);
    nextParams.delete("stage");
    nextParams.delete("item");
    void navigate(`/projects/${projectId}?${nextParams.toString()}`, { replace: true });
  };

  if (project.isPending) {
    return (
      <div className={styles.page}>
        <div className={styles.missing}>
          <Skeleton active paragraph={{ rows: 6 }} />
        </div>
      </div>
    );
  }

  if (project.isError || !project.data) {
    return (
      <Result
        status="error"
        title="项目加载失败"
        subTitle={errorText(project.error)}
        extra={
          <Link to="/">
            <Button>返回项目画廊</Button>
          </Link>
        }
      />
    );
  }

  const detail = project.data;

  return (
    <div className={styles.page}>
      <AppTopbar
        current="workbench"
        brand={
          <Link to="/" className={styles.brandLink}>
            <Aperture size={20} strokeWidth={1.75} aria-hidden />
            <span className={styles.projectName}>{detail.name}</span>
          </Link>
        }
        leftExtra={
          <Tooltip title={sidebarToggleLabel}>
            <button
              type="button"
              className={styles.panelToggle}
              aria-label={sidebarToggleLabel}
              aria-expanded={!sidebarCollapsed}
              onClick={isMobile ? () => setMobilePanelOpen(true) : toggleSidebar}
            >
              {sidebarCollapsed
                ? <PanelLeftOpen size={16} strokeWidth={1.75} aria-hidden />
                : <PanelLeftClose size={16} strokeWidth={1.75} aria-hidden />}
            </button>
          </Tooltip>
        }
        center={isMobile ? null : <StageBar current={view} completed={done} onChange={setView} />}
        settingsOpen={settingsOpen}
        onSettingsOpenChange={setSettingsOpen}
      />

      {isMobile ? (
        <>
          {/* 手机底部阶段切换条 */}
          <div className={styles.mobileStageBar}>
            <StageBar current={view} completed={done} onChange={setView} />
          </div>
          {/* 主内容区 */}
          <main className={styles.mobileMain}>
            {renderStage(view, detail, setView)}
          </main>
          {/* 底部导航 */}
          <nav className={styles.mobileBottomNav}>
            {(["setup", "storyboard", "results"] as WorkbenchView[]).map((v) => (
              <button
                key={v}
                className={`${styles.mobileNavBtn} ${view === v ? styles.mobileNavBtnActive : ""}`}
                onClick={() => setView(v)}
              >
                {v === "setup" ? "配置" : v === "storyboard" ? "分镜" : "结果"}
              </button>
            ))}
          </nav>
          {/* 配置面板 Drawer */}
          <Drawer
            title="配置"
            placement="left"
            width="85%"
            open={mobilePanelOpen}
            onClose={() => setMobilePanelOpen(false)}
            closable
          >
            <SetupPanel detail={detail} />
          </Drawer>
        </>
      ) : (
        <div className={styles.shell} data-collapsed={sidebarCollapsed}>
          <aside id="config-sidebar" className={styles.left} data-collapsed={sidebarCollapsed}>
            {sidebarCollapsed ? (
              <div className={styles.rail}>
                <button
                  type="button"
                  className={styles.railExpand}
                  aria-label={sidebarToggleLabel}
                  onClick={toggleSidebar}
                >
                  <PanelLeftOpen size={16} strokeWidth={1.75} aria-hidden />
                </button>
                <span className={styles.railLabel}>配置面板</span>
              </div>
            ) : (
              <SetupPanel detail={detail} />
            )}
          </aside>
          <main className={styles.preview}>
            {renderStage(view, detail, setView)}
          </main>
        </div>
      )}
    </div>
  );
}

function renderStage(
  view: WorkbenchView,
  detail: NonNullable<ReturnType<typeof useProject>["data"]>,
  setView: (v: WorkbenchView) => void,
) {
  if (view === "setup") {
    return (
      <div className={styles.setupPreview}>
        <div className={styles.previewHeader}>
          <p className={styles.eyebrow}>素材</p>
          <span className={styles.previewCount}>{detail.assets.length} 个素材</span>
        </div>
        <AssetsStage detail={detail} compact={false} />
      </div>
    );
  }
  if (view === "productify") {
    return <ProductifyStage detail={detail} onDone={() => setView("storyboard")} />;
  }
  if (view === "storyboard") {
    return <StoryboardStage detail={detail} onGenerated={() => setView("style-shot")} />;
  }
  if (view === "style-shot") {
    return <StyleShotStage detail={detail} onStyleApproved={() => setView("prompt-review")} />;
  }
  if (view === "prompt-review") {
    return <PromptReviewStage detail={detail} onDispatched={() => setView("results")} />;
  }
  if (view === "results") {
    return <ResultsWorkspace detail={detail} />;
  }
  return null;
}

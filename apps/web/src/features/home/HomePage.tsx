import { App, Button, Drawer } from "antd";
import { Archive, CheckCircle2, FlaskConical, Image as ImageIcon, Layers3, Plus, Sparkles, Trash2, WandSparkles } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { useNavigate } from "react-router";

import { useArchiveProject, useCreateProject, useDeleteProject, useProjects } from "../../api/hooks/useProjects";
import { useProviders } from "../../api/hooks/useProviders";
import { AppTopbar } from "../../components/AppTopbar";
import { fadeUp, staggerContainer } from "../../design/motion";
import { errorText } from "../../lib/errorText";
import { pickDefaultModels } from "../../lib/modelOptions";
import { ProjectCard } from "../projects/ProjectCard";
import styles from "./HomePage.module.css";

/** VisionForge · 造影工坊 六步工作流 */
const WORKFLOW_STEPS = [
  { icon: Sparkles,    step: "01", title: "配置",    desc: "绑定推理+生图模型", hint: "选 Provider、定尺寸" },
  { icon: FlaskConical, step: "02", title: "反推",    desc: "AI 提取商品事实",  hint: "卖点/规格/目标用户" },
  { icon: Layers3,     step: "03", title: "分镜",    desc: "Agent 规划整套镜头", hint: "HERO / DETAIL / SCENE" },
  { icon: ImageIcon,   step: "04", title: "风格预检", desc: "2 张快速样图定调",  hint: "90 秒·低质量·可跳过" },
  { icon: WandSparkles, step: "05", title: "Prompt 校对", desc: "逐分镜精修 Prompt", hint: "批量替换·事实约束" },
  { icon: CheckCircle2, step: "06", title: "生图交付", desc: "整套生成+样机导出", hint: "逐镜重试·长图拼接" },
];

export function HomePage() {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const { modal, notification } = App.useApp();
  const navigate = useNavigate();
  const projects = useProjects();
  const archivedProjects = useProjects({ archived: true });
  const providers = useProviders();
  const createProject = useCreateProject();
  const archiveProject = useArchiveProject();
  const deleteProject = useDeleteProject();
  const items = projects.data?.items ?? [];
  const empty = !projects.isPending && items.length === 0;
  const archivedItems = archivedProjects.data?.items ?? [];

  const changeArchive = async (projectId: string, archived: boolean) => {
    try {
      await archiveProject.mutateAsync({ projectId, archived });
      notification.success({ title: archived ? "项目已归档" : "项目已恢复" });
    } catch (error) {
      notification.error({ title: archived ? "归档失败" : "恢复失败", description: errorText(error) });
    }
  };

  const confirmDelete = (projectId: string, projectName: string) => {
    modal.confirm({
      title: "永久删除项目？",
      icon: <Trash2 size={20} strokeWidth={1.75} color="var(--danger)" />,
      content: `"${projectName}"的素材、生成结果、编辑记录和导出文件都将被永久删除，且无法恢复。`,
      okText: "永久删除",
      okType: "danger",
      cancelText: "取消",
      async onOk() {
        try {
          await deleteProject.mutateAsync(projectId);
          notification.success({ title: "项目已删除" });
        } catch (error) {
          notification.error({ title: "删除失败", description: errorText(error) });
          throw error;
        }
      },
    });
  };

  /** 一键创建：凑齐一对模型才 POST，缺一对就引导去设置。 */
  const create = async () => {
    const pair = pickDefaultModels(providers.data?.items ?? []);
    if (!pair) {
      notification.warning({ title: "请先配置 Provider", description: "需要至少一个推理模型和一个生图模型。" });
      setSettingsOpen(true);
      return;
    }
    try {
      const project = await createProject.mutateAsync({
        name: "未命名项目",
        category: null,
        productDescription: null,
        verifiedFacts: [],
        prohibitedClaims: [],
        platformTargets: [],
        targetMarket: null,
        copyLanguage: null,
        defaultMode: "CREATIVE",
        ...pair,
      });
      void navigate(`/projects/${project.id}?view=setup`);
    } catch (error) {
      notification.error({ title: "创建失败", description: errorText(error) });
    }
  };

  return (
    <div className={styles.page}>
      <AppTopbar current="home" settingsOpen={settingsOpen} onSettingsOpenChange={setSettingsOpen} />

      <motion.main className={styles.main} variants={staggerContainer} initial="hidden" animate="visible">
        {/* ─── VisionForge Brand Hero ─── */}
        <motion.section className={styles.hero} variants={fadeUp}>
          <p className={styles.eyebrow}>VisionForge · 造影工坊</p>
          <h1 className={styles.headline}>
            一张商品图，
            <br />
            六步显影整套详情页。
          </h1>
          <p className={styles.lede}>
            AI Agent 反推商品事实 → 规划分镜 → 预检风格 → 校对 Prompt → 整套生图 → 样机交付。
            全程可介入、可回滚、可逐镜重试。
          </p>

          {/* 六步工作流可视化 */}
          <div className={styles.workflow}>
            {WORKFLOW_STEPS.map((s, i) => {
              const Icon = s.icon;
              return (
                <div key={s.step} className={styles.wfStep}>
                  <div className={styles.wfIcon}>
                    <Icon size={16} strokeWidth={1.75} />
                  </div>
                  <div className={styles.wfBody}>
                    <div className={styles.wfStepHead}>
                      <span className={styles.wfNum}>{s.step}</span>
                      <span className={styles.wfTitle}>{s.title}</span>
                    </div>
                    <p className={styles.wfDesc}>{s.desc}</p>
                    <p className={styles.wfHint}>{s.hint}</p>
                  </div>
                  {i < WORKFLOW_STEPS.length - 1 && <div className={styles.wfArrow} aria-hidden />}
                </div>
              );
            })}
          </div>

          <div className={styles.ctaRow}>
            <Button
              type="primary"
              size="large"
              icon={<Plus size={16} strokeWidth={1.75} />}
              loading={createProject.isPending}
              disabled={providers.isPending}
              onClick={() => void create()}
            >
              新建造影项目
            </Button>
          </div>
        </motion.section>

        <motion.section className={styles.gallery} variants={fadeUp} aria-label="项目画廊">
          <div className={styles.galleryHeader}>
            <div>
              <p className={styles.galleryTitle}>项目画廊</p>
              <p className={styles.galleryHint}>{projects.isPending ? "正在加载项目…" : `${items.length} 个活跃项目`}</p>
            </div>
            <Button
              type="text"
              icon={<Archive size={15} strokeWidth={1.75} />}
              onClick={() => setArchiveOpen(true)}
            >
              已归档{archivedItems.length > 0 ? ` ${archivedItems.length}` : ""}
            </Button>
          </div>
          {projects.isError ? (
            <div className={styles.galleryInner}>
              <p className={styles.galleryTitle}>项目列表加载失败</p>
              <p className={styles.galleryHint}>{errorText(projects.error)}</p>
              <Button onClick={() => void projects.refetch()}>重试</Button>
            </div>
          ) : empty ? (
            <div className={styles.galleryInner}>
              <ImageIcon size={20} strokeWidth={1.5} aria-hidden className={styles.galleryIcon} />
              <p className={styles.galleryTitle}>项目画廊 · 暂无项目</p>
              <p className={styles.galleryHint}>配置 Provider 后，从第一张商品图开始造影。</p>
            </div>
          ) : (
            <div className={styles.grid}>
              {items.map((project) => (
                <ProjectCard key={project.id} project={project} onArchiveChange={(archived) => void changeArchive(project.id, archived)} />
              ))}
            </div>
          )}
        </motion.section>
      </motion.main>

      <Drawer
        title="已归档项目"
        placement="right"
        size={420}
        open={archiveOpen}
        onClose={() => setArchiveOpen(false)}
        rootClassName={styles.archiveDrawer}
      >
        {archivedProjects.isError ? (
          <div className={styles.galleryInner}>
            <p className={styles.galleryTitle}>归档列表加载失败</p>
            <p className={styles.galleryHint}>{errorText(archivedProjects.error)}</p>
            <Button onClick={() => void archivedProjects.refetch()}>重试</Button>
          </div>
        ) : archivedProjects.isPending ? (
          <div className={styles.galleryInner}><p className={styles.galleryHint}>正在加载归档项目…</p></div>
        ) : archivedItems.length === 0 ? (
          <div className={styles.galleryInner}>
            <Archive size={20} strokeWidth={1.5} aria-hidden className={styles.galleryIcon} />
            <p className={styles.galleryTitle}>暂无归档项目</p>
            <p className={styles.galleryHint}>从项目卡片的更多菜单归档不常用项目。</p>
          </div>
        ) : (
          <div className={styles.archiveGrid}>
            {archivedItems.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                onArchiveChange={(archived) => void changeArchive(project.id, archived)}
                onDeleteRequest={() => confirmDelete(project.id, project.name)}
              />
            ))}
          </div>
        )}
      </Drawer>
    </div>
  );
}

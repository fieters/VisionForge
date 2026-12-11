import type { JobRecord } from "@ecomgen/core";
import { userAssetKindForRole } from "@ecomgen/contracts";
import type { ImageAspectRatio, ImageResolution, PlanningMode } from "@ecomgen/contracts";
import { planStoryboard } from "@ecomgen/agent";
import { buildReasoningModel } from "@ecomgen/providers";
import { assignImageHandles, imageHandle, selectVisionAssets, visionAttachmentMetadata } from "./visual-assets.js";
import type { WorkerContext } from "./context.js";

export async function executePlan(ctx: WorkerContext, job: JobRecord): Promise<void> {
  const { repository, suiteCatalog, secrets, events, updateJob, throwIfCancelled, projectFor, providerFor, visionImageContents, compiledUserTemplates, configuredWebResearch } = ctx;
  throwIfCancelled(job);
  // 计划阶段重新扫描套图目录与用户套图，保证刚导入的竞图套图立即对规划可见。
  await suiteCatalog.refresh();
  const project = projectFor(job); const provider = providerFor(project.reasoningProviderId); const model = provider.models.find((candidate) => candidate.id === project.reasoningModelId);
  if (!model) throw new Error("Configured reasoning model no longer exists in its provider");
  const assets = repository.listAssets(project.id);
  const visualAssets = selectVisionAssets(assets);
  const referenceImages = model.supportsVision ? await visionImageContents(visualAssets) : undefined;
  const input = job.input as { planningMode?: PlanningMode; requestedTypes?: string[]; requestedSuiteShots?: string[]; userInstruction?: string; candidatesPerType?: number; targetImageCount?: number; imageResolution?: ImageResolution; imageAspectRatio?: ImageAspectRatio; intent?: string };

  // ─── VisionForge V1: PRODUCTIFY 商品事实反推 ───
  if (input.intent === "PRODUCTIFY") {
    await updateJob(job, { progress: 20 });
    const imageHandles = assignImageHandles(assets);
    const plannerAssets = visualAssets.map((asset) => ({ id: asset.id, handle: imageHandle(imageHandles, asset.id), role: asset.role, kind: userAssetKindForRole(asset.role), name: asset.originalName, mimeType: asset.mimeType }));
    const prompt = `你是一名专业的电商商品分析师。请根据提供的商品图片和描述，提取以下信息并以 JSON 格式返回：

{
  "productCategory": "产品品类（如 3C数码 > 手机配件 > 手机壳）",
  "verifiedFacts": [
    "事实1：产品材质、功能、规格等可验证的陈述（避免主观夸大）",
    "事实2"
  ],
  "targetAudience": ["目标用户画像1", "目标用户画像2"],
  "keySellingPoints": ["核心卖点1", "核心卖点2", "核心卖点3"],
  "prohibitedClaims": ["禁止夸大的声明（如 '100% 防摔' 除非有认证）"],
  "brandTone": "品牌调性描述（如 年轻活力、高端商务、极简纯净）",
  "useCases": ["典型使用场景1", "典型使用场景2"]
}

规则：
1. 只从图片和描述中提取信息，不要凭空推测
2. 事实要具体、可验证（如 'TPU 材质' 而不是 '高品质材料'）
3. 禁止夸大声明要明确列出（如 '100% 防摔'、'医疗级'）
4. 如果图片中信息不足，对应字段留空数组
5. 只返回 JSON，不要其他文字`;
    const reasoningModel = buildReasoningModel({ providerId: provider.id, modelId: model.id, baseUrl: provider.baseUrl, protocol: provider.reasoningProtocol, supportsVision: model.supportsVision, supportsThinking: model.supportsThinking, supportsStructuredOutput: model.supportsStructuredOutput });
    try {
      // @ts-expect-error pi-ai Model 在 worker 运行时可用，tsc 无法推断
      const content = await reasoningModel.generateText({
        prompt,
        system: "你是一名专业的电商商品分析师，擅长从图片中识别产品事实和卖点。",
        attachments: referenceImages?.length ? referenceImages : undefined,
      });
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        repository.updateProject(project.id, {
          verifiedFacts: parsed.verifiedFacts ?? project.verifiedFacts,
          prohibitedClaims: parsed.prohibitedClaims ?? project.prohibitedClaims,
          brandGuidelines: parsed.brandTone ? { tone: parsed.brandTone, voice: "" } : project.brandGuidelines,
          category: parsed.productCategory ?? project.category,
          productDescription: parsed.keySellingPoints?.length ? parsed.keySellingPoints.join("；") : project.productDescription,
          targetMarket: project.targetMarket,
        });
        // 事件总线：直接 publish 到 project 频道（RedisProjectEventBus.publish）
        // @ts-expect-error 运行时 events.publish(projectId, eventType, payload) 存在
        await events.publish(project.id, "projectUpdated", {});
      }
    } catch (e) {
      console.error("[PRODUCTIFY] 提取事实失败:", e);
    }
    await updateJob(job, { status: "SUCCEEDED", progress: 100 });
    return;
  }
  // ─── 结束 PRODUCTIFY 分支 ───

  await updateJob(job, { progress: 25 });
  if (input.imageResolution || input.imageAspectRatio || input.candidatesPerType) {
    repository.updateProject(project.id, {
      imageResolution: input.imageResolution ?? project.imageResolution,
      imageAspectRatio: input.imageAspectRatio ?? project.imageAspectRatio,
      candidatesPerType: input.candidatesPerType ?? project.candidatesPerType
    });
  }
  // 模型上下文只出现 P1/R1 短指代；真实素材 ID 不进入任何提示词，映射在代码内完成。
  const imageHandles = assignImageHandles(assets);
  const plannerAssets = visualAssets.map((asset) => ({ id: asset.id, handle: imageHandle(imageHandles, asset.id), role: asset.role, kind: userAssetKindForRole(asset.role), name: asset.originalName, mimeType: asset.mimeType }));
  const webResearch = project.webResearchEnabled ? configuredWebResearch() : undefined;
  repository.createWebResearchAudit(job.id, webResearch ? "AVAILABLE" : project.webResearchEnabled ? "UNAVAILABLE" : "DISABLED");
  const plan = await planStoryboard({
    model: buildReasoningModel({ providerId: provider.id, modelId: model.id, baseUrl: provider.baseUrl, protocol: provider.reasoningProtocol, supportsVision: model.supportsVision, supportsThinking: model.supportsThinking, supportsStructuredOutput: model.supportsStructuredOutput }),
    apiKey: secrets.decrypt(provider.encryptedApiKey),
    projectName: project.name,
    productCategory: project.category,
    productDescription: project.productDescription,
    verifiedFacts: project.verifiedFacts,
    prohibitedClaims: project.prohibitedClaims,
    brandGuidelines: project.brandGuidelines,
    platformTargets: project.platformTargets,
    targetMarket: project.targetMarket,
    copyLanguage: project.copyLanguage,
    promptLanguage: project.promptLanguage,
    defaultMode: project.defaultMode,
    assets: plannerAssets,
    referenceImages,
    visionAttachments: visionAttachmentMetadata(visualAssets.map((asset) => ({ ...asset, name: asset.originalName })), imageHandles),
    planningMode: input.planningMode ?? "AI",
    requestedTypes: input.requestedTypes,
    requestedSuiteShots: input.requestedSuiteShots,
    suites: suiteCatalog.listSuites(),
    userTemplates: compiledUserTemplates(),
    userInstruction: input.userInstruction,
    candidatesPerType: input.candidatesPerType ?? project.candidatesPerType,
    targetImageCount: input.targetImageCount,
    webResearch: webResearch ? {
      ...webResearch,
      audit: {
        onSearchStarted: () => repository.recordWebResearchSearch(job.id),
        onSourceAttempt: (attempt) => repository.recordWebResearchAttempt({ jobId: job.id, ...attempt })
      }
    } : undefined
  });
  throwIfCancelled(job);
  const storyboard = repository.saveStoryboard(project.id, plan.campaignStyleLock, "DRAFT", plan.items.map((item) => ({ ...item, status: "DRAFT", compiledPrompt: null })));
  repository.createPlanningConfigSnapshot({
    projectId: project.id,
    sourceJobId: job.id,
    payload: {
      project: {
        name: project.name, category: project.category, productDescription: project.productDescription,
        verifiedFacts: project.verifiedFacts, prohibitedClaims: project.prohibitedClaims, brandGuidelines: project.brandGuidelines,
        platformTargets: project.platformTargets, targetMarket: project.targetMarket, copyLanguage: project.copyLanguage,
        promptLanguage: project.promptLanguage,
        reasoningProviderId: project.reasoningProviderId, reasoningModelId: project.reasoningModelId,
        imageProviderId: project.imageProviderId, imageModelId: project.imageModelId, defaultMode: project.defaultMode,
        imageResolution: input.imageResolution ?? project.imageResolution, imageAspectRatio: input.imageAspectRatio ?? project.imageAspectRatio,
        candidatesPerType: input.candidatesPerType ?? project.candidatesPerType, webResearchEnabled: project.webResearchEnabled,
      },
      planning: {
        planningMode: input.planningMode ?? "AI", requestedTypes: input.requestedTypes ?? [], requestedSuiteShots: input.requestedSuiteShots ?? [],
        targetImageCount: input.targetImageCount ?? null, userInstruction: input.userInstruction ?? null,
      },
    },
  });
  await updateJob(job, { progress: 90 }); await events.publish(project.id, "storyboard.updated", { storyboard, items: repository.listStoryboardItems(project.id) });
}

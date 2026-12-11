import { Modal, Segmented, Select } from "antd";
import { useMemo, useState } from "react";
import { outputPreviewUrl, outputThumbnailUrl } from "../../lib/assetUrl";
import type { Output } from "../../api/adapters/projectDetail";

interface Props {
  open: boolean;
  output: Output | null;
  onClose: () => void;
}

type MockupKind = "iphone" | "android" | "bare";
type DeviceColor = "black" | "white" | "silver" | "gold";

/** 手机样机预览 Modal — VisionForge V1 特色功能。
 *
 * 给用户生成的商品图套上 iPhone / Android / 裸图 三种外观，
 * 模拟真实电商详情页/手机端浏览效果。
 *
 * 纯前端 CSS 实现，零后端改动，灵感来自 MxPage v0.4.1 的「手机真机预览」。
 */
export function PhoneMockupModal({ open, output, onClose }: Props) {
  const [kind, setKind] = useState<MockupKind>("iphone");
  const [color, setColor] = useState<DeviceColor>("black");

  const imgUrl = useMemo(() => {
    if (!output) return "";
    return outputPreviewUrl(output) ?? outputThumbnailUrl(output) ?? "";
  }, [output]);

  if (!output) return null;

  if (kind === "bare") {
    return (
      <Modal
        open={open}
        onCancel={onClose}
        footer={null}
        width="auto"
        centered
        destroyOnHidden
        title="裸图预览"
      >
        <div style={{ padding: 24 }}>
          <img src={imgUrl} alt="" style={{ maxWidth: "90vw", maxHeight: "80vh", display: "block", margin: "0 auto", borderRadius: 12 }} />
        </div>
      </Modal>
    );
  }

  const isIphone = kind === "iphone";
  const width = isIphone ? 390 : 360;
  const height = isIphone ? 844 : 780;

  // 设备外壳颜色映射
  const deviceBg: Record<DeviceColor, string> = {
    black: "#1a1a1a",
    white: "#f0f0f0",
    silver: "#c0c0c0",
    gold: "#d4af37",
  };
  const innerBg: Record<DeviceColor, string> = {
    black: "#000",
    white: "#fff",
    silver: "#e8e8e8",
    gold: "#fff8dc",
  };

  const deviceLabel = isIphone ? "iPhone 14 Pro" : "Android";
  const notchOrCamera = isIphone ? (
    // iPhone 灵动岛
    <div style={{
      position: "absolute", top: 10, left: "50%", transform: "translateX(-50%)",
      width: 110, height: 32, background: "#000", borderRadius: 24, zIndex: 3,
    }} />
  ) : (
    // Android 挖孔
    <div style={{
      position: "absolute", top: 18, left: "50%", transform: "translateX(-50%)",
      width: 16, height: 16, borderRadius: "50%", background: "#333", zIndex: 3,
    }} />
  );

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      width="auto"
      centered
      destroyOnHidden
      title={null}
      styles={{ body: { padding: 0, background: "transparent" } }}
    >
      <div style={{
        display: "flex", flexDirection: "column", alignItems: "center", gap: 16, padding: "20px 40px",
      }}>
        {/* 工具栏 */}
        <div style={{ display: "flex", gap: 16, alignItems: "center", background: "rgba(255,255,255,0.95)", padding: "12px 16px", borderRadius: 12, boxShadow: "0 2px 12px rgba(0,0,0,0.1)", position: "fixed", top: 20, left: "50%", transform: "translateX(-50%)", zIndex: 100 }}>
          <Segmented<MockupKind>
            value={kind}
            onChange={(v) => setKind(v as MockupKind)}
            options={[
              { value: "iphone", label: "iPhone" },
              { value: "android", label: "Android" },
              { value: "bare", label: "裸图" },
            ]}
          />
          {(kind as string) !== "bare" ? (
            <Select<DeviceColor>
              value={color}
              onChange={(v) => setColor(v as DeviceColor)}
              style={{ width: 120 }}
              options={[
                { value: "black", label: "曜石黑" },
                { value: "white", label: "星光白" },
                { value: "silver", label: "极光银" },
                { value: "gold", label: "远峰金" },
              ]}
            />
          ) : null}
        </div>

        {/* 样机主体 */}
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "center",
          marginTop: 80,
        }}>
          <div style={{
            position: "relative",
            width: width + 16,
            height: height + 16,
            background: deviceBg[color],
            borderRadius: 48,
            padding: 8,
            boxShadow: "0 20px 60px rgba(0,0,0,0.4), 0 0 0 2px rgba(255,255,255,0.1)",
          }}>
            {/* 侧边按钮 */}
            {isIphone ? (
              <>
                <div style={{ position: "absolute", left: -4, top: 90, width: 4, height: 30, background: deviceBg[color], borderRadius: 2 }} />
                <div style={{ position: "absolute", left: -4, top: 130, width: 4, height: 50, background: deviceBg[color], borderRadius: 2 }} />
                <div style={{ position: "absolute", left: -4, top: 190, width: 4, height: 30, background: deviceBg[color], borderRadius: 2 }} />
                <div style={{ position: "absolute", right: -4, top: 150, width: 4, height: 60, background: deviceBg[color], borderRadius: 2 }} />
              </>
            ) : (
              <>
                <div style={{ position: "absolute", right: -4, top: 100, width: 4, height: 40, background: deviceBg[color], borderRadius: 2 }} />
                <div style={{ position: "absolute", right: -4, top: 150, width: 4, height: 60, background: deviceBg[color], borderRadius: 2 }} />
                <div style={{ position: "absolute", right: -4, top: 220, width: 4, height: 40, background: deviceBg[color], borderRadius: 2 }} />
              </>
            )}

            {/* 屏幕 */}
            <div style={{
              position: "relative",
              width, height,
              background: innerBg[color],
              borderRadius: isIphone ? 40 : 28,
              overflow: "hidden",
            }}>
              {notchOrCamera}
              {/* 状态栏 */}
              <div style={{
                position: "absolute", top: isIphone ? 44 : 40, left: 0, right: 0,
                height: 24, display: "flex", alignItems: "center", justifyContent: "space-between",
                padding: "0 24px", fontSize: 12, color: isIphone ? (color === "white" ? "#333" : "#fff") : "#333",
                zIndex: 2,
              }}>
                <span>9:41</span>
                <span style={{ display: "flex", gap: 4, alignItems: "center" }}>
                  {/* 信号 */}
                  <svg width="16" height="10" viewBox="0 0 16 10" fill="currentColor"><rect x="0" y="7" width="2" height="3"/><rect x="4" y="5" width="2" height="5"/><rect x="8" y="3" width="2" height="7"/><rect x="12" y="0" width="2" height="10"/></svg>
                  {/* WiFi */}
                  <svg width="14" height="10" viewBox="0 0 14 10" fill="currentColor"><path d="M7 9.5a1 1 0 100-2 1 1 0 000 2zM7 3c1.8 0 3.5.7 4.8 1.9l-1.1 1.1A4.5 4.5 0 007 5.2 4.5 4.5 0 003.3 6L2.2 4.9A6.7 6.7 0 017 3zm0-3C9.8 0 12.5 1.1 14.7 3L13.5 4.2A7.5 7.5 0 007 2 7.5 7.5 0 000.5 4.2L-0.7 3A10.5 10.5 0 017 0z" transform="translate(0 1)"/></svg>
                  {/* 电池 */}
                  <svg width="22" height="10" viewBox="0 0 22 10" fill="none"><rect x="0.5" y="0.5" width="18" height="9" rx="2" stroke="currentColor"/><rect x="2" y="2" width="13.5" height="6" rx="1" fill="currentColor"/><rect x="19" y="3" width="1.5" height="4" rx="0.5" fill="currentColor"/></svg>
                </span>
              </div>

              {/* 商品图（全屏） */}
              <img
                src={imgUrl}
                alt=""
                style={{
                  position: "absolute", top: isIphone ? 68 : 64, left: 0, right: 0, bottom: 0,
                  width: "100%", height: "calc(100% - 68px)", objectFit: "cover",
                }}
              />
            </div>
          </div>

          {/* 设备标签 */}
          <div style={{
            position: "absolute", bottom: -32, left: "50%", transform: "translateX(-50%)",
            fontSize: 12, color: "#888", whiteSpace: "nowrap",
          }}>
            {deviceLabel} · {color === "black" ? "曜石黑" : color === "white" ? "星光白" : color === "silver" ? "极光银" : "远峰金"}
          </div>
        </div>
      </div>
    </Modal>
  );
}

/**
 * 纯 Canvas 2D 高清战报海报渲染器（零外部依赖，2× Retina 1080×1350 PNG）。
 * 把今天的段位、等级、数据、勋章与已完成清单渲染为可分享的暗黑玻璃质感战报卡片。
 */
import type { DebriefStats } from "../domain/debrief";
import type { PulseProfile } from "../domain/ranks";

export interface PosterLabels {
  title: string;
  rankLabel: string;
  rankCaption: string;
  levelTitle: string;
  tasksLabel: string;
  focusLabel: string;
  comboLabel: string;
  streakLabel: string;
  medalsTitle: string;
  medalNames: Record<string, string>;
  doneTitle: string;
  emptyDone: string;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) {
    cut = cut.slice(0, -1);
  }
  return `${cut}…`;
}

export function renderDebriefPoster(
  stats: DebriefStats,
  profile: PulseProfile,
  labels: PosterLabels,
): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const fontUi = '"PingFang SC", "Microsoft YaHei", system-ui, -apple-system, sans-serif';
  const fontMono = 'ui-monospace, "SF Mono", "Cascadia Mono", Consolas, monospace';

  // 1. 深邃仪表盘底色 + 双色微光极光
  ctx.fillStyle = "#07090e";
  ctx.fillRect(0, 0, W, H);

  const glow1 = ctx.createRadialGradient(180, 160, 10, 180, 160, 560);
  glow1.addColorStop(0, "rgba(200, 247, 81, 0.20)");
  glow1.addColorStop(1, "rgba(200, 247, 81, 0)");
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, W, H);

  const glow2 = ctx.createRadialGradient(920, 1180, 20, 920, 1180, 520);
  glow2.addColorStop(0, "rgba(76, 201, 240, 0.14)");
  glow2.addColorStop(1, "rgba(76, 201, 240, 0)");
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, W, H);

  // 外框玻璃主卡
  roundRectPath(ctx, 56, 56, W - 112, H - 112, 42);
  const cardBg = ctx.createLinearGradient(56, 56, W - 56, H - 56);
  cardBg.addColorStop(0, "rgba(22, 27, 38, 0.92)");
  cardBg.addColorStop(1, "rgba(11, 14, 20, 0.96)");
  ctx.fillStyle = cardBg;
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.11)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // 2. 顶栏品牌 + 日期
  ctx.fillStyle = "#c8f751";
  ctx.beginPath();
  ctx.arc(118, 128, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#e9edf4";
  ctx.font = `700 28px ${fontUi}`;
  ctx.fillText("ActionPulse", 142, 138);

  ctx.fillStyle = "#8a94a6";
  ctx.font = `500 24px ${fontMono}`;
  ctx.textAlign = "right";
  ctx.fillText(stats.today, W - 112, 136);
  ctx.textAlign = "left";

  // 3. 英雄段位与等级横幅
  roundRectPath(ctx, 108, 184, W - 216, 232, 28);
  const heroBg = ctx.createLinearGradient(108, 184, W - 108, 416);
  heroBg.addColorStop(0, "rgba(200, 247, 81, 0.14)");
  heroBg.addColorStop(1, "rgba(255, 255, 255, 0.02)");
  ctx.fillStyle = heroBg;
  ctx.fill();
  ctx.strokeStyle = "rgba(200, 247, 81, 0.34)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // 左侧段位印章圆
  ctx.beginPath();
  ctx.arc(216, 300, 74, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(200, 247, 81, 0.16)";
  ctx.fill();
  ctx.strokeStyle = "#c8f751";
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = "#c8f751";
  ctx.font = `800 60px ${fontMono}`;
  ctx.textAlign = "center";
  ctx.fillText(profile.grade, 216, 321);
  ctx.textAlign = "left";

  ctx.fillStyle = "#97a1b2";
  ctx.font = `600 22px ${fontUi}`;
  ctx.fillText(`${labels.rankLabel} · ${labels.title}`, 326, 246);

  ctx.fillStyle = "#e9edf4";
  ctx.font = `700 44px ${fontUi}`;
  ctx.fillText(labels.rankCaption, 326, 304);

  ctx.fillStyle = "#c8f751";
  ctx.font = `600 24px ${fontMono}`;
  ctx.fillText(`Lv.${profile.level}  ${labels.levelTitle}`, 326, 350);

  // XP 进度条
  roundRectPath(ctx, 326, 370, 560, 12, 6);
  ctx.fillStyle = "rgba(255, 255, 255, 0.10)";
  ctx.fill();
  roundRectPath(ctx, 326, 370, Math.max(18, (560 * profile.levelProgress) / 100), 12, 6);
  ctx.fillStyle = "#c8f751";
  ctx.fill();

  // 4. 四宫格核心数据
  const metrics = [
    { label: labels.tasksLabel, value: `${stats.tasksDone}` },
    { label: labels.focusLabel, value: `${stats.focusMinutes}m` },
    { label: labels.comboLabel, value: stats.comboPeak > 0 ? `×${stats.comboPeak}` : "—" },
    { label: labels.streakLabel, value: `${stats.streakDays}d` },
  ];
  const tileW = (W - 216 - 48) / 4;
  metrics.forEach((metric, index) => {
    const x = 108 + index * (tileW + 16);
    const y = 450;
    roundRectPath(ctx, x, y, tileW, 138, 22);
    ctx.fillStyle = "rgba(255, 255, 255, 0.035)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.09)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#8a94a6";
    ctx.font = `500 21px ${fontUi}`;
    ctx.fillText(metric.label, x + 22, y + 46);

    ctx.fillStyle = index === 0 ? "#c8f751" : "#e9edf4";
    ctx.font = `700 44px ${fontMono}`;
    ctx.fillText(metric.value, x + 22, y + 106);
  });

  // 5. 今日勋章墙
  ctx.fillStyle = "#8a94a6";
  ctx.font = `600 22px ${fontUi}`;
  ctx.fillText(`${labels.medalsTitle}  (${profile.unlockedCount}/${profile.medals.length})`, 108, 646);

  const medalW = (W - 216 - 32) / 3;
  profile.medals.forEach((medal, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const x = 108 + col * (medalW + 16);
    const y = 670 + row * 82;
    roundRectPath(ctx, x, y, medalW, 66, 18);
    ctx.fillStyle = medal.unlocked ? "rgba(200, 247, 81, 0.12)" : "rgba(255, 255, 255, 0.025)";
    ctx.fill();
    ctx.strokeStyle = medal.unlocked ? "rgba(200, 247, 81, 0.42)" : "rgba(255, 255, 255, 0.07)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = medal.unlocked ? "#e9edf4" : "#646d7d";
    ctx.font = `600 24px ${fontUi}`;
    const name = labels.medalNames[medal.id] ?? medal.id;
    ctx.fillText(`${medal.emoji}  ${name}`, x + 20, y + 42);
  });

  // 6. 今日已完成清单
  ctx.fillStyle = "#8a94a6";
  ctx.font = `600 22px ${fontUi}`;
  ctx.fillText(labels.doneTitle, 108, 892);

  roundRectPath(ctx, 108, 916, W - 216, 286, 24);
  ctx.fillStyle = "rgba(255, 255, 255, 0.025)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  if (stats.taskTitles.length === 0) {
    ctx.fillStyle = "#6e7787";
    ctx.font = `500 25px ${fontUi}`;
    ctx.fillText(labels.emptyDone, 144, 982);
  } else {
    const shown = stats.taskTitles.slice(0, 5);
    shown.forEach((title, idx) => {
      const y = 968 + idx * 48;
      ctx.fillStyle = "#c8f751";
      ctx.font = `700 24px ${fontMono}`;
      ctx.fillText("✓", 142, y);
      ctx.fillStyle = "#d9e0ec";
      ctx.font = `500 24px ${fontUi}`;
      ctx.fillText(truncateText(ctx, title, W - 340), 182, y);
    });
    if (stats.taskTitles.length > 5) {
      ctx.fillStyle = "#8a94a6";
      ctx.font = `500 21px ${fontMono}`;
      ctx.fillText(`+ ${stats.taskTitles.length - 5} more`, 182, 1184);
    }
  }

  // 7. 底部极简署名
  ctx.fillStyle = "#5c6473";
  ctx.font = `500 20px ${fontMono}`;
  ctx.fillText("ACTIONPULSE · PULSE CONSOLE · LOCAL-FIRST FOCUS", 108, H - 96);

  return canvas;
}

export async function downloadDebriefPoster(
  stats: DebriefStats,
  profile: PulseProfile,
  labels: PosterLabels,
): Promise<boolean> {
  const canvas = renderDebriefPoster(stats, profile, labels);
  if (!canvas) return false;
  const filename = `actionpulse-debrief-${stats.today}.png`;

  return new Promise<boolean>((resolve) => {
    const trigger = (href: string, revoke: boolean) => {
      const a = document.createElement("a");
      a.href = href;
      a.download = filename;
      document.body.append(a);
      a.click();
      a.remove();
      if (revoke) window.setTimeout(() => URL.revokeObjectURL(href), 1000);
      resolve(true);
    };

    if (typeof canvas.toBlob === "function") {
      canvas.toBlob((blob) => {
        if (!blob) {
          resolve(false);
          return;
        }
        trigger(URL.createObjectURL(blob), true);
      }, "image/png");
      return;
    }

    try {
      trigger(canvas.toDataURL("image/png"), false);
    } catch {
      resolve(false);
    }
  });
}

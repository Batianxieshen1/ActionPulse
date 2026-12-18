import { Pause, Play, RotateCcw } from "lucide-react";
import type { PomodoroApi } from "../hooks/usePomodoro";
import { useT } from "../i18n";

interface Props {
  /** 计时器状态由调用方持有 —— 聚焦模式需要能直接 start(25) 续杯。 */
  timer: PomodoroApi;
  label: string;
  size?: number;
  disabled?: boolean;
}

export function formatTimerMs(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

const TICK_COUNT = 60;

/** 精密表盘番茄钟环（60 刻度 + 光点游标 + 呼吸光晕）。 */
export function PomodoroRing({ timer, label, size = 164, disabled = false }: Props) {
  const t = useT();
  const center = size / 2;
  const outerTickR = center - 3;
  const radius = center - 15;
  const circumference = 2 * Math.PI * radius;
  const dash = circumference * timer.progress;
  const activeTicks = Math.round(timer.progress * TICK_COUNT);

  // 游标光点坐标（从 12 点钟方向顺时针扫过）
  const angleRad = -Math.PI / 2 + timer.progress * Math.PI * 2;
  const orbX = center + radius * Math.cos(angleRad);
  const orbY = center + radius * Math.sin(angleRad);

  const ringStroke =
    timer.status === "finished"
      ? "var(--tier-high)"
      : timer.status === "running" && timer.remainingMs <= 10_000
        ? "var(--accent-gradient-end)"
        : "var(--pulse)";

  const statusLabel =
    timer.status === "running"
      ? t("focus.timerRunning")
      : timer.status === "paused"
        ? t("focus.timerPaused")
        : timer.status === "finished"
          ? t("focus.timerFinished")
          : label;

  return (
    <div className="flex flex-col items-center gap-3.5">
      <div
        className="ap-dial relative"
        data-running={timer.status === "running" ? "true" : undefined}
        style={{ width: size, height: size }}
      >
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
          {/* 外圈 60 精密表盘刻度 */}
          {Array.from({ length: TICK_COUNT }, (_, idx) => {
            const a = -Math.PI / 2 + (idx / TICK_COUNT) * Math.PI * 2;
            const isMajor = idx % 5 === 0;
            const inner = outerTickR - (isMajor ? 6 : 3.2);
            const lit = idx < activeTicks && timer.progress > 0;
            return (
              <line
                key={idx}
                x1={center + inner * Math.cos(a)}
                y1={center + inner * Math.sin(a)}
                x2={center + outerTickR * Math.cos(a)}
                y2={center + outerTickR * Math.sin(a)}
                stroke={lit ? ringStroke : "var(--line-strong)"}
                strokeOpacity={lit ? 0.92 : isMajor ? 0.55 : 0.28}
                strokeWidth={isMajor ? 1.5 : 1}
                strokeLinecap="round"
              />
            );
          })}

          {/* 主进度轨道与弧线 */}
          <circle cx={center} cy={center} r={radius} fill="none" stroke="var(--track)" strokeWidth={5} />
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={ringStroke}
            strokeWidth={5}
            strokeLinecap="round"
            strokeDasharray={`${dash} ${circumference}`}
            transform={`rotate(-90 ${center} ${center})`}
            style={{ transition: "stroke-dasharray 300ms linear" }}
          />

          {/* 前缘游标光点 */}
          {timer.progress > 0.005 && timer.progress < 0.998 ? (
            <g className="ap-dial__orb">
              <circle cx={orbX} cy={orbY} r={7.5} fill={ringStroke} fillOpacity={0.22} />
              <circle cx={orbX} cy={orbY} r={3.5} fill={ringStroke} />
            </g>
          ) : null}
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="ap-mono ap-t-xl leading-none font-bold tracking-tight">
            {formatTimerMs(timer.remainingMs)}
          </span>
          <span className="ap-label mt-1.5">{statusLabel}</span>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        {/* 计时控制在台面上是配角，主行动永远是「完成了」——不能两个绿色主按钮同屏 */}
        {!disabled && timer.status === "running" ? (
          <button type="button" className="ap-btn" disabled={disabled} onClick={timer.pause}>
            <Pause size={13} /> {t("timer.pause")}
          </button>
        ) : !disabled && timer.status === "paused" ? (
          <button type="button" className="ap-btn" disabled={disabled} onClick={() => timer.resume()}>
            <Play size={13} /> {t("timer.resume")}
          </button>
        ) : !disabled ? (
          <button type="button" className="ap-btn" disabled={disabled} onClick={() => timer.start()}>
            <Play size={13} /> {t("timer.start")}
          </button>
        ) : null}
        {disabled ? null : (
          <button type="button" className="ap-icon-btn" aria-label={t("focus.resetTimer")} onClick={timer.reset}>
            <RotateCcw size={14} />
          </button>
        )}
      </div>
    </div>
  );
}

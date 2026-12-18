import type { BurstTone } from "../domain/milestones";

export interface RewardBurst {
  id: number;
  /** 归一化视口坐标（0~1），直接来自点击按钮的中心点。 */
  x: number;
  y: number;
  text: string;
  sub?: string;
  tone: BurstTone;
}

/**
 * 指尖弹性奖励飘字层：
 * 零布局抖动，直接在勾选位置升起微光反馈（+1 ⚡ / 连击 ×3 🔥 / 今日清台 🏆）。
 */
export function RewardBurstLayer({ bursts }: { bursts: RewardBurst[] }) {
  if (bursts.length === 0) return null;
  return (
    <div className="ap-burst-layer" aria-hidden="true">
      {bursts.map((burst) => (
        <div
          key={burst.id}
          className="ap-burst"
          data-tone={burst.tone}
          style={{
            left: `clamp(76px, ${(burst.x * 100).toFixed(1)}vw, calc(100vw - 76px))`,
            top: `clamp(68px, ${(burst.y * 100).toFixed(1)}vh, calc(100vh - 68px))`,
          }}
        >
          <span className="ap-burst__text">{burst.text}</span>
          {burst.sub ? <span className="ap-burst__sub">{burst.sub}</span> : null}
        </div>
      ))}
    </div>
  );
}

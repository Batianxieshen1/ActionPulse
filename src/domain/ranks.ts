/**
 * 动量狂热态（Combo Fever）+ 每日战报段位 / 行动者等级 / 成就勋章纯函数引擎。
 * 全部从既有 state 派生，零新增持久化字段，100% 兼容 CRDT 多端同步与备份格式。
 */
import type { DebriefStats } from "./debrief";
import { BURST_GAP_MS } from "./streak";

export type FeverTier = "calm" | "warm" | "flow" | "overdrive";

export interface FeverState {
  /** 仍在 45 分钟窗口内的有效连击数；过期归 0。 */
  activeCombo: number;
  /** 距离本次冲刺窗口中断的剩余毫秒数。 */
  remainingMs: number;
  /** 剩余窗口比例（0~1），用于驱动倒计时燃料条。 */
  ratio: number;
  tier: FeverTier;
}

/** 计算当前时刻的连击狂热档位与剩余保鲜时间。 */
export function computeFeverState(
  combo: number,
  lastCompletionAt: number | null,
  now: number,
): FeverState {
  if (combo < 2 || lastCompletionAt === null) {
    return { activeCombo: 0, remainingMs: 0, ratio: 0, tier: "calm" };
  }
  const elapsed = Math.max(0, now - lastCompletionAt);
  const remainingMs = Math.max(0, BURST_GAP_MS - elapsed);
  if (remainingMs === 0) {
    return { activeCombo: 0, remainingMs: 0, ratio: 0, tier: "calm" };
  }
  const ratio = Math.min(1, remainingMs / BURST_GAP_MS);
  const tier: FeverTier = combo >= 5 ? "overdrive" : combo >= 3 ? "flow" : "warm";
  return { activeCombo: combo, remainingMs, ratio, tier };
}

export type DailyRankGrade = "S+" | "S" | "A" | "B" | "C";

export interface MedalSpec {
  id: "first_spark" | "combo_flow" | "deep_focus" | "all_clear" | "habit_sweep" | "streak_keeper";
  emoji: string;
  unlocked: boolean;
}

export interface PulseProfile {
  /** 今日综合评分（0~100+）与段位 */
  dailyScore: number;
  grade: DailyRankGrade;
  /** 生涯经验值与等级（1~20） */
  xp: number;
  level: number;
  levelTitleIndex: number;
  levelProgress: number;
  xpToNext: number;
  medals: MedalSpec[];
  unlockedCount: number;
}

const LEVEL_THRESHOLDS = [
  0, 30, 80, 160, 270, 420, 620, 880, 1200, 1600,
  2100, 2700, 3400, 4200, 5200, 6400, 7800, 9500, 11500, 14000,
] as const;

/** 从今日战报与能量百分比派生段位、生涯等级与 6 枚可点亮勋章。 */
export function computePulseProfile(
  stats: DebriefStats,
  energyPercent: number,
  allClear: boolean,
): PulseProfile {
  const dailyScore =
    stats.tasksDone * 18 +
    Math.min(60, Math.round(stats.focusMinutes * 0.9)) +
    (stats.comboPeak >= 2 ? stats.comboPeak * 5 : 0) +
    stats.habitsDone * 8 +
    (allClear ? 20 : 0);

  const grade: DailyRankGrade =
    (allClear && (stats.tasksDone >= 3 || stats.focusMinutes >= 25)) || dailyScore >= 105
      ? "S+"
      : dailyScore >= 72
        ? "S"
        : dailyScore >= 40
          ? "A"
          : dailyScore >= 15
            ? "B"
            : "C";

  // 生涯经验：每个累计完成任务 12 XP，今日专注每分钟 1 XP，连续天数每天奖励 10 XP
  const xp = Math.max(0, stats.totalCompleted * 12 + stats.focusMinutes + stats.streakDays * 10);
  let level = 1;
  for (let i = 1; i < LEVEL_THRESHOLDS.length; i += 1) {
    if (xp >= LEVEL_THRESHOLDS[i]) level = i + 1;
    else break;
  }
  const currentFloor = LEVEL_THRESHOLDS[level - 1];
  const nextCeil = LEVEL_THRESHOLDS[level] ?? currentFloor;
  const levelProgress =
    nextCeil <= currentFloor
      ? 100
      : Math.min(100, Math.round(((xp - currentFloor) / (nextCeil - currentFloor)) * 100));
  const xpToNext = Math.max(0, nextCeil - xp);
  const levelTitleIndex = Math.min(5, Math.floor((level - 1) / 3));

  const medals: MedalSpec[] = [
    { id: "first_spark", emoji: "⚡", unlocked: stats.tasksDone >= 1 || stats.habitsDone >= 1 },
    { id: "combo_flow", emoji: "🔥", unlocked: stats.comboPeak >= 3 },
    { id: "deep_focus", emoji: "🎯", unlocked: stats.focusMinutes >= 25 },
    { id: "all_clear", emoji: "🏆", unlocked: allClear && energyPercent === 100 },
    { id: "habit_sweep", emoji: "🌱", unlocked: stats.habitsTotal > 0 && stats.habitsDone === stats.habitsTotal },
    { id: "streak_keeper", emoji: "💎", unlocked: stats.streakDays >= 3 },
  ];
  const unlockedCount = medals.filter((medal) => medal.unlocked).length;

  return {
    dailyScore,
    grade,
    xp,
    level,
    levelTitleIndex,
    levelProgress,
    xpToNext,
    medals,
    unlockedCount,
  };
}

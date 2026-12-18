/**
 * 纯派生多巴胺里程碑引擎：
 * 零数据模型改动，全部从既有 combo / 今日完成数 / 专注时长推导，
 * 100% 兼容多端 CRDT 同步与备份格式。
 */

export type BurstTone = "pulse" | "combo" | "victory";

export interface CompletionBurstSpec {
  kind: "all_clear" | "combo" | "first_spark" | "normal";
  tone: BurstTone;
  combo: number;
}

export interface FocusVictorySpec {
  kind: "kickstart" | "hour_milestone" | "focus_done";
  tone: BurstTone;
}

/** 判断本次任务勾选对应的视觉/音效奖励档位。 */
export function pickCompletionBurst(input: {
  combo: number;
  remainingPending: number;
  completedTodayBefore: number;
}): CompletionBurstSpec {
  if (input.remainingPending === 0) {
    return { kind: "all_clear", tone: "victory", combo: input.combo };
  }
  if (input.combo >= 2) {
    return { kind: "combo", tone: "combo", combo: input.combo };
  }
  if (input.completedTodayBefore === 0) {
    return { kind: "first_spark", tone: "pulse", combo: input.combo };
  }
  return { kind: "normal", tone: "pulse", combo: input.combo };
}

/** 判断专注倒计时结束时的通关勋章档位。 */
export function pickFocusVictory(input: {
  kickstart: boolean;
  todayFocusMinutesAfter: number;
}): FocusVictorySpec {
  if (input.kickstart) {
    return { kind: "kickstart", tone: "combo" };
  }
  if (input.todayFocusMinutesAfter >= 60) {
    return { kind: "hour_milestone", tone: "victory" };
  }
  return { kind: "focus_done", tone: "victory" };
}

import { describe, expect, it } from "vitest";
import type { DebriefStats } from "../src/domain/debrief";
import { computeFeverState, computePulseProfile } from "../src/domain/ranks";
import { BURST_GAP_MS } from "../src/domain/streak";

function makeStats(patch: Partial<DebriefStats> = {}): DebriefStats {
  return {
    today: "2026-12-18",
    tasksDone: 0,
    taskTitles: [],
    habitsDone: 0,
    habitsTotal: 0,
    habitPercent: 0,
    focusMinutes: 0,
    comboPeak: 0,
    streakDays: 0,
    totalCompleted: 0,
    weekEstimateMix: { quick: 0, medium: 0, slow: 0, untimed: 0, total: 0, quickPercent: 0 },
    ...patch,
  };
}

describe("computeFeverState", () => {
  const t0 = 1_700_000_000_000;

  it("stays calm when combo < 2 or no completion timestamp", () => {
    expect(computeFeverState(1, t0, t0 + 1000).tier).toBe("calm");
    expect(computeFeverState(4, null, t0 + 1000).tier).toBe("calm");
  });

  it("escalates warm -> flow -> overdrive inside the 45-minute window", () => {
    const warm = computeFeverState(2, t0, t0 + 5 * 60_000);
    expect(warm.tier).toBe("warm");
    expect(warm.activeCombo).toBe(2);
    expect(warm.remainingMs).toBe(BURST_GAP_MS - 5 * 60_000);

    expect(computeFeverState(3, t0, t0 + 60_000).tier).toBe("flow");
    expect(computeFeverState(4, t0, t0 + 60_000).tier).toBe("flow");
    expect(computeFeverState(5, t0, t0 + 60_000).tier).toBe("overdrive");
  });

  it("resets cleanly to calm once the 45-minute burst window expires", () => {
    const expired = computeFeverState(6, t0, t0 + BURST_GAP_MS + 1);
    expect(expired).toEqual({ activeCombo: 0, remainingMs: 0, ratio: 0, tier: "calm" });
  });
});

describe("computePulseProfile", () => {
  it("computes C grade and Lv.1 with 0 unlocked medals on a quiet day", () => {
    const profile = computePulseProfile(makeStats(), 0, false);
    expect(profile.grade).toBe("C");
    expect(profile.level).toBe(1);
    expect(profile.unlockedCount).toBe(0);
  });

  it("unlocks all 6 medals and awards S+ grade on an all-clear power day", () => {
    const stats = makeStats({
      tasksDone: 5,
      focusMinutes: 50,
      comboPeak: 5,
      habitsDone: 3,
      habitsTotal: 3,
      habitPercent: 100,
      streakDays: 5,
      totalCompleted: 40,
    });
    const profile = computePulseProfile(stats, 100, true);
    expect(profile.grade).toBe("S+");
    expect(profile.level).toBeGreaterThanOrEqual(5);
    expect(profile.unlockedCount).toBe(6);
    expect(profile.medals.every((m) => m.unlocked)).toBe(true);
  });

  it("scales level progress monotonically as totalCompleted grows", () => {
    const early = computePulseProfile(makeStats({ totalCompleted: 1 }), 0, false);
    const veteran = computePulseProfile(makeStats({ totalCompleted: 200, streakDays: 14 }), 0, false);
    expect(veteran.level).toBeGreaterThan(early.level);
    expect(veteran.levelTitleIndex).toBeGreaterThan(early.levelTitleIndex);
  });
});

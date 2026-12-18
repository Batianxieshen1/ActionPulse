import { describe, expect, it } from "vitest";
import { pickCompletionBurst, pickFocusVictory } from "../src/domain/milestones";

describe("pickCompletionBurst", () => {
  it("prioritizes all_clear victory tone when no pending tasks remain", () => {
    expect(
      pickCompletionBurst({ combo: 1, remainingPending: 0, completedTodayBefore: 0 }),
    ).toEqual({ kind: "all_clear", tone: "victory", combo: 1 });

    expect(
      pickCompletionBurst({ combo: 4, remainingPending: 0, completedTodayBefore: 3 }),
    ).toEqual({ kind: "all_clear", tone: "victory", combo: 4 });
  });

  it("returns combo tone when combo reaches 2 or higher with remaining tasks", () => {
    expect(
      pickCompletionBurst({ combo: 2, remainingPending: 3, completedTodayBefore: 1 }),
    ).toEqual({ kind: "combo", tone: "combo", combo: 2 });

    expect(
      pickCompletionBurst({ combo: 5, remainingPending: 1, completedTodayBefore: 4 }),
    ).toEqual({ kind: "combo", tone: "combo", combo: 5 });
  });

  it("awards first_spark on the first completion of the day", () => {
    expect(
      pickCompletionBurst({ combo: 1, remainingPending: 2, completedTodayBefore: 0 }),
    ).toEqual({ kind: "first_spark", tone: "pulse", combo: 1 });
  });

  it("falls back to normal pulse burst for subsequent non-combo completions", () => {
    expect(
      pickCompletionBurst({ combo: 1, remainingPending: 2, completedTodayBefore: 2 }),
    ).toEqual({ kind: "normal", tone: "pulse", combo: 1 });
  });
});

describe("pickFocusVictory", () => {
  it("labels 2-minute kickstart sessions as combo kickstart", () => {
    expect(pickFocusVictory({ kickstart: true, todayFocusMinutesAfter: 2 })).toEqual({
      kind: "kickstart",
      tone: "combo",
    });
    expect(pickFocusVictory({ kickstart: true, todayFocusMinutesAfter: 90 })).toEqual({
      kind: "kickstart",
      tone: "combo",
    });
  });

  it("upgrades regular focus completion to hour_milestone at 60+ cumulative minutes", () => {
    expect(pickFocusVictory({ kickstart: false, todayFocusMinutesAfter: 25 })).toEqual({
      kind: "focus_done",
      tone: "victory",
    });
    expect(pickFocusVictory({ kickstart: false, todayFocusMinutesAfter: 60 })).toEqual({
      kind: "hour_milestone",
      tone: "victory",
    });
  });
});

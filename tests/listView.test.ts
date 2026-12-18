import { describe, expect, it } from "vitest";
import { mergeLingeringOrder, resolveActiveTag } from "../src/domain/listView";
import type { Task } from "../src/domain/types";

function makeTask(id: string, manualRank: number): Task {
  return {
    id,
    title: `Task ${id}`,
    notes: "",
    importance: "medium",
    due: null,
    estimateMinutes: null,
    quadrant: null,
    tags: [],
    subtasks: [],
    done: false,
    completedAt: null,
    archived: false,
    manualRank,
    createdAt: "2026-12-18T00:00:00.000Z",
    updatedAt: 1000,
  };
}

describe("resolveActiveTag（标签筛选防死锁）", () => {
  it("选中的标签仍在可选列表中时保持不变", () => {
    expect(resolveActiveTag(["work", "life"], "work")).toBe("work");
  });

  it("最后一条带该标签的任务被完成或删除后自动回退为 null（全部）", () => {
    expect(resolveActiveTag(["life"], "work")).toBeNull();
    expect(resolveActiveTag([], "work")).toBeNull();
  });

  it("未选标签时始终返回 null", () => {
    expect(resolveActiveTag(["work"], null)).toBeNull();
  });
});

describe("mergeLingeringOrder（自动排序下打勾原位停留不跳序）", () => {
  it("即使 manualRank 与当前紧迫度顺序相反，划除期间也保持原位不重排", () => {
    // 模拟自动排序结果：[t-urgent(rank=30), t-mid(rank=10), t-low(rank=20)]
    // 用户刚勾选下标 1 的 t-mid，它已从 visible 中移除
    const tUrgent = makeTask("urgent", 30);
    const tMid = makeTask("mid", 10);
    const tLow = makeTask("low", 20);

    const rendered = mergeLingeringOrder([tUrgent, tLow], [{ task: tMid, index: 1 }]);
    expect(rendered.map((item) => item.task.id)).toEqual(["urgent", "mid", "low"]);
    expect(rendered.map((item) => item.leaving)).toEqual([false, true, false]);
  });

  it("若任务仍在 visible 中（例如撤销完成），不会重复渲染", () => {
    const t1 = makeTask("a", 0);
    const rendered = mergeLingeringOrder([t1], [{ task: t1, index: 0 }]);
    expect(rendered).toHaveLength(1);
    expect(rendered[0].leaving).toBe(false);
  });

  it("连续勾选多条任务时各自回到合理位置且不越界", () => {
    const t1 = makeTask("a", 50);
    const t2 = makeTask("b", 10);
    const t3 = makeTask("c", 20);
    const rendered = mergeLingeringOrder([t3], [
      { task: t2, index: 1 },
      { task: t1, index: 0 },
    ]);
    expect(rendered.map((item) => item.task.id)).toEqual(["a", "b", "c"]);
    expect(rendered.map((item) => item.leaving)).toEqual([true, true, false]);
  });
});

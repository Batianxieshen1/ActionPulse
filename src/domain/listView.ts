import type { Task } from "./types";

export interface LingeringEntry {
  task: Task;
  /** 勾选前在当前可见列表中的原位下标，用于原位保留 560ms 划除动画而不触发全表重排跳动。 */
  index: number;
}

export interface RenderedTaskItem {
  task: Task;
  leaving: boolean;
}

/**
 * 解析当前生效的标签筛选：
 * 如果用户先前选中的标签已经没有任何未完成任务（例如完成了该标签下最后一条任务），
 * 自动回退为 null（全部），避免列表卡死在空态且标签栏消失无法退出的死锁。
 */
export function resolveActiveTag(allTags: readonly string[], selectedTag: string | null): string | null {
  if (selectedTag === null) return null;
  return allTags.includes(selectedTag) ? selectedTag : null;
}

/**
 * 将「已完成但仍在 560ms 划除动画中」的条目按原位下标合并回可见列表。
 * 绝不按 manualRank 强行重排，确保智能紧迫度排序模式下打勾不会导致列表瞬间跳序。
 */
export function mergeLingeringOrder(
  visible: readonly Task[],
  lingering: readonly LingeringEntry[],
): RenderedTaskItem[] {
  const liveIds = new Set(visible.map((task) => task.id));
  const extra = lingering
    .filter((entry) => !liveIds.has(entry.task.id))
    .slice()
    .sort((a, b) => a.index - b.index);

  const out: RenderedTaskItem[] = visible.map((task) => ({ task, leaving: false }));
  if (extra.length === 0) return out;

  for (const entry of extra) {
    const pos = Math.max(0, Math.min(entry.index, out.length));
    out.splice(pos, 0, { task: entry.task, leaving: true });
  }
  return out;
}

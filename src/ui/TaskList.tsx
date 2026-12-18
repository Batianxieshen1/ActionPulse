import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Dices, Hand, Wand2 } from "lucide-react";
import { mergeLingeringOrder, resolveActiveTag, type LingeringEntry } from "../domain/listView";
import type { PriorityMode, Task } from "../domain/types";
import { urgencyScore } from "../domain/urgency";
import { collectTags, filterByTag } from "../store/taskStore";
import { useT } from "../i18n";
import { TaskCard } from "./TaskCard";
import { TaskCheck } from "./TaskCheck";

interface Props {
  tasks: Task[];
  today: string;
  manual: boolean;
  onModeChange: (mode: PriorityMode) => void;
  /** 窄屏无右侧台面时，在清单工具行保留盲盒入口。 */
  showDice?: boolean;
  onRollDice?: () => void;
  /** 新用户空态演示卡：累计完成不足 3 时为 true。 */
  showDemo: boolean;
  /** 示例卡打勾的正反馈由上层接线（礼花/音效），本组件不碰 feedback。 */
  onDemoToggle: (origin: { x: number; y: number }) => void;
  onToggle: (task: Task, origin?: { x: number; y: number }) => void;
  onFocusTask?: (taskId: string) => void;
  onToggleSubtask: (task: Task, subId: string, origin?: { x: number; y: number }) => void;
  onSetSubtasks: (task: Task, titles: string[]) => void;
  onBreakdown: (task: Task) => void;
  breakingDownId: string | null;
  onUpdate: (id: string, patch: Partial<Task>) => void;
  onRemove: (id: string) => void;
  onMove: (id: string, toIndex: number) => void;
}

/** 完成后让卡片多停留 560ms，好把「柔和弹性划除」演完再消失。 */
const LINGER_MS = 560;

export function TaskList({
  tasks,
  today,
  manual,
  onModeChange,
  showDice = false,
  onRollDice,
  showDemo,
  onDemoToggle,
  onToggle,
  onFocusTask,
  onToggleSubtask,
  onSetSubtasks,
  onBreakdown,
  breakingDownId,
  onUpdate,
  onRemove,
  onMove,
}: Props) {
  const t = useT();
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [lingering, setLingering] = useState<LingeringEntry[]>([]);
  const [demoDone, setDemoDone] = useState(false);
  const [filterTag, setFilterTag] = useState<string | null>(null);
  const timers = useRef(new Map<string, number>());

  useEffect(
    () => () => {
      for (const timer of timers.current.values()) window.clearTimeout(timer);
      timers.current.clear();
    },
    [],
  );

  const allTags = useMemo(() => collectTags(tasks), [tasks]);
  const activeTag = useMemo(() => resolveActiveTag(allTags, filterTag), [allTags, filterTag]);
  const visible = useMemo(() => filterByTag(tasks, activeTag), [tasks, activeTag]);

  const handleToggle = useCallback(
    (task: Task, origin?: { x: number; y: number }) => {
      if (!task.done) {
        const origIndex = visible.findIndex((entry) => entry.id === task.id);
        const index = origIndex >= 0 ? origIndex : visible.length;
        const prevTimer = timers.current.get(task.id);
        if (prevTimer !== undefined) window.clearTimeout(prevTimer);
        setLingering((current) => [
          ...current.filter((entry) => entry.task.id !== task.id),
          { task: { ...task, done: true }, index },
        ]);
        const timer = window.setTimeout(() => {
          setLingering((current) => current.filter((entry) => entry.task.id !== task.id));
          timers.current.delete(task.id);
        }, LINGER_MS);
        timers.current.set(task.id, timer);
      }
      onToggle(task, origin);
    },
    [onToggle, visible],
  );

  const rendered = useMemo(() => mergeLingeringOrder(visible, lingering), [visible, lingering]);

  if (tasks.length === 0 && lingering.length === 0) {
    // 面板空态刻意压成单行弱提示：完整叙事（能量环、语录、指引）在右侧台面，同屏不重复。
    // 新用户多给一张可交互的示例卡——礼花和音效这种东西，演示一次胜过描述十次。
    return (
      <div className="space-y-2.5">
        {showDemo ? (
          <div className="ap-card ap-reveal flex items-center gap-2.5 px-3 py-2.5">
            <TaskCheck
              checked={demoDone}
              label={demoDone ? t("list.demoDoneLabel") : t("list.demoLabel")}
              onToggle={(event) => {
                if (demoDone) return;
                const rect = event.currentTarget.getBoundingClientRect();
                onDemoToggle({
                  x: (rect.left + rect.width / 2) / window.innerWidth,
                  y: (rect.top + rect.height / 2) / window.innerHeight,
                });
                setDemoDone(true);
              }}
            />
            <div className="min-w-0 flex-1">
              <p className="ap-t-base font-medium">{demoDone ? t("list.demoDoneTitle") : t("list.demoTitle")}</p>
              <p className="ap-t-2xs mt-0.5 text-[var(--text-faint)]">
                {demoDone ? t("list.demoDoneSubtitle") : t("list.demoSubtitle")}
              </p>
            </div>
          </div>
        ) : null}
        <p className="px-2 py-1 text-center ap-t-xs leading-5 text-[var(--text-faint)]">
          {t("list.empty")}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-1.5 px-0.5">
        {allTags.length > 0 ? (
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label={t("list.tagFilter")}
          >
            <button
              type="button"
              className="ap-chip"
              data-tone={activeTag === null ? "today" : undefined}
              aria-pressed={activeTag === null}
              onClick={() => setFilterTag(null)}
            >
              {t("list.tagAll")}
            </button>
            {allTags.map((tag) => (
              <button
                key={tag}
                type="button"
                className="ap-chip"
                data-tone={activeTag === tag ? "today" : undefined}
                aria-pressed={activeTag === tag}
                onClick={() => setFilterTag((current) => (current === tag ? null : tag))}
              >
                #{tag}
              </button>
            ))}
          </div>
        ) : (
          <span className="ap-label px-1">
            {t("header.list")} · {tasks.length}
          </span>
        )}

        <div className="ml-auto flex items-center gap-1">
          {showDice && onRollDice && tasks.length >= 2 ? (
            <button
              type="button"
              className="ap-btn ap-btn--sm"
              data-variant="ghost"
              aria-label={t("header.dice")}
              title={t("header.diceTitle")}
              onClick={onRollDice}
            >
              <Dices size={12} />
            </button>
          ) : null}
          <button
            type="button"
            className="ap-btn ap-btn--sm"
            data-variant="ghost"
            data-active={manual ? "true" : undefined}
            aria-pressed={manual}
            title={manual ? t("header.manualTitle") : t("header.autoTitle")}
            onClick={() => onModeChange(manual ? "auto" : "manual")}
          >
            {manual ? <Hand size={11} /> : <Wand2 size={11} />}
            {manual ? t("header.manual") : t("header.auto")}
          </button>
        </div>
      </div>
      {rendered.length === 0 && tasks.length > 0 ? (
        <p className="px-2 py-1 text-center ap-t-xs leading-5 text-[var(--text-faint)]">
          {t("list.tagEmpty")}
        </p>
      ) : null}
      {rendered.map(({ task, leaving }, index) => (
        <div key={task.id} data-striking={leaving ? "true" : undefined} data-drop={dropIndex === index ? "true" : undefined}>
          <TaskCard
            task={task}
            score={manual ? null : urgencyScore(task, today)}
            rank={index}
            index={index}
            total={rendered.length}
            today={today}
            manual={manual}
            dragging={draggingId === task.id}
            onToggle={leaving ? () => undefined : handleToggle}
            onFocus={onFocusTask && !leaving ? (entry) => onFocusTask(entry.id) : undefined}
            onToggleSubtask={onToggleSubtask}
            onSetSubtasks={onSetSubtasks}
            onBreakdown={onBreakdown}
            breakingDown={breakingDownId === task.id}
            onUpdate={onUpdate}
            onRemove={onRemove}
            onMove={onMove}
            onDragStart={() => setDraggingId(task.id)}
            onDragEnd={() => {
              setDraggingId(null);
              setDropIndex(null);
            }}
            onDragOverCard={() => setDropIndex(index)}
            onDropCard={() => {
              if (draggingId && draggingId !== task.id) onMove(draggingId, index);
              setDraggingId(null);
              setDropIndex(null);
            }}
          />
        </div>
      ))}
    </div>
  );
}

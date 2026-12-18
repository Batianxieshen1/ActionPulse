import { useState } from "react";
import type { Quadrant, Task } from "../domain/types";
import { useT } from "../i18n";
import { TaskCard } from "./TaskCard";

export type QuadrantBoardMode = "full" | "inbox" | "stage";

interface Props {
  buckets: Record<Quadrant | "inbox", Task[]>;
  today: string;
  /** full = 手机/窄屏单栏全量；inbox = 桌面左侧收集箱；stage = 桌面右侧宽幅 2×2 四象限舞台。 */
  mode?: QuadrantBoardMode;
  onToggle: (task: Task, origin?: { x: number; y: number }) => void;
  onFocusTask?: (taskId: string) => void;
  onToggleSubtask: (task: Task, subId: string, origin?: { x: number; y: number }) => void;
  onSetSubtasks: (task: Task, titles: string[]) => void;
  onBreakdown: (task: Task) => void;
  breakingDownId: string | null;
  onUpdate: (id: string, patch: Partial<Task>) => void;
  onRemove: (id: string) => void;
  onSetQuadrant: (id: string, quadrant: Quadrant | null) => void;
}

/** 四象限看板（PRD §4 模块1）：支持跨栏拖拽归类，桌面端在右侧宽舞台展开 2×2 矩阵。 */
export function QuadrantBoard({
  buckets,
  today,
  mode = "full",
  onToggle,
  onFocusTask,
  onToggleSubtask,
  onSetSubtasks,
  onBreakdown,
  breakingDownId,
  onUpdate,
  onRemove,
  onSetQuadrant,
}: Props) {
  const t = useT();
  const cells: { id: Quadrant; title: string; hint: string }[] = [
    { id: "q1", title: t("quad.q1Title"), hint: t("quad.q1Hint") },
    { id: "q2", title: t("quad.q2Title"), hint: t("dormant.schedule") },
    { id: "q3", title: t("quad.q3Title"), hint: t("quad.q3Hint") },
    { id: "q4", title: t("quad.q4Title"), hint: t("dormant.consider") },
  ];
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const renderCell = (key: Quadrant | "inbox", title: string, hint: string) => {
    const list = buckets[key];
    return (
      <section
        key={key}
        className="ap-quad__cell"
        data-quad={key}
        data-drop={dropTarget === key ? "true" : undefined}
        onDragOver={(event) => {
          event.preventDefault();
          setDropTarget(key);
        }}
        onDragLeave={() => setDropTarget((current) => (current === key ? null : current))}
        onDrop={(event) => {
          event.preventDefault();
          const id = event.dataTransfer.getData("text/plain") || draggingId;
          if (id) onSetQuadrant(id, key === "inbox" ? null : key);
          setDraggingId(null);
          setDropTarget(null);
        }}
      >
        <header className="ap-quad__head">
          <span className="ap-quad__title">
            <i className="ap-quad__dot" aria-hidden="true" />
            <span>{title}</span>
          </span>
          <span className="ap-mono text-[var(--text-faint)]">{list.length}</span>
        </header>
        <p className="mb-2 ap-t-2xs text-[var(--text-faint)]">{hint}</p>
        <div className="space-y-2">
          {list.map((task, index) => (
            <div
              key={task.id}
              draggable
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("text/plain", task.id);
                setDraggingId(task.id);
              }}
              onDragEnd={() => setDraggingId(null)}
            >
              <TaskCard
                task={task}
                score={null}
                rank={index}
                index={index}
                total={list.length}
                today={today}
                manual
                hideQuadrantChip={key !== "inbox"}
                dragging={draggingId === task.id}
                onToggle={onToggle}
                onFocus={onFocusTask ? (entry) => onFocusTask(entry.id) : undefined}
                onToggleSubtask={onToggleSubtask}
                onSetSubtasks={onSetSubtasks}
                onBreakdown={onBreakdown}
                breakingDown={breakingDownId === task.id}
                onUpdate={onUpdate}
                onRemove={onRemove}
                onMove={() => undefined}
                onDragStart={() => setDraggingId(task.id)}
                onDragEnd={() => setDraggingId(null)}
                onDragOverCard={() => undefined}
                onDropCard={() => undefined}
              />
            </div>
          ))}
          {list.length === 0 ? (
            <p className="py-4 text-center ap-t-2xs text-[var(--text-faint)]">{t("quad.dropHere")}</p>
          ) : null}
        </div>
      </section>
    );
  };

  if (mode === "inbox") {
    const classified = buckets.q1.length + buckets.q2.length + buckets.q3.length + buckets.q4.length;
    return (
      <div className="space-y-2.5">
        {renderCell("inbox", t("quad.inbox"), t("quad.unclassified"))}
        <p className="px-1 ap-t-2xs text-[var(--text-faint)]">
          Q1–Q4 · {classified}
        </p>
      </div>
    );
  }

  if (mode === "stage") {
    const classified = buckets.q1.length + buckets.q2.length + buckets.q3.length + buckets.q4.length;
    return (
      <div className="ap-quad-stage">
        <header className="ap-quad-stage__header">
          <div>
            <span className="ap-label">EISENHOWER MATRIX</span>
            <h2 className="ap-t-lg mt-0.5 font-semibold tracking-tight">{t("header.board")}</h2>
          </div>
          <span className="ap-chip ap-mono">
            Q1 {buckets.q1.length} · Q2 {buckets.q2.length} · Q3 {buckets.q3.length} · Q4 {buckets.q4.length} · {classified}
          </span>
        </header>
        <div className="ap-quad ap-quad--stage">
          {cells.map((cell) => renderCell(cell.id, cell.title, cell.hint))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="ap-quad">
        {cells.map((cell) => renderCell(cell.id, cell.title, cell.hint))}
      </div>
      {renderCell("inbox", t("quad.inbox"), t("quad.unclassified"))}
    </div>
  );
}

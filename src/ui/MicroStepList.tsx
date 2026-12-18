import { useState } from "react";
import { Check, Loader2, Plus, Sparkles, Trash2, X } from "lucide-react";
import type { Task } from "../domain/types";
import { useT } from "../i18n";
import { TaskCheck } from "./TaskCheck";

interface Props {
  task: Task;
  onToggleSubtask: (subId: string, origin?: { x: number; y: number }) => void;
  onSetSubtasks: (titles: string[]) => void;
  onBreakdown: () => void;
  onHarvestTask?: (origin?: { x: number; y: number }) => void;
  breakingDown: boolean;
}

/** 微步拆解（PRD §4 模块3）：自动给一版草稿，用户再自由增删改。 */
export function MicroStepList({ task, onToggleSubtask, onSetSubtasks, onBreakdown, onHarvestTask, breakingDown }: Props) {
  const t = useT();
  const [draft, setDraft] = useState("");
  const doneCount = task.subtasks.filter((sub) => sub.done).length;
  const allStepsDone = task.subtasks.length > 0 && doneCount === task.subtasks.length && !task.done;

  const addStep = () => {
    const title = draft.trim();
    if (title.length === 0) return;
    onSetSubtasks([...task.subtasks.map((sub) => sub.title), title]);
    setDraft("");
  };

  return (
    <div className="mt-2 space-y-1">
      <div className="flex items-center justify-between gap-2">
        <span className="ap-label">
          {t("micro.label")} {task.subtasks.length > 0 ? `${doneCount}/${task.subtasks.length}` : ""}
        </span>
        <button
          type="button"
          className="ap-btn"
          style={{ padding: "3px 8px", fontSize: "var(--fs-xs)" }}
          disabled={breakingDown}
          onClick={onBreakdown}
          title={t("settings.aiNote")}
        >
          {breakingDown ? <Loader2 size={11} className="ap-spin" /> : <Sparkles size={11} />}
          {breakingDown ? t("micro.breaking") : task.subtasks.length > 0 ? t("micro.rebreak") : t("focus.autoBreakdown")}
        </button>
      </div>

      <ul className="space-y-1">
        {task.subtasks.map((sub, index) => (
          <li key={sub.id} className="group flex items-start gap-2">
            <span className="ap-mono pt-0.5 ap-t-2xs text-[var(--text-faint)]">{index + 1}</span>
            <TaskCheck
              checked={sub.done}
              size="sm"
              label={sub.done ? t("focus.subUndo", { title: sub.title }) : t("focus.subComplete", { title: sub.title })}
              onToggle={(event) => {
                const rect = event.currentTarget.getBoundingClientRect();
                onToggleSubtask(sub.id, {
                  x: (rect.left + rect.width / 2) / window.innerWidth,
                  y: (rect.top + rect.height / 2) / window.innerHeight,
                });
              }}
            />
            <span
              className={`flex-1 ap-t-sm leading-6 transition-colors duration-300 ${sub.done ? "opacity-55" : ""}`}
              style={sub.done ? { color: "var(--text-faint)", textDecoration: "line-through" } : undefined}
            >
              {sub.title}
            </span>
            <button
              type="button"
              aria-label={t("micro.remove", { title: sub.title })}
              className="ap-icon-btn opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
              style={{ width: 20, height: 20 }}
              onClick={() => onSetSubtasks(task.subtasks.filter((entry) => entry.id !== sub.id).map((entry) => entry.title))}
            >
              <X size={11} />
            </button>
          </li>
        ))}
      </ul>

      {allStepsDone && onHarvestTask ? (
        <div className="ap-harvest-bar">
          <span className="flex items-center gap-1.5 ap-t-xs font-medium text-[var(--pulse)]">
            <Sparkles size={12} />
            {t("reward.harvestHint")}
          </span>
          <button
            type="button"
            className="ap-btn ap-btn--sm"
            data-variant="primary"
            onClick={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              onHarvestTask({
                x: (rect.left + rect.width / 2) / window.innerWidth,
                y: (rect.top + rect.height / 2) / window.innerHeight,
              });
            }}
          >
            <Check size={12} strokeWidth={3} /> {t("reward.harvestAction")}
          </button>
        </div>
      ) : null}

      <div className="flex items-center gap-1.5">
        <input
          className="ap-input"
          style={{ padding: "5px 9px", fontSize: "var(--fs-sm)" }}
          placeholder={t("micro.addPlaceholder")}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              addStep();
            }
          }}
        />
        <button type="button" className="ap-icon-btn" aria-label={t("micro.add")} onClick={addStep}>
          <Plus size={14} />
        </button>
        {task.subtasks.length > 0 ? (
          <button
            type="button"
            className="ap-icon-btn"
            aria-label={t("micro.clear")}
            onClick={() => onSetSubtasks([])}
          >
            <Trash2 size={13} />
          </button>
        ) : null}
      </div>
    </div>
  );
}

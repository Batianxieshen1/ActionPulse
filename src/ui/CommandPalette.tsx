import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Dices,
  LayoutGrid,
  List,
  Moon,
  Search,
  Settings,
  Sparkles,
  Sun,
  Target,
  Trophy,
  X,
} from "lucide-react";
import type { Task } from "../domain/types";
import { urgencyScore } from "../domain/urgency";
import type { ResolvedTheme } from "../hooks/useTheme";
import { useT } from "../i18n";
import { UrgencyBadge } from "./UrgencyBadge";
import type { ViewMode } from "./Header";

interface Props {
  tasks: Task[];
  today: string;
  view: ViewMode;
  resolvedTheme: ResolvedTheme;
  onClose: () => void;
  onFocusTask: (taskId: string) => void;
  onToggleTask: (task: Task, origin?: { x: number; y: number }) => void;
  onEnterFocus: () => void;
  onRollDice: () => void;
  onViewChange: (view: ViewMode) => void;
  onToggleTheme: () => void;
  onOpenDebrief: () => void;
  onPreviewReward: (origin: { x: number; y: number }) => void;
  onOpenSettings: () => void;
}

type PaletteItem =
  | { kind: "task"; id: string; task: Task; score: number }
  | { kind: "cmd"; id: string; label: string; keywords: string; icon: "focus" | "dice" | "list" | "board" | "theme" | "debrief" | "preview" | "settings"; run: () => void };

/** ⌘K / Ctrl+K 全局闪电命令面板：秒搜任务直入聚焦，或一键触发高频操作。 */
export function CommandPalette({
  tasks,
  today,
  view,
  resolvedTheme,
  onClose,
  onFocusTask,
  onToggleTask,
  onEnterFocus,
  onRollDice,
  onViewChange,
  onToggleTheme,
  onOpenDebrief,
  onPreviewReward,
  onOpenSettings,
}: Props) {
  const t = useT();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const matchedTasks: PaletteItem[] = tasks
      .filter((task) => {
        if (!q) return true;
        const hay = `${task.title} ${task.notes} ${(task.tags ?? []).join(" ")}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 6)
      .map((task) => ({ kind: "task", id: `task-${task.id}`, task, score: urgencyScore(task, today) }));

    const allCmds: PaletteItem[] = [
      {
        kind: "cmd",
        id: "cmd-focus",
        label: t("palette.cmdFocus"),
        keywords: "focus 专注 聚焦 alt+f",
        icon: "focus",
        run: () => {
          onClose();
          onEnterFocus();
        },
      },
      {
        kind: "cmd",
        id: "cmd-dice",
        label: t("palette.cmdDice"),
        keywords: "dice 盲盒 随机 选一个",
        icon: "dice",
        run: () => {
          onClose();
          onRollDice();
        },
      },
      {
        kind: "cmd",
        id: "cmd-view",
        label: view === "list" ? t("palette.cmdBoard") : t("palette.cmdList"),
        keywords: "view board list 四象限 清单 看板",
        icon: view === "list" ? "board" : "list",
        run: () => {
          onViewChange(view === "list" ? "board" : "list");
          onClose();
        },
      },
      {
        kind: "cmd",
        id: "cmd-theme",
        label: t("palette.cmdTheme"),
        keywords: "theme dark light 主题 深色 浅色",
        icon: "theme",
        run: () => {
          onToggleTheme();
          onClose();
        },
      },
      {
        kind: "cmd",
        id: "cmd-debrief",
        label: t("palette.cmdDebrief"),
        keywords: "debrief report medals 战报 勋章 段位 海报",
        icon: "debrief",
        run: () => {
          onClose();
          onOpenDebrief();
        },
      },
      {
        kind: "cmd",
        id: "cmd-preview",
        label: t("palette.cmdPreview"),
        keywords: "preview confetti fx 特效 礼花 凯旋 试玩",
        icon: "preview",
        run: () => {
          onClose();
          onPreviewReward({ x: 0.5, y: 0.36 });
        },
      },
      {
        kind: "cmd",
        id: "cmd-settings",
        label: t("palette.cmdSettings"),
        keywords: "settings backup 同步 设置 备份",
        icon: "settings",
        run: () => {
          onClose();
          onOpenSettings();
        },
      },
    ];

    const matchedCmds = allCmds.filter((cmd) => {
      if (!q || cmd.kind !== "cmd") return true;
      return `${cmd.label} ${cmd.keywords}`.toLowerCase().includes(q);
    });

    return [...matchedTasks, ...matchedCmds];
  }, [
    tasks,
    today,
    query,
    view,
    t,
    onClose,
    onEnterFocus,
    onRollDice,
    onViewChange,
    onToggleTheme,
    onOpenDebrief,
    onPreviewReward,
    onOpenSettings,
  ]);

  const safeCursor = items.length === 0 ? 0 : Math.min(cursor, items.length - 1);

  const runItem = (item: PaletteItem) => {
    if (item.kind === "task") {
      onClose();
      onFocusTask(item.task.id);
    } else {
      item.run();
    }
  };

  const renderCmdIcon = (icon: Extract<PaletteItem, { kind: "cmd" }>["icon"]) => {
    switch (icon) {
      case "focus":
        return <Target size={14} className="text-[var(--pulse)]" />;
      case "dice":
        return <Dices size={14} className="text-[var(--tier-high)]" />;
      case "list":
        return <List size={14} />;
      case "board":
        return <LayoutGrid size={14} />;
      case "theme":
        return resolvedTheme === "dark" ? <Sun size={14} /> : <Moon size={14} />;
      case "debrief":
        return <Trophy size={14} className="text-[var(--pulse)]" />;
      case "preview":
        return <Sparkles size={14} className="text-[var(--pulse)]" />;
      case "settings":
        return <Settings size={14} />;
    }
  };

  const firstTaskIdx = items.findIndex((item) => item.kind === "task");
  const firstCmdIdx = items.findIndex((item) => item.kind === "cmd");

  return (
    <>
      <div className="fixed inset-0 z-[70]" style={{ background: "var(--scrim)" }} onClick={onClose} aria-hidden="true" />
      <div className="ap-palette-wrap" role="dialog" aria-modal="true" aria-label={t("palette.open")}>
        <div
          className="ap-palette"
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setCursor((prev) => (items.length === 0 ? 0 : (prev + 1) % items.length));
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setCursor((prev) => (items.length === 0 ? 0 : (prev - 1 + items.length) % items.length));
            } else if (event.key === "Enter" && items[safeCursor]) {
              event.preventDefault();
              runItem(items[safeCursor]);
            } else if (event.key === "Escape") {
              event.preventDefault();
              onClose();
            }
          }}
        >
          <div className="ap-palette__head">
            <Search size={15} className="shrink-0 text-[var(--pulse)]" aria-hidden="true" />
            <input
              ref={inputRef}
              className="ap-palette__input"
              placeholder={t("palette.placeholder")}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setCursor(0);
              }}
              aria-label={t("palette.placeholder")}
            />
            <button type="button" className="ap-icon-btn" style={{ width: 26, height: 26 }} aria-label={t("settings.close")} onClick={onClose}>
              <X size={14} />
            </button>
          </div>

          <div className="ap-scroll max-h-[380px] p-2">
            {items.length === 0 ? (
              <p className="py-8 text-center ap-t-sm text-[var(--text-faint)]">{t("palette.empty")}</p>
            ) : (
              <ul className="space-y-0.5" role="listbox">
                {items.map((item, idx) => (
                  <li key={item.id}>
                    {idx === firstTaskIdx ? (
                      <div className="ap-label px-2.5 pt-1.5 pb-1">{t("palette.tasks")}</div>
                    ) : null}
                    {idx === firstCmdIdx ? (
                      <div className="ap-label px-2.5 pt-2 pb-1">{t("palette.actions")}</div>
                    ) : null}

                    {item.kind === "task" ? (
                      <div
                        className="ap-palette__row"
                        data-selected={idx === safeCursor ? "true" : undefined}
                        onMouseEnter={() => setCursor(idx)}
                      >
                        <button
                          type="button"
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                          onClick={() => runItem(item)}
                        >
                          <Target size={13} className="shrink-0 text-[var(--pulse)]" />
                          <span className="min-w-0 flex-1 truncate ap-t-base">{item.task.title}</span>
                          <UrgencyBadge score={item.score} compact />
                        </button>
                        <button
                          type="button"
                          className="ap-icon-btn shrink-0"
                          style={{ width: 24, height: 24 }}
                          title={t("palette.doneTask")}
                          aria-label={t("palette.doneTask")}
                          onClick={(event) => {
                            event.stopPropagation();
                            const rect = event.currentTarget.getBoundingClientRect();
                            onToggleTask(item.task, {
                              x: (rect.left + rect.width / 2) / window.innerWidth,
                              y: (rect.top + rect.height / 2) / window.innerHeight,
                            });
                          }}
                        >
                          <Check size={12} strokeWidth={3} />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="ap-palette__row w-full text-left"
                        data-selected={idx === safeCursor ? "true" : undefined}
                        onMouseEnter={() => setCursor(idx)}
                        onClick={() => runItem(item)}
                      >
                        <span className="shrink-0 text-[var(--text-dim)]">{renderCmdIcon(item.icon)}</span>
                        <span className="min-w-0 flex-1 truncate ap-t-base">{item.label}</span>
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <footer className="flex items-center justify-between border-t border-[var(--line)] px-3.5 py-2 ap-t-2xs text-[var(--text-faint)]">
            <span className="flex items-center gap-2">
              <kbd className="ap-kbd">↑↓</kbd>
              <kbd className="ap-kbd">Enter</kbd>
              <kbd className="ap-kbd">Esc</kbd>
            </span>
            <span className="ap-mono">ActionPulse</span>
          </footer>
        </div>
      </div>
    </>
  );
}

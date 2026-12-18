import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { ArrowRight, Check, Clock, Dices, Flame, ListChecks, Moon, Target, Zap } from "lucide-react";
import { daysBetween, fromDateKey } from "../domain/dates";
import { weekActivity } from "../domain/debrief";
import { computeFeverState } from "../domain/ranks";
import type { DailyHabit, Task } from "../domain/types";
import { urgencyScore } from "../domain/urgency";
import { idleQuote } from "../feedback/quotes";
import { useCountUp } from "../hooks/useCountUp";
import { WEEKDAY_KEYS, useT, type TKey } from "../i18n";
import { formatTimerMs } from "./PomodoroTimer";
import { PulseLine } from "./PulseLine";
import { UrgencyBadge } from "./UrgencyBadge";

interface Props {
  focus: Task | null;
  upcoming: Task[];
  /** 全量任务（含已完成）：周能量条按 completedAt 派生每日完成数。 */
  tasks: Task[];
  today: string;
  beat: number;
  energy: { done: number; total: number; percent: number };
  streak: number;
  combo: number;
  lastCompletionAt?: number | null;
  totalCompleted: number;
  todayFocusMinutes?: number;
  habits: DailyHabit[];
  reduceMotion: boolean;
  onEnterFocus: () => void;
  onRollDice: () => void;
  onOpenDebrief: () => void;
  /** 「紧随其后」点某一条直接聚焦它 —— 复用盲盒的 pinnedTaskId 机制。 */
  onFocusTask: (taskId: string) => void;
  onToggle: (task: Task, origin?: { x: number; y: number }) => void;
}

const QUOTE_INTERVAL_MS = 9000;

/**
 * 桌面端 Bento 焦点主舞台：
 * 上层「焦点聚光卡」托举当下最该做的那一件事，
 * 下层双栏 Bento 底盘左右承接「紧随其后」与「本周节律 + 战报入口」，层次清晰、留白克制。
 */
export function IdleStage({
  focus,
  upcoming,
  tasks,
  today,
  beat,
  energy,
  streak,
  combo,
  lastCompletionAt = null,
  totalCompleted,
  todayFocusMinutes = 0,
  habits,
  reduceMotion,
  onEnterFocus,
  onRollDice,
  onOpenDebrief,
  onFocusTask,
  onToggle,
}: Props) {
  const t = useT();
  const [quoteSeed, setQuoteSeed] = useState(0);
  const [clockNow, setClockNow] = useState(() => Date.now());
  const [cursorSpot, setCursorSpot] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setQuoteSeed((value) => value + 1), QUOTE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (combo < 2 || lastCompletionAt === null) return;
    setClockNow(Date.now());
    const timer = window.setInterval(() => setClockNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [combo, lastCompletionAt]);

  const fever = useMemo(
    () => computeFeverState(combo, lastCompletionAt, clockNow),
    [combo, lastCompletionAt, clockNow],
  );
  const feverLabel =
    fever.tier === "overdrive"
      ? t("fever.overdrive")
      : fever.tier === "flow"
        ? t("fever.flow")
        : t("fever.warm");
  const pulseAmp =
    0.78 +
    Math.min(0.4, streak * 0.05) +
    (fever.tier === "overdrive" ? 0.35 : fever.tier === "flow" ? 0.2 : 0);

  const quote = useMemo(
    () => idleQuote(energy.percent, streak, quoteSeed * 1000 + 1000),
    [energy.percent, streak, quoteSeed],
  );

  const shownPercent = useCountUp(energy.percent, { disabled: reduceMotion });
  const week = useMemo(() => weekActivity(tasks, habits, today), [tasks, habits, today]);
  const weekMax = Math.max(...week.map((entry) => entry.count), 1);
  const weekBars = week.map((entry) => ({
    ...entry,
    label: t(WEEKDAY_KEYS[fromDateKey(entry.day).getDay()] as TKey),
  }));

  const focusSubTotal = focus?.subtasks.length ?? 0;
  const focusSubDone = focus ? focus.subtasks.filter((sub) => sub.done).length : 0;

  return (
    <div className="ap-bento-stage">
      {/* 顶部微光心电脉动：极低存在感的生命线 */}
      <div className="flex w-full items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <span className="ap-brand-dot" data-beat={beat > 0 ? "true" : undefined} aria-hidden="true" />
          <span className="ap-label">{t("stage.nowDoThis")}</span>
        </div>
        <div className="max-w-[200px] flex-1 opacity-75">
          <PulseLine beat={beat} height={22} amplitude={pulseAmp} />
        </div>
        <button
          type="button"
          className="ap-stage-pill"
          aria-label={t("energy.openDebrief")}
          title={t("energy.openDebriefTitle")}
          onClick={onOpenDebrief}
        >
          <span className="ap-mono font-semibold text-[var(--pulse)]">{shownPercent}%</span>
          <span className="ap-stage-pill__sep" aria-hidden="true">·</span>
          <span className="ap-mono">{energy.done}/{energy.total}</span>
          {streak > 0 ? (
            <>
              <span className="ap-stage-pill__sep" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-0.5 ap-mono">
                <Zap size={10} className="text-[var(--pulse)]" />
                {streak}
                {t("debrief.streakUnit")}
              </span>
            </>
          ) : null}
          {todayFocusMinutes > 0 ? (
            <>
              <span className="ap-stage-pill__sep" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 ap-mono text-[var(--text)]">
                <Clock size={10} className="text-[var(--pulse)]" />
                {t("stage.focusMinToday", { n: todayFocusMinutes })}
              </span>
            </>
          ) : null}
          {combo >= 2 ? (
            <>
              <span className="ap-stage-pill__sep" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-0.5 ap-mono text-[var(--tier-high)]">
                <Flame size={10} />x{combo}
              </span>
            </>
          ) : null}
        </button>
      </div>

      {/* 主视觉焦点聚光卡 */}
      {focus ? (
        <section
          className="ap-spotlight-card"
          data-fever={fever.tier !== "calm" ? fever.tier : undefined}
          style={
            cursorSpot && !reduceMotion
              ? ({
                  "--mx": `${cursorSpot.x.toFixed(1)}%`,
                  "--my": `${cursorSpot.y.toFixed(1)}%`,
                } as CSSProperties)
              : undefined
          }
          onPointerMove={(event) => {
            if (reduceMotion) return;
            const rect = event.currentTarget.getBoundingClientRect();
            setCursorSpot({
              x: ((event.clientX - rect.left) / rect.width) * 100,
              y: ((event.clientY - rect.top) / rect.height) * 100,
            });
          }}
          onPointerLeave={() => setCursorSpot(null)}
        >
          <div className="ap-spotlight-aura" aria-hidden="true" />
          {cursorSpot && !reduceMotion ? <div className="ap-spotlight-cursor" aria-hidden="true" /> : null}
          {fever.tier !== "calm" ? (
            <div className="ap-fever-bar" data-tier={fever.tier}>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 ap-t-xs font-semibold">
                  <Flame size={12} />
                  <span>{feverLabel}</span>
                  <span className="ap-mono">×{fever.activeCombo}</span>
                </span>
                <span className="ap-mono ap-t-2xs text-[var(--text-dim)]">
                  {t("fever.window", { time: formatTimerMs(fever.remainingMs) })}
                </span>
              </div>
              <div className="ap-fever-bar__track" aria-hidden="true">
                <span className="ap-fever-bar__fill" style={{ width: `${Math.round(fever.ratio * 100)}%` }} />
              </div>
            </div>
          ) : null}
          <div className="ap-spotlight-card__head">
            <span className="ap-spotlight-tag">
              <span className="ap-spotlight-tag__dot" aria-hidden="true" />
              #1 FOCUS
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <UrgencyBadge score={urgencyScore(focus, today)} />
              {focus.due ? (
                <span className="ap-chip" data-tone={focus.due < today ? "danger" : "today"}>
                  {focus.due < today
                    ? t("focus.overdue", { n: -daysBetween(today, focus.due) })
                    : focus.due === today
                      ? t("focus.dueToday")
                      : t("focus.dueIn", { n: daysBetween(today, focus.due) })}
                </span>
              ) : null}
              {focus.estimateMinutes !== null ? (
                <span className="ap-meta-item ap-mono">
                  {focus.estimateMinutes} {t("common.minute")}
                </span>
              ) : null}
            </div>
          </div>

          <div className="space-y-2.5 py-2">
            <h2 className="ap-spotlight-title">{focus.title}</h2>
            {focus.notes.trim().length > 0 ? (
              <p className="line-clamp-2 max-w-[56ch] ap-t-sm leading-6 text-[var(--text-dim)]">{focus.notes}</p>
            ) : null}
            {focusSubTotal > 0 ? (
              <div className="flex items-center gap-2 pt-1 ap-t-xs text-[var(--text-dim)]">
                <ListChecks size={13} className="text-[var(--pulse)]" />
                <span>{t("card.microsteps", { done: focusSubDone, total: focusSubTotal })}</span>
                <span className="ap-meter" style={{ width: 88, height: 4 }} aria-hidden="true">
                  <span
                    className="ap-meter__fill"
                    style={{ width: `${Math.round((focusSubDone / focusSubTotal) * 100)}%` }}
                  />
                </span>
              </div>
            ) : null}
          </div>

          <div className="ap-spotlight-card__foot">
            <div className="flex flex-wrap items-center gap-2.5">
              <button type="button" className="ap-btn ap-btn--cta" data-variant="primary" onClick={onEnterFocus}>
                <Target size={15} />
                <span>{t("stage.enterFocus")}</span>
                <kbd className="ap-kbd ap-kbd--accent">Alt+F</kbd>
              </button>
              <button
                type="button"
                className="ap-btn ap-btn--tall"
                onClick={(event) => {
                  const rect = event.currentTarget.getBoundingClientRect();
                  onToggle(focus, {
                    x: (rect.left + rect.width / 2) / window.innerWidth,
                    y: (rect.top + rect.height / 2) / window.innerHeight,
                  });
                }}
              >
                <Check size={15} strokeWidth={2.8} /> {t("stage.doneDirect")}
              </button>
            </div>
            {upcoming.length > 0 ? (
              <button
                type="button"
                className="ap-btn"
                data-variant="ghost"
                title={t("header.diceTitle")}
                aria-label={t("header.dice")}
                onClick={onRollDice}
              >
                <Dices size={14} /> {t("header.dice")}
              </button>
            ) : null}
          </div>
        </section>
      ) : (
        <section className="ap-spotlight-card ap-spotlight-card--empty">
          <div className="ap-empty-orb" aria-hidden="true">
            <Moon size={22} />
          </div>
          <h2 className="ap-t-xl font-semibold tracking-tight">{t("stage.emptyTitle")}</h2>
          <p className="max-w-[38ch] ap-t-sm leading-6 text-[var(--text-faint)]">{t("stage.emptyBody")}</p>
        </section>
      )}

      {/* 下层双栏 Bento 辅助底盘：左「紧随其后」 + 右「7 天节律与反思」 */}
      <div className="ap-bento-deck">
        <section className="ap-bento-tile">
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="ap-label">{t("stage.next")}</span>
            {upcoming.length > 0 ? (
              <button type="button" className="ap-btn ap-btn--sm" data-variant="ghost" onClick={onEnterFocus}>
                {t("stage.collectAll")} <ArrowRight size={11} />
              </button>
            ) : null}
          </div>
          {upcoming.length > 0 ? (
            <ul className="space-y-1.5">
              {upcoming.map((task, idx) => (
                <li key={task.id}>
                  <button
                    type="button"
                    className="ap-upnext-row group"
                    aria-label={t("stage.focusThis", { title: task.title })}
                    onClick={() => onFocusTask(task.id)}
                  >
                    <span className="ap-upnext-rank ap-mono">0{idx + 2}</span>
                    <span className="min-w-0 flex-1 truncate ap-t-base">{task.title}</span>
                    <span className="ap-mono ap-t-xs text-[var(--text-faint)]">
                      {String(urgencyScore(task, today)).padStart(2, "0")}
                    </span>
                    <ArrowRight
                      size={12}
                      className="shrink-0 text-[var(--text-faint)] opacity-60 transition-all group-hover:translate-x-0.5 group-hover:text-[var(--pulse)] group-hover:opacity-100"
                    />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-5 text-center ap-t-xs text-[var(--text-faint)]">{t("list.empty")}</p>
          )}
        </section>

        <section className="ap-bento-tile flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <span className="ap-label">{t("stage.week")}</span>
            <button
              type="button"
              className="ap-mono ap-t-2xs text-[var(--text-faint)] transition-colors hover:text-[var(--pulse)]"
              onClick={onOpenDebrief}
            >
              {t("stage.stats.total")} {totalCompleted} →
            </button>
          </div>

          <div className="ap-week ap-week--bento" role="img" aria-label={t("stage.week")}>
            {weekBars.map((entry) => (
              <div key={entry.day} className="ap-week__col" data-today={entry.isToday ? "true" : undefined}>
                <span className="ap-week__count ap-mono ap-t-2xs">{entry.count > 0 ? entry.count : ""}</span>
                <span
                  className="ap-week__bar"
                  style={{ height: `${Math.max(12, Math.round((entry.count / weekMax) * 100))}%` }}
                />
                <span className="ap-week__label">{entry.label}</span>
              </div>
            ))}
          </div>

          <p key={quote} className="ap-quote-swap border-t border-[var(--line)] pt-2.5 ap-t-xs leading-5 text-[var(--text-dim)]">
            {quote}
          </p>
        </section>
      </div>
    </div>
  );
}

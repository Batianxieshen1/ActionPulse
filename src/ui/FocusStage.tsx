import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Headphones, Loader2, Moon, Plus, RotateCcw, Shuffle, Sparkles, Trophy, Volume2, X, Zap } from "lucide-react";
import { daysBetween } from "../domain/dates";
import { isDoneToday } from "../domain/habits";
import { pickFocusVictory } from "../domain/milestones";
import type { DailyHabit, Task } from "../domain/types";
import { urgencyScore } from "../domain/urgency";
import { setAmbience, setAmbienceVolume, stopAmbience, type AmbienceMode } from "../feedback/ambience";
import { usePomodoro } from "../hooks/usePomodoro";
import { notifyTimerEnd } from "../feedback/notifications";
import { tr, useT, type TKey } from "../i18n";
import { formatTimerMs, PomodoroRing } from "./PomodoroTimer";
import { TaskCheck } from "./TaskCheck";
import { UrgencyBadge } from "./UrgencyBadge";

interface SharedProps {
  today: string;
  pomodoroMinutes: number;
  todayFocusMinutes?: number;
  /** 计时结束且页面在后台时推送系统通知（需用户已授权）。 */
  notificationsEnabled: boolean;
  onExit: () => void;
  onTimerFinish: (info: { minutes: number; kickstart: boolean }) => void;
  /** 结算专注时长，交给上层累计（按日聚合，多端取最大值）。 */
  onFocusMinutes: (minutes: number) => void;
}

interface TaskProps extends SharedProps {
  kind: "task";
  tasks: Task[];
  /** 盲盒掷中的任务：优先展示它，而不是永远展示第一名。 */
  pinnedId?: string | null;
  onToggle: (task: Task, origin?: { x: number; y: number }) => void;
  onToggleSubtask: (task: Task, subId: string, origin?: { x: number; y: number }) => void;
  onSetSubtasks?: (task: Task, titles: string[]) => void;
  onBreakdown: (task: Task) => void;
  breakingDown: boolean;
}

interface HabitProps extends SharedProps {
  kind: "habit";
  habit: DailyHabit | null;
  todayDone: boolean;
  onCompleteHabit: (id: string) => void;
}

type Props = TaskProps | HabitProps;

/** ⚡2 分钟破冰的时长（PRD-v2.1 模块二）。 */
const KICKSTART_MINUTES = 2;

const AMBIENCE_OPTIONS: { id: AmbienceMode; emoji: string; labelKey: TKey }[] = [
  { id: "off", emoji: "🔇", labelKey: "ambience.off" },
  { id: "rain", emoji: "🌧️", labelKey: "ambience.rain" },
  { id: "brown", emoji: "☕", labelKey: "ambience.brown" },
  { id: "waves", emoji: "🌊", labelKey: "ambience.waves" },
  { id: "alpha", emoji: "🧠", labelKey: "ambience.alpha" },
];

/**
 * 「只做一件事」决策破局器（PRD §4 模块2 + v2.1 模块二）。
 *
 * 计时器由本组件持有（而不是 PomodoroRing 内部），因为「2 分钟结束后一键续杯成 25 分钟」
 * 需要直接调用 \`start(25)\` 临时指定时长，不能让时长走一轮 props 再等渲染。
 */
export function FocusStage(props: Props) {
  const { today, pomodoroMinutes, todayFocusMinutes = 0, onExit, onTimerFinish, onFocusMinutes, notificationsEnabled } = props;
  const t = useT();
  const taskProps = props.kind === "task" ? props : null;
  const habitProps = props.kind === "habit" ? props : null;
  const tasks = taskProps?.tasks ?? [];
  const pinnedId = taskProps?.pinnedId ?? null;
  const onToggle = taskProps?.onToggle;
  const onToggleSubtask = taskProps?.onToggleSubtask;
  const onSetSubtasks = taskProps?.onSetSubtasks;
  const onBreakdown = taskProps?.onBreakdown;
  const breakingDown = taskProps?.breakingDown ?? false;
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [swapNote, setSwapNote] = useState(false);
  const [kickstart, setKickstart] = useState(false);
  const [victorySession, setVictorySession] = useState<{ minutes: number; kickstart: boolean } | null>(null);
  const [habitCompletedDay, setHabitCompletedDay] = useState<string | null>(null);
  const [ambience, setAmbienceMode] = useState<AmbienceMode>("off");
  const [ambienceVol, setAmbienceVol] = useState(0.45);
  const [stepDraft, setStepDraft] = useState("");

  const minutes = kickstart ? KICKSTART_MINUTES : pomodoroMinutes;

  // 结算专注时长：跑动中持续记录已跑时长；结束时结算；退出时结算未满一轮的零头
  const elapsedRef = useRef(0);
  const onFocusMinutesRef = useRef(onFocusMinutes);
  onFocusMinutesRef.current = onFocusMinutes;

  const runRef = useRef({ totalMs: 0, kickstart: false });
  const onTimerFinishRef = useRef(onTimerFinish);
  onTimerFinishRef.current = onTimerFinish;

  // 通知目标镜像：handleFinish 是空依赖 useCallback（走 ref 模式），
  // 用 ref 读取"当下的开关与任务标题"，不把它拖进依赖数组。
  const notifyRef = useRef<{ enabled: boolean; taskTitle: string | null }>({
    enabled: notificationsEnabled,
    taskTitle: null,
  });

  const handleFinish = useCallback(() => {
    const snapshot = runRef.current;
    const spent = Math.max(1, Math.round(snapshot.totalMs / 60_000));
    onFocusMinutesRef.current(spent);
    elapsedRef.current = 0; // 已结算，避免退出时重复计入
    setVictorySession({ minutes: spent, kickstart: snapshot.kickstart });
    onTimerFinishRef.current({ minutes: spent, kickstart: snapshot.kickstart });
    // 系统通知：仅有开关时尝试；是否真发由 notifyTimerEnd 内部检查
    // 「页面是否不可见 + 是否已授权」——页面在前台时音效与 toast 已足够。
    if (notifyRef.current.enabled) {
      const { taskTitle } = notifyRef.current;
      notifyTimerEnd(
        tr("notify.timerTitle"),
        taskTitle ? tr("notify.timerBody", { title: taskTitle }) : tr("toast.pomodoroEnd"),
      );
    }
  }, []);

  const timer = usePomodoro(minutes, handleFinish);
  runRef.current = { totalMs: timer.totalMs, kickstart };
  const isHabitDone = Boolean(
    habitProps &&
      (habitProps.todayDone ||
        (habitProps.habit && isDoneToday(habitProps.habit, today)) ||
        habitCompletedDay === today),
  );

  useEffect(() => {
    if (timer.status === "running") {
      elapsedRef.current = Math.max(elapsedRef.current, timer.elapsedMs);
    }
  }, [timer.status, timer.elapsedMs]);

  useEffect(
    () => () => {
      const minutesRun = Math.floor(elapsedRef.current / 60_000);
      if (minutesRun >= 1) onFocusMinutesRef.current(minutesRun);
      stopAmbience();
    },
    [],
  );

  // 切换声景与平滑音量调节
  const handleAmbiencePick = useCallback(
    (mode: AmbienceMode) => {
      setAmbienceMode(mode);
      setAmbience(mode, ambienceVol);
    },
    [ambienceVol],
  );

  const handleAmbienceVol = useCallback(
    (next: number) => {
      setAmbienceVol(next);
      setAmbienceVolume(next);
    },
    [],
  );

  const current = useMemo(() => {
    if (pinnedId && !dismissed.includes(pinnedId)) {
      const pinned = tasks.find((task) => task.id === pinnedId);
      if (pinned) return pinned;
    }
    return tasks.find((task) => !dismissed.includes(task.id)) ?? null;
  }, [tasks, dismissed, pinnedId]);

  // 倒计时期间同步浏览器标签页标题，切去写代码/查资料也能一眼看到剩余专注时间
  const focusSubject = habitProps?.habit?.title ?? current?.title ?? "";
  useEffect(() => {
    if (typeof document === "undefined") return;
    const prevTitle = document.title;
    if (timer.status === "running" || timer.status === "paused") {
      const clock = formatTimerMs(timer.remainingMs);
      const prefix = timer.status === "paused" ? "⏸" : "⏱";
      document.title = focusSubject
        ? `${prefix} ${clock} · ${focusSubject} — ActionPulse`
        : `${prefix} ${clock} — ActionPulse`;
    }
    return () => {
      document.title = prevTitle;
    };
  }, [timer.status, timer.remainingMs, focusSubject]);

  notifyRef.current = { enabled: notificationsEnabled, taskTitle: current?.title ?? null };

  const skip = useCallback(() => {
    if (!current) return;
    setDismissed((prev) => [...prev, current.id]);
    setVictorySession(null);
    setSwapNote(true);
    window.setTimeout(() => setSwapNote(false), 1600);
  }, [current]);

  const reset = useCallback(() => setDismissed([]), []);

  const switchMode = useCallback(
    (next: boolean) => {
      setKickstart(next);
      setVictorySession(null);
      timer.reset();
    },
    [timer],
  );

  const refill = useCallback(() => {
    setKickstart(false);
    setVictorySession(null);
    // 直接指定 25 分钟开始，无缝衔接；不必先改状态再等一轮渲染
    timer.start(pomodoroMinutes);
  }, [timer, pomodoroMinutes]);

  const dismissVictory = useCallback(() => {
    setVictorySession(null);
    timer.reset();
  }, [timer]);

  const completeCurrentHabit = useCallback(() => {
    if (!habitProps?.habit || habitProps.todayDone || isDoneToday(habitProps.habit, today) || habitCompletedDay === today) return;
    if (timer.status === "running") {
      elapsedRef.current = Math.max(elapsedRef.current, timer.elapsedMs);
      timer.pause();
    }
    setHabitCompletedDay(today);
    setVictorySession(null);
    habitProps.onCompleteHabit(habitProps.habit.id);
  }, [habitProps, today, habitCompletedDay, timer]);

  const renderVictoryPanel = (
    onCompletePrimary: (origin?: { x: number; y: number }) => void,
    primaryLabel: string,
  ) => {
    if (!victorySession) return null;
    const totalToday = Math.max(todayFocusMinutes, victorySession.minutes);
    const spec = pickFocusVictory({
      kickstart: victorySession.kickstart,
      todayFocusMinutesAfter: totalToday,
    });
    const stampText =
      spec.kind === "kickstart"
        ? t("reward.kickstartStamp")
        : spec.kind === "hour_milestone"
          ? t("reward.focusHourStamp")
          : t("reward.focusStamp");
    return (
      <div className="ap-victory-panel" data-tone={spec.tone} role="status" aria-live="polite">
        <div className="ap-victory-stamp">
          <Trophy size={13} />
          <span>{stampText}</span>
        </div>
        <div className="space-y-1 text-center">
          <p className="ap-mono ap-t-xl font-bold text-[var(--pulse)]">
            {t("reward.focusEarned", { n: victorySession.minutes })}
          </p>
          <p className="ap-t-xs text-[var(--text-dim)]">
            {t("reward.focusTotalToday", { n: totalToday })}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button
            type="button"
            className="ap-btn ap-btn--cta"
            data-variant="primary"
            onClick={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              onCompletePrimary({
                x: (rect.left + rect.width / 2) / window.innerWidth,
                y: (rect.top + rect.height / 2) / window.innerHeight,
              });
            }}
          >
            <Check size={15} strokeWidth={3} /> {primaryLabel}
          </button>
          <button type="button" className="ap-btn" onClick={refill}>
            <Zap size={13} />
            {victorySession.kickstart
              ? t("focus.refill", { n: pomodoroMinutes })
              : t("reward.focusAnother", { n: pomodoroMinutes })}
          </button>
          <button type="button" className="ap-btn" data-variant="ghost" onClick={dismissVictory}>
            <RotateCcw size={12} /> {t("reward.focusRest")}
          </button>
        </div>
      </div>
    );
  };

  const addInlineStep = useCallback(() => {
    if (!current || !onSetSubtasks) return;
    const title = stepDraft.trim();
    if (title.length === 0) return;
    onSetSubtasks(current, [...current.subtasks.map((sub) => sub.title), title]);
    setStepDraft("");
  }, [current, onSetSubtasks, stepDraft]);

  const renderAmbienceDock = () => (
    <div className="ap-ambience-dock" role="group" aria-label={t("ambience.label")}>
      <div className="flex flex-wrap items-center justify-center gap-1">
        <span className="inline-flex items-center gap-1 pr-1 ap-t-2xs text-[var(--text-faint)]">
          <Headphones size={12} />
          <span className="hidden sm:inline">{t("ambience.label")}</span>
        </span>
        {AMBIENCE_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            className="ap-btn ap-btn--sm"
            data-variant="ghost"
            data-active={ambience === opt.id ? "true" : undefined}
            aria-pressed={ambience === opt.id}
            onClick={() => handleAmbiencePick(opt.id)}
          >
            <span aria-hidden="true">{opt.emoji}</span>
            <span>{t(opt.labelKey)}</span>
          </button>
        ))}
      </div>
      {ambience !== "off" ? (
        <div className="mt-2 flex items-center justify-center gap-2">
          <Volume2 size={12} className="text-[var(--pulse)]" aria-hidden="true" />
          <input
            type="range"
            min={0.05}
            max={1}
            step={0.05}
            value={ambienceVol}
            onChange={(event) => handleAmbienceVol(Number(event.target.value))}
            aria-label={t("ambience.volume")}
            className="w-28 accent-[var(--pulse)]"
          />
          <span className="ap-mono w-7 ap-t-2xs text-[var(--text-faint)]">{Math.round(ambienceVol * 100)}</span>
        </div>
      ) : null}
    </div>
  );

  const dueText = (() => {
    if (!current?.due) return null;
    const diff = daysBetween(today, current.due);
    if (diff < 0) return t("focus.overdue", { n: -diff });
    if (diff === 0) return t("focus.dueToday");
    if (diff === 1) return t("focus.dueTomorrow");
    return t("focus.dueIn", { n: diff });
  })();

  return (
    <div className="ap-overlay" role="dialog" aria-modal="true" aria-label="聚焦当下">
      {/* Wave 3：氛围光晕——随呼吸明灭的柠檬色薄雾，让聚焦台面不是一块死黑 */}
      <div className="ap-focus-aura" aria-hidden="true" />
      <header className="flex items-center justify-between px-5 py-4 sm:px-8">
        <div className="flex items-center gap-2">
          <span className="ap-label">{t("focus.title")}</span>
          <span className="ap-mono ap-t-xs text-[var(--text-faint)]">/ {t("focus.onlyOne")}</span>
        </div>
        <button type="button" className="ap-btn" data-variant="ghost" onClick={onExit}>
          <X size={14} /> {t("focus.exit")}
          <kbd className="ap-kbd hidden sm:inline-flex">Esc</kbd>
        </button>
      </header>

      <div className="flex flex-1 items-center justify-center overflow-y-auto px-5 pb-10 sm:px-8">
        {habitProps ? (
          habitProps.habit ? (
            <div className="ap-focus-card w-full max-w-[560px] space-y-7 text-center">
              <div className="space-y-3">
                <span className="ap-chip">{t("focus.habitChip")}</span>
                <div aria-hidden="true" className="text-4xl">{habitProps.habit.emoji}</div>
                <h1 className="ap-t-xl leading-[1.3] font-semibold tracking-tight sm:ap-t-2xl">
                  {habitProps.habit.title}
                </h1>
                <p className="ap-label">{t("focus.habitIntro")}</p>
              </div>

              {isHabitDone ? (
                <div className="space-y-4" role="status" aria-live="polite">
                  <p className="ap-t-md text-[var(--pulse)]">{t("focus.habitDone")}</p>
                  <button type="button" className="ap-btn" data-variant="primary" onClick={onExit}>
                    {t("focus.backToList")}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="ap-btn mx-auto ap-btn--cta"
                  data-variant="primary"
                  onClick={completeCurrentHabit}
                >
                  <Check size={16} strokeWidth={3} /> {t("focus.habitComplete")}
                </button>
              )}

              <div className="flex flex-col items-center gap-3 pt-1">
                <div className="flex rounded-[10px] border border-[var(--line)] p-0.5">
                  <button
                    type="button"
                    className="ap-btn ap-btn--sm"
                    data-variant="ghost"
                    data-active={kickstart ? undefined : "true"}
                    disabled={isHabitDone}
                    onClick={() => switchMode(false)}
                  >
                    {t("focus.minutes", { n: pomodoroMinutes })}
                  </button>
                  <button
                    type="button"
                    className="ap-btn ap-btn--sm"
                    data-variant="ghost"
                    data-active={kickstart ? "true" : undefined}
                    disabled={isHabitDone}
                    onClick={() => switchMode(true)}
                  >
                    <Zap size={12} /> {t("focus.kickstart")}
                  </button>
                </div>

                {kickstart && timer.status === "idle" && !isHabitDone ? (
                  <p className="max-w-[38ch] text-center ap-t-sm leading-6 text-[var(--text-faint)]">
                    {t("focus.kickstartHint")}
                  </p>
                ) : null}

                {victorySession && !isHabitDone ? (
                  renderVictoryPanel(() => completeCurrentHabit(), t("focus.habitComplete"))
                ) : (
                  <PomodoroRing
                    timer={timer}
                    label={t("focus.minutes", { n: minutes })}
                    size={164}
                    disabled={isHabitDone}
                  />
                )}
                {!isHabitDone ? renderAmbienceDock() : null}
              </div>
            </div>
          ) : (
            <div className="max-w-[380px] space-y-4 text-center">
              <Moon size={26} className="mx-auto text-[var(--text-faint)]" />
              <p className="ap-t-md">{t("focus.habitUnavailable")}</p>
              <p className="ap-t-sm text-[var(--text-faint)]">{t("focus.habitUnavailableBody")}</p>
              <button type="button" className="ap-btn" data-variant="primary" onClick={onExit}>
                {t("focus.backToList")}
              </button>
            </div>
          )
        ) : current ? (
          <div className="ap-focus-card w-full max-w-[600px] space-y-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <UrgencyBadge score={urgencyScore(current, today)} />
                {dueText ? (
                  <span className="ap-chip" data-tone={current.due && current.due < today ? "danger" : "today"}>
                    {dueText}
                  </span>
                ) : null}
                {current.estimateMinutes !== null ? (
                  <span className="ap-chip">{t("focus.estimate", { n: current.estimateMinutes })}</span>
                ) : null}
              </div>

              <h1 className="ap-t-xl leading-[1.3] font-semibold tracking-tight sm:ap-t-2xl">
                {current.title}
              </h1>

              {current.notes.trim().length > 0 ? (
                <p className="max-w-[46ch] ap-t-base leading-6 text-[var(--text-dim)]">{current.notes}</p>
              ) : null}
            </div>

            {current.subtasks.length > 0 ? (
              <div className="space-y-2.5">
                <ul className="space-y-2">
                  {current.subtasks.map((sub, index) => (
                    <li key={sub.id} className="flex items-center gap-3">
                      <span className="ap-mono w-4 text-right ap-t-xs text-[var(--text-faint)]">{index + 1}</span>
                      <TaskCheck
                        checked={sub.done}
                        label={sub.done ? t("focus.subUndo", { title: sub.title }) : t("focus.subComplete", { title: sub.title })}
                        onToggle={(event) => {
                          const rect = event.currentTarget.getBoundingClientRect();
                          onToggleSubtask?.(current, sub.id, {
                            x: (rect.left + rect.width / 2) / window.innerWidth,
                            y: (rect.top + rect.height / 2) / window.innerHeight,
                          });
                        }}
                      />
                      <span
                        className="ap-t-md"
                        style={sub.done ? { color: "var(--text-faint)", textDecoration: "line-through" } : undefined}
                      >
                        {sub.title}
                      </span>
                    </li>
                  ))}
                </ul>
                {current.subtasks.every((sub) => sub.done) && !victorySession ? (
                  <div className="ap-harvest-bar">
                    <span className="flex items-center gap-1.5 ap-t-xs font-medium text-[var(--pulse)]">
                      <Sparkles size={13} />
                      {t("reward.harvestHint")}
                    </span>
                    <button
                      type="button"
                      className="ap-btn ap-btn--sm"
                      data-variant="primary"
                      onClick={(event) => {
                        const rect = event.currentTarget.getBoundingClientRect();
                        onToggle?.(current, {
                          x: (rect.left + rect.width / 2) / window.innerWidth,
                          y: (rect.top + rect.height / 2) / window.innerHeight,
                        });
                        setDismissed([]);
                        setVictorySession(null);
                      }}
                    >
                      <Check size={12} strokeWidth={3} /> {t("reward.harvestAction")}
                    </button>
                  </div>
                ) : null}
                {onSetSubtasks ? (
                  <div className="flex items-center gap-1.5 pt-0.5">
                    <input
                      className="ap-input ap-input--sm"
                      placeholder={t("focus.addStepInline")}
                      value={stepDraft}
                      onChange={(event) => setStepDraft(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                          event.preventDefault();
                          addInlineStep();
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="ap-icon-btn"
                      aria-label={t("micro.add")}
                      onClick={addInlineStep}
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="ap-t-sm leading-6 text-[var(--text-faint)]">
                  {t("focus.noSteps")}
                </p>
                <button
                  type="button"
                  className="ap-btn"
                  disabled={breakingDown}
                  onClick={() => onBreakdown?.(current)}
                >
                  {breakingDown ? <Loader2 size={13} className="ap-spin" /> : <Sparkles size={13} />}
                  {breakingDown ? t("focus.breakingDown") : t("focus.autoBreakdown")}
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                className="ap-btn ap-btn--cta"
                data-variant="primary"
                onClick={(event) => {
                  const rect = event.currentTarget.getBoundingClientRect();
                  onToggle?.(current, {
                    x: (rect.left + rect.width / 2) / window.innerWidth,
                    y: (rect.top + rect.height / 2) / window.innerHeight,
                  });
                  setDismissed([]);
                  setVictorySession(null);
                }}
              >
                <Check size={16} strokeWidth={3} /> {t("focus.done")}
              </button>
              <button type="button" className="ap-btn" onClick={skip}>
                <Shuffle size={14} /> {t("focus.notThis")}
              </button>
              {swapNote ? (
                <span className="ap-label" style={{ color: "var(--tier-high)" }}>
                  {t("focus.swapped")}
                </span>
              ) : null}
            </div>

            <div className="flex flex-col items-center gap-3 pt-1">
              <div className="flex rounded-[10px] border border-[var(--line)] p-0.5">
                <button
                  type="button"
                  className="ap-btn ap-btn--sm"
                  data-variant="ghost"
                  data-active={kickstart ? undefined : "true"}
                  onClick={() => switchMode(false)}
                >
                  {t("focus.minutes", { n: pomodoroMinutes })}
                </button>
                <button
                  type="button"
                  className="ap-btn ap-btn--sm"
                  data-variant="ghost"
                  data-active={kickstart ? "true" : undefined}
                  onClick={() => switchMode(true)}
                >
                  <Zap size={12} /> {t("focus.kickstart")}
                </button>
              </div>

              {kickstart && timer.status === "idle" ? (
                <p className="max-w-[38ch] text-center ap-t-sm leading-6 text-[var(--text-faint)]">
                  {t("focus.kickstartHint")}
                </p>
              ) : null}

              {victorySession ? (
                renderVictoryPanel(
                  (origin) => {
                    onToggle?.(current, origin);
                    setDismissed([]);
                    setVictorySession(null);
                  },
                  t("reward.focusCompleteTask"),
                )
              ) : (
                <PomodoroRing timer={timer} label={t("focus.minutes", { n: minutes })} size={164} />
              )}
              {renderAmbienceDock()}
            </div>
          </div>
        ) : tasks.length === 0 ? (
          // tasks 是待办池：空 = 全部完成，不是被跳过。两种到达路径的文案必须分开，
          // 否则用户刚清空清单，屏幕却说他「跳过了一切」。
          <div className="max-w-[380px] space-y-4 text-center">
            <Moon size={26} className="mx-auto text-[var(--text-faint)]" />
            <p className="ap-t-md">{t("focus.allDoneTitle")}</p>
            <p className="ap-t-sm leading-6 text-[var(--text-faint)]">{t("focus.allDoneBody")}</p>
            <div className="flex justify-center gap-2">
              <button type="button" className="ap-btn" data-variant="primary" onClick={onExit}>
                {t("focus.backToList")}
              </button>
            </div>
          </div>
        ) : (
          <div className="max-w-[380px] space-y-4 text-center">
            <Moon size={26} className="mx-auto text-[var(--text-faint)]" />
            <p className="ap-t-md">{t("focus.skippedTitle")}</p>
            <p className="ap-t-sm leading-6 text-[var(--text-faint)]">{t("focus.skippedBody")}</p>
            <div className="flex justify-center gap-2">
              <button type="button" className="ap-btn" onClick={reset}>
                <Shuffle size={13} /> {t("focus.review")}
              </button>
              <button type="button" className="ap-btn" data-variant="primary" onClick={onExit}>
                {t("focus.backToList")}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

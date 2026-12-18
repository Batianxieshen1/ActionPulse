import { useMemo, useRef, useState } from "react";
import { CornerDownLeft, HelpCircle, Plus } from "lucide-react";
import { addDays, daysBetween } from "../domain/dates";
import { parseCapture } from "../domain/nlp";
import type { Importance } from "../domain/types";
import { tr, useT } from "../i18n";

interface Props {
  today: string;
  onAdd: (
    title: string,
    patch?: {
      importance?: Importance;
      due?: string | null;
      estimateMinutes?: number | null;
      tags?: string[];
    },
  ) => void;
}

const ESTIMATE_PRESETS = [5, 15, 30, 60];

function dueLabel(due: string, today: string): string {
  const diff = daysBetween(today, due);
  if (diff === 0) return tr("common.today");
  if (diff === 1) return tr("common.tomorrow");
  if (diff === 2) return tr("common.dayAfter");
  if (diff < 0) return due;
  return tr("card.dueIn", { n: diff });
}

/**
 * 渐进式快速捕捉：
 * 平时仅展示极简一行输入框，聚焦或输入草稿时才展开下方属性选项；
 * 语法说明按需点 `?` 查看，彻底告别常驻表单噪音。
 */
export function QuickAdd({ today, onAdd }: Props) {
  const t = useT();
  const importanceLabel: Record<Importance, string> = {
    high: t("quick.impHigh"),
    medium: t("quick.impMed"),
    low: t("quick.impLow"),
  };
  const shellRef = useRef<HTMLDivElement>(null);
  const [title, setTitle] = useState("");
  const [importance, setImportance] = useState<Importance>("medium");
  const [due, setDue] = useState<string>("");
  const [estimate, setEstimate] = useState<string>("");
  const [focused, setFocused] = useState(false);
  const [showSyntax, setShowSyntax] = useState(false);

  const parsed = useMemo(() => parseCapture(title, today), [title, today]);
  const parsedAnything =
    parsed.importance !== undefined ||
    parsed.due !== undefined ||
    parsed.estimateMinutes !== undefined ||
    parsed.tags !== undefined;
  const expanded = focused || title.trim().length > 0 || showSyntax;

  const submit = () => {
    const value = parsed.title.trim();
    if (value.length === 0) return;
    onAdd(value, {
      importance: parsed.importance ?? importance,
      due: parsed.due ?? (due === "" ? null : due),
      estimateMinutes: parsed.estimateMinutes ?? (estimate === "" ? null : Number(estimate)),
      tags: parsed.tags,
    });
    setTitle("");
    setShowSyntax(false);
  };

  return (
    <div
      ref={shellRef}
      className="ap-quick-shell"
      data-expanded={expanded ? "true" : undefined}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        const next = event.relatedTarget as Node | null;
        if (!next || !shellRef.current?.contains(next)) {
          setFocused(false);
          if (title.trim().length === 0) setShowSyntax(false);
        }
      }}
    >
      <div className="ap-cmd-row relative">
        <Plus size={14} className="ap-cmd-icon pointer-events-none" aria-hidden="true" />
        <input
          className="ap-input ap-cmd-input"
          data-ap-quick-input="true"
          placeholder={t("quick.placeholder")}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              event.preventDefault();
              submit();
            }
            if (event.key === "Escape") {
              setFocused(false);
              setShowSyntax(false);
              (event.currentTarget as HTMLInputElement).blur();
            }
          }}
          aria-label={t("quick.title")}
        />
        {title.trim().length > 0 ? (
          <button
            type="button"
            className="ap-icon-btn absolute top-1/2 right-1.5 -translate-y-1/2"
            data-active="true"
            style={{ width: 28, height: 28 }}
            aria-label={t("common.addTask")}
            onClick={submit}
          >
            <CornerDownLeft size={13} />
          </button>
        ) : !expanded ? (
          <kbd className="ap-kbd pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 sm:inline-flex" aria-hidden="true">
            Alt+N
          </kbd>
        ) : null}
      </div>

      {parsedAnything ? (
        <div className="mt-2 flex flex-wrap items-center gap-1.5" aria-live="polite">
          <span className="ap-label">{t("quick.parsedAs")}</span>
          {parsed.importance ? (
            <span className="ap-chip" data-tone={parsed.importance === "high" ? "warn" : undefined}>
              {importanceLabel[parsed.importance]}
            </span>
          ) : null}
          {parsed.due ? (
            <span className="ap-chip" data-tone="today">
              {dueLabel(parsed.due, today)}
            </span>
          ) : null}
          {parsed.estimateMinutes !== undefined ? (
            <span className="ap-chip">{parsed.estimateMinutes} {t("common.minute")}</span>
          ) : null}
          {(parsed.tags ?? []).map((tag) => (
            <span key={tag} className="ap-chip">
              #{tag}
            </span>
          ))}
        </div>
      ) : null}

      {expanded ? (
        <div className="mt-2 space-y-1.5 ap-reveal">
          <div className="flex flex-wrap items-center gap-1.5">
            <select
              className="ap-select ap-t-xs"
              style={{ opacity: parsed.importance !== undefined ? 0.45 : undefined }}
              disabled={parsed.importance !== undefined}
              title={parsed.importance !== undefined ? t("quick.takenOver") : undefined}
              value={importance}
              onChange={(event) => setImportance(event.target.value as Importance)}
              aria-label={t("quick.impLabel")}
            >
              <option value="high">{t("quick.impHigh")}</option>
              <option value="medium">{t("quick.impMed")}</option>
              <option value="low">{t("quick.impLow")}</option>
            </select>

            <select
              className="ap-select ap-t-xs"
              style={{ opacity: parsed.due !== undefined ? 0.45 : undefined }}
              disabled={parsed.due !== undefined}
              title={parsed.due !== undefined ? t("quick.takenOver") : undefined}
              value={due}
              onChange={(event) => setDue(event.target.value)}
              aria-label={t("quick.dueLabel")}
            >
              <option value="">{t("quick.noDue")}</option>
              <option value={today}>{t("common.today")}</option>
              <option value={addDays(today, 1)}>{t("common.tomorrow")}</option>
              <option value={addDays(today, 3)}>{t("quick.due3d")}</option>
              <option value={addDays(today, 7)}>{t("quick.due1w")}</option>
            </select>

            <select
              className="ap-select ap-t-xs"
              style={{ opacity: parsed.estimateMinutes !== undefined ? 0.45 : undefined }}
              disabled={parsed.estimateMinutes !== undefined}
              title={parsed.estimateMinutes !== undefined ? t("quick.takenOver") : undefined}
              value={estimate}
              onChange={(event) => setEstimate(event.target.value)}
              aria-label={t("quick.estimateLabel")}
            >
              <option value="">{t("common.untimed")}</option>
              {ESTIMATE_PRESETS.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {minutes} {t("common.minute")}
                </option>
              ))}
              <option value={120}>2 {t("common.hour")}</option>
            </select>

            <button
              type="button"
              className="ap-icon-btn ml-auto"
              style={{ width: 26, height: 26 }}
              data-active={showSyntax ? "true" : undefined}
              aria-expanded={showSyntax}
              aria-label={t("quick.hint")}
              title={t("quick.hint")}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setShowSyntax((value) => !value)}
            >
              <HelpCircle size={13} />
            </button>
          </div>

          {showSyntax ? (
            <p className="ap-t-2xs leading-5 text-[var(--text-faint)]">
              {t("quick.hint")}<code className="ap-mono">!高</code>/<code className="ap-mono">!high</code>{" "}
              <code className="ap-mono">!中</code> <code className="ap-mono">!低</code> · <code className="ap-mono">今天</code>{" "}
              <code className="ap-mono">明天</code> <code className="ap-mono">周三</code> ·{" "}
              <code className="ap-mono">15m</code> <code className="ap-mono">~1h</code> ·{" "}
              <code className="ap-mono">#工作</code>
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

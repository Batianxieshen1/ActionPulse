import { Flame, Zap } from "lucide-react";
import { useT } from "../i18n";

interface Props {
  done: number;
  total: number;
  percent: number;
  combo: number;
  streak: number;
  beat?: number;
  /** 点击打开今日战报。 */
  onOpenDebrief: () => void;
}

/** 紧凑单行能量摘要：进度数字 + 连续天数 + 连击，整块可点开今日战报。 */
export function EnergyBar({ done, total, percent, combo, streak, beat = 0, onOpenDebrief }: Props) {
  const t = useT();
  return (
    <button
      type="button"
      className="group flex min-w-0 items-center gap-2 rounded-lg py-0.5 text-left transition-colors hover:text-[var(--text)]"
      aria-label={t("energy.openDebrief")}
      title={t("energy.openDebriefTitle")}
      onClick={onOpenDebrief}
    >
      <span className="ap-mono ap-t-xs font-medium text-[var(--text-dim)] group-hover:text-[var(--text)]">
        {done}/{total}
      </span>
      <span
        className="ap-meter"
        style={{ width: 64, height: 4 }}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-label={t("energy.done")}
      >
        <span className="ap-meter__fill" style={{ width: `${percent}%` }} />
        {beat > 0 ? <span key={beat} className="ap-meter__flash" aria-hidden="true" /> : null}
      </span>
      {streak > 0 ? (
        <span className="inline-flex items-center gap-0.5 ap-mono ap-t-2xs text-[var(--pulse)]" title={t("energy.streakTitle", { n: streak })}>
          <Zap size={10} />
          {streak}
          {t("debrief.streakUnit")}
        </span>
      ) : null}
      {combo >= 2 ? (
        <span className="ap-combo" style={{ padding: "1px 6px", fontSize: "var(--fs-2xs)" }} data-hot={combo >= 3 ? "true" : undefined} title={t("energy.comboTitle", { n: combo })}>
          <Flame size={10} />
          <span className="ap-mono">x{combo}</span>
        </span>
      ) : null}
    </button>
  );
}

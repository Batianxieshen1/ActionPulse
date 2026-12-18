import { ChevronsLeft, LayoutGrid, List, Moon, Search, Settings, Sun } from "lucide-react";
import type { ResolvedTheme } from "../hooks/useTheme";
import { useT } from "../i18n";

export type ViewMode = "list" | "board";

interface Props {
  beat: number;
  syncStatus: string;
  syncTitle: string;
  onSyncClick: () => void;
  view: ViewMode;
  canHide: boolean;
  resolvedTheme: ResolvedTheme;
  onViewChange: (view: ViewMode) => void;
  onHide: () => void;
  onOpenPalette?: () => void;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
}

/** 极简单行顶栏：品牌脉搏点 + 视图切换（清单/四象限）+ 闪电搜索 + 一键深浅主题 + 设置（桌面附收起按钮）。 */
export function Header({
  beat,
  syncStatus,
  syncTitle,
  onSyncClick,
  view,
  canHide,
  resolvedTheme,
  onViewChange,
  onHide,
  onOpenPalette,
  onToggleTheme,
  onOpenSettings,
}: Props) {
  const t = useT();
  const active = (value: boolean) => (value ? "true" : undefined);

  return (
    <header className="shrink-0 border-b border-[var(--line)] px-3.5 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="ap-brand-dot" data-beat={beat > 0 ? "true" : undefined} aria-hidden="true" />
          <h1 className="ap-t-base leading-tight font-semibold tracking-tight whitespace-nowrap">ActionPulse</h1>
          {syncStatus !== "idle" ? (
            <button
              type="button"
              className="ap-icon-btn"
              style={{ width: 22, height: 22 }}
              aria-label={t("header.sync")}
              title={syncTitle}
              onClick={onSyncClick}
            >
              <span className="ap-sync-dot" data-status={syncStatus} />
            </button>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <div className="flex shrink-0 rounded-[9px] border border-[var(--line)] p-0.5" role="group" aria-label={t("header.list")}>
            <button
              type="button"
              className="ap-btn ap-btn--sm whitespace-nowrap"
              style={{ padding: "3px 7px" }}
              data-variant="ghost"
              data-active={active(view === "list")}
              aria-pressed={view === "list"}
              onClick={() => onViewChange("list")}
            >
              <List size={12} /> {t("header.list")}
            </button>
            <button
              type="button"
              className="ap-btn ap-btn--sm whitespace-nowrap"
              style={{ padding: "3px 7px" }}
              data-variant="ghost"
              data-active={active(view === "board")}
              aria-pressed={view === "board"}
              onClick={() => onViewChange("board")}
            >
              <LayoutGrid size={12} /> {t("header.board")}
            </button>
          </div>

          {canHide ? (
            <button
              type="button"
              className="ap-icon-btn"
              style={{ width: 28, height: 28 }}
              aria-label={t("header.hide")}
              title={t("header.hideTitle")}
              onClick={onHide}
            >
              <ChevronsLeft size={14} />
            </button>
          ) : null}

          {onOpenPalette ? (
            <button
              type="button"
              className="ap-icon-btn"
              style={{ width: 28, height: 28 }}
              aria-label={t("palette.open")}
              title={t("palette.open")}
              onClick={onOpenPalette}
            >
              <Search size={13} />
            </button>
          ) : null}

          <button
            type="button"
            className="ap-icon-btn"
            style={{ width: 28, height: 28 }}
            aria-label={t("header.toggleTheme")}
            title={t("header.toggleTheme")}
            onClick={onToggleTheme}
          >
            {resolvedTheme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
          </button>

          <button
            type="button"
            className="ap-icon-btn"
            style={{ width: 28, height: 28 }}
            aria-label={t("header.settings")}
            title={t("header.settingsTitle")}
            onClick={onOpenSettings}
          >
            <Settings size={14} />
          </button>
        </div>
      </div>
    </header>
  );
}

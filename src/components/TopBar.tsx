import type { WorkspaceTab } from '../types';

interface TopBarProps {
  activeTab: WorkspaceTab | 'history';
  onTabChange: (tab: WorkspaceTab | 'history') => void;
  revisionCount: number;
  isBusy: boolean;
  primaryLabel: string;
  primaryDisabled: boolean;
  onPrimaryAction: () => void;
}

export function TopBar({
  activeTab,
  onTabChange,
  revisionCount,
  isBusy,
  primaryLabel,
  primaryDisabled,
  onPrimaryAction,
}: TopBarProps) {
  const navItems: Array<{ id: WorkspaceTab | 'history'; label: string }> = [
    { id: 'draft', label: 'Draft' },
    { id: 'grill', label: 'Grill' },
    { id: 'expand', label: 'Expand' },
    { id: 'history', label: revisionCount > 0 ? `History (${revisionCount})` : 'History' },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-rule bg-paper/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6 lg:px-10">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onTabChange('draft')}
          className="shrink-0 cursor-pointer whitespace-nowrap font-serif text-xl font-semibold tracking-tight text-ink transition-colors hover:text-redline"
        >
          Redline
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Workspace sections"
          className="flex items-center gap-4 sm:gap-7"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onTabChange(item.id)}
                className={`relative shrink-0 cursor-pointer whitespace-nowrap py-4 text-sm font-medium transition-colors ${
                  isActive
                    ? 'text-ink'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-redline"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action (hidden on narrow mobile to prevent nav clipping) */}
        <div className="hidden shrink-0 sm:block">
          <button
            type="button"
            disabled={primaryDisabled || isBusy}
            onClick={onPrimaryAction}
            className="shrink-0 cursor-pointer whitespace-nowrap rounded-md bg-redline px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-redline-hover disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
          >
            {primaryLabel}
          </button>
        </div>
      </div>
    </header>
  );
}

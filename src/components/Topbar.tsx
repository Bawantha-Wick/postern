import React from 'react';
import { Search, Sun, Moon, Contrast, Monitor, Globe, PanelRight } from 'lucide-react';
import { Environment } from '../types';
import { Theme } from '../theme';

interface TopbarProps {
  environments: Environment[];
  activeEnvironmentId: string | null;
  onSelectEnvironment: (id: string | null) => void;
  theme: Theme;
  onCycleTheme: () => void;
  onOpenPalette: () => void;
  rightPanelOpen: boolean;
  onToggleRightPanel: () => void;
}

const themeIcon = (theme: Theme) => {
  switch (theme) {
    case 'light': return <Sun className="h-4 w-4" />;
    case 'hc': return <Contrast className="h-4 w-4" />;
    case 'system': return <Monitor className="h-4 w-4" />;
    default: return <Moon className="h-4 w-4" />;
  }
};

const isMac = typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform);

export const Topbar: React.FC<TopbarProps> = ({
  environments,
  activeEnvironmentId,
  onSelectEnvironment,
  theme,
  onCycleTheme,
  onOpenPalette,
  rightPanelOpen,
  onToggleRightPanel,
}) => {
  return (
    <header className="flex h-12 shrink-0 items-center gap-3 border-b border-border bg-surface px-3">
      {/* Wordmark */}
      <div className="flex items-baseline gap-2">
        <span className="text-sm font-bold tracking-wide text-fg">Postern</span>
        <span className="hidden text-[11px] text-subtle md:inline">
          Your private gateway to every API
        </span>
      </div>

      {/* Global search → command palette */}
      <button
        onClick={onOpenPalette}
        className="group ml-2 flex h-8 max-w-md flex-1 items-center gap-2 rounded-lg border border-border bg-input px-3 text-left text-xs text-subtle transition-colors hover:border-strong"
      >
        <Search className="h-3.5 w-3.5" />
        <span className="flex-1 truncate">Search or jump to…</span>
        <kbd className="rounded border border-border bg-raised px-1.5 py-0.5 font-mono text-[10px] text-muted">
          {isMac ? '⌘' : 'Ctrl'} K
        </kbd>
      </button>

      <div className="ml-auto flex items-center gap-2">
        {/* Environment selector */}
        <div className="flex items-center gap-1.5 rounded-lg border border-border bg-input pl-2 pr-1">
          <Globe
            className={`h-3.5 w-3.5 ${activeEnvironmentId ? 'text-accent-text' : 'text-subtle'}`}
          />
          <select
            value={activeEnvironmentId || ''}
            onChange={(e) => onSelectEnvironment(e.target.value || null)}
            className="h-8 cursor-pointer bg-transparent py-1 pr-1 text-xs text-fg outline-none"
            title="Active environment"
          >
            <option value="">No Environment</option>
            {environments.map((env) => (
              <option key={env.id} value={env.id}>{env.name}</option>
            ))}
          </select>
        </div>

        {/* Theme toggle */}
        <button
          onClick={onCycleTheme}
          title={`Theme: ${theme}`}
          aria-label={`Theme: ${theme}. Click to change.`}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-input text-muted transition-colors hover:border-strong hover:text-fg"
        >
          {themeIcon(theme)}
        </button>

        {/* Right panel toggle */}
        <button
          onClick={onToggleRightPanel}
          title="Toggle code panel"
          aria-label="Toggle code panel"
          aria-pressed={rightPanelOpen}
          className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
            rightPanelOpen
              ? 'border-accent/40 bg-accent/15 text-accent-text'
              : 'border-border bg-input text-muted hover:border-strong hover:text-fg'
          }`}
        >
          <PanelRight className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
};

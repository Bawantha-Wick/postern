import React from 'react';
import { FolderTree, Globe, History as HistoryIcon, PanelLeftClose, PanelLeftOpen } from 'lucide-react';

export type SidebarTab = 'collections' | 'environments' | 'history';

interface NavRailProps {
  activeTab: SidebarTab;
  onChangeTab: (tab: SidebarTab) => void;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
}

const ITEMS: { tab: SidebarTab; label: string; Icon: typeof Globe }[] = [
  { tab: 'collections', label: 'Collections', Icon: FolderTree },
  { tab: 'environments', label: 'Environments', Icon: Globe },
  { tab: 'history', label: 'History', Icon: HistoryIcon },
];

export const NavRail: React.FC<NavRailProps> = ({
  activeTab,
  onChangeTab,
  sidebarOpen,
  onToggleSidebar,
}) => {
  return (
    <nav className="flex w-14 shrink-0 flex-col items-center gap-1 border-r border-border bg-app py-3">
      {/* Brand gate mark */}
      <div
        className="mb-2 flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-tr from-accent to-teal font-bold text-accent-fg shadow-lg"
        title="Postern — your private gateway to every API"
      >
        P
      </div>

      {ITEMS.map(({ tab, label, Icon }) => {
        const active = activeTab === tab && sidebarOpen;
        return (
          <button
            key={tab}
            onClick={() => {
              if (activeTab === tab && sidebarOpen) {
                onToggleSidebar();
              } else {
                onChangeTab(tab);
                if (!sidebarOpen) onToggleSidebar();
              }
            }}
            title={label}
            aria-label={label}
            aria-pressed={active}
            className={`relative flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
              active
                ? 'bg-accent/15 text-accent-text'
                : 'text-muted hover:bg-raised hover:text-fg'
            }`}
          >
            {active && (
              <span className="absolute left-0 top-1/2 h-5 -translate-y-1/2 rounded-r bg-accent" style={{ width: 3 }} />
            )}
            <Icon className="h-5 w-5" />
          </button>
        );
      })}

      <div className="mt-auto">
        <button
          onClick={onToggleSidebar}
          title={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
          aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
          className="flex h-10 w-10 items-center justify-center rounded-lg text-muted transition-colors hover:bg-raised hover:text-fg"
        >
          {sidebarOpen ? <PanelLeftClose className="h-5 w-5" /> : <PanelLeftOpen className="h-5 w-5" />}
        </button>
      </div>
    </nav>
  );
};

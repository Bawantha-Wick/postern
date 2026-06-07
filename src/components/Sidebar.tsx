import React, { useState } from 'react';
import {
  Folder, FolderPlus, Trash2, Plus, ChevronRight, ChevronDown,
  Globe, Search, Check
} from 'lucide-react';
import { Collection, Environment, HistoryItem, HttpRequest } from '../types';
import { SidebarTab } from './NavRail';

interface SidebarProps {
  activeTab: SidebarTab;
  onChangeTab: (tab: SidebarTab) => void;
  collections: Collection[];
  environments: Environment[];
  history: HistoryItem[];
  activeEnvironmentId: string | null;
  activeRequestId: string | null;
  onSelectRequest: (req: HttpRequest) => void;
  onSelectHistoryItem: (item: HistoryItem) => void;
  onSelectEnvironment: (id: string | null) => void;
  onCreateCollection: (name: string) => void;
  onDeleteCollection: (id: string) => void;
  onCreateEnvironment: (name: string) => void;
  onDeleteEnvironment: (id: string) => void;
  onEditEnvironment: (env: Environment) => void;
  onDeleteSavedRequest: (collectionId: string, requestId: string) => void;
  onClearHistory: () => void;
}

const TAB_TITLE: Record<SidebarTab, string> = {
  collections: 'Collections',
  environments: 'Environments',
  history: 'History',
};

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  collections,
  environments,
  history,
  activeEnvironmentId,
  activeRequestId,
  onSelectRequest,
  onSelectHistoryItem,
  onSelectEnvironment,
  onCreateCollection,
  onDeleteCollection,
  onCreateEnvironment,
  onDeleteEnvironment,
  onEditEnvironment,
  onDeleteSavedRequest,
  onClearHistory
}) => {
  const [expandedCollections, setExpandedCollections] = useState<Record<string, boolean>>({});
  const [newCollectionName, setNewCollectionName] = useState('');
  const [newEnvName, setNewEnvName] = useState('');
  const [showAddCollection, setShowAddCollection] = useState(false);
  const [showAddEnv, setShowAddEnv] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const toggleCollection = (id: string) => {
    setExpandedCollections(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const handleAddCollection = (e: React.FormEvent) => {
    e.preventDefault();
    if (newCollectionName.trim()) {
      onCreateCollection(newCollectionName.trim());
      setNewCollectionName('');
      setShowAddCollection(false);
    }
  };

  const handleAddEnv = (e: React.FormEvent) => {
    e.preventDefault();
    if (newEnvName.trim()) {
      onCreateEnvironment(newEnvName.trim());
      setNewEnvName('');
      setShowAddEnv(false);
    }
  };

  const getMethodColor = (method: string) => {
    switch (method.toUpperCase()) {
      case 'GET': return 'text-method-get bg-method-get/10 border border-method-get/20';
      case 'POST': return 'text-method-post bg-method-post/10 border border-method-post/20';
      case 'PUT': return 'text-method-put bg-method-put/10 border border-method-put/20';
      case 'DELETE': return 'text-method-delete bg-method-delete/10 border border-method-delete/20';
      case 'PATCH': return 'text-method-patch bg-method-patch/10 border border-method-patch/20';
      default: return 'text-method-default bg-method-default/10 border border-method-default/20';
    }
  };

  // Filter lists based on search
  const filteredCollections = collections.map(col => ({
    ...col,
    requests: col.requests.filter(req =>
      req.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      req.request.url.toLowerCase().includes(searchQuery.toLowerCase())
    )
  })).filter(col => col.name.toLowerCase().includes(searchQuery.toLowerCase()) || col.requests.length > 0);

  const filteredEnvironments = environments.filter(env =>
    env.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredHistory = history.filter(item =>
    item.request.url.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.request.method.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <aside className="flex h-full w-72 shrink-0 select-none flex-col border-r border-border bg-surface">
      {/* Header */}
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-border px-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted">
          {TAB_TITLE[activeTab]}
        </span>
        {activeTab === 'collections' && (
          <button
            onClick={() => setShowAddCollection(!showAddCollection)}
            className="flex h-7 w-7 items-center justify-center rounded text-muted transition-colors hover:bg-raised hover:text-accent-text"
            title="Create collection"
          >
            <FolderPlus className="h-4 w-4" />
          </button>
        )}
        {activeTab === 'environments' && (
          <button
            onClick={() => setShowAddEnv(!showAddEnv)}
            className="flex h-7 w-7 items-center justify-center rounded text-muted transition-colors hover:bg-raised hover:text-accent-text"
            title="Create environment"
          >
            <Plus className="h-4 w-4" />
          </button>
        )}
        {activeTab === 'history' && history.length > 0 && (
          <button
            onClick={onClearHistory}
            className="flex items-center gap-1 rounded px-1.5 py-1 text-[10px] text-muted transition-colors hover:text-error"
            title="Clear all history"
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear
          </button>
        )}
      </div>

      {/* Search Bar */}
      <div className="border-b border-border p-2">
        <div className="flex items-center gap-2 rounded-lg border border-border bg-input px-2.5 py-1.5 transition-colors focus-within:border-accent/50">
          <Search className="h-3.5 w-3.5 text-subtle" />
          <input
            type="text"
            placeholder={`Search ${activeTab}…`}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full border-none bg-transparent text-xs text-fg placeholder-subtle outline-none"
          />
        </div>
      </div>

      {/* Tab Panels */}
      <div className="flex-1 overflow-y-auto p-2">
        {/* COLLECTIONS */}
        {activeTab === 'collections' && (
          <div className="space-y-2">
            {showAddCollection && (
              <form onSubmit={handleAddCollection} className="flex gap-1.5 rounded-lg border border-border bg-input p-1.5">
                <input
                  type="text"
                  placeholder="Collection name…"
                  value={newCollectionName}
                  onChange={(e) => setNewCollectionName(e.target.value)}
                  className="flex-1 rounded border border-border bg-app px-2 py-1 text-xs text-fg outline-none focus:border-accent/50"
                  autoFocus
                />
                <button type="submit" className="rounded bg-accent px-2.5 py-1 text-xs font-semibold text-accent-fg transition-colors hover:bg-accent-hover">
                  Create
                </button>
              </form>
            )}

            {filteredCollections.length === 0 ? (
              <div className="py-8 text-center text-xs text-subtle">No collections found</div>
            ) : (
              <div className="space-y-1">
                {filteredCollections.map(col => {
                  const isExpanded = !!expandedCollections[col.id];
                  return (
                    <div key={col.id} className="overflow-hidden rounded-lg">
                      <div
                        className="group flex cursor-pointer items-center justify-between rounded-lg p-2 hover:bg-raised"
                        onClick={() => toggleCollection(col.id)}
                      >
                        <div className="flex min-w-0 items-center gap-2 text-xs font-medium text-fg">
                          {isExpanded ? <ChevronDown className="h-3.5 w-3.5 text-muted" /> : <ChevronRight className="h-3.5 w-3.5 text-muted" />}
                          <Folder className="h-4 w-4 shrink-0 text-accent-text" />
                          <span className="truncate">{col.name}</span>
                          <span className="shrink-0 rounded bg-raised px-1.5 py-0.5 text-[10px] font-bold text-subtle">{col.requests.length}</span>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteCollection(col.id);
                          }}
                          className="p-0.5 text-subtle opacity-0 transition-all hover:text-error group-hover:opacity-100"
                          title="Delete collection"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {isExpanded && (
                        <div className="ml-3.5 mt-0.5 space-y-0.5 border-l border-border pl-4 pr-1 py-1">
                          {col.requests.length === 0 ? (
                            <div className="py-1.5 pl-2 text-[10px] text-subtle">Empty collection</div>
                          ) : (
                            col.requests.map(saved => (
                              <div
                                key={saved.id}
                                className={`group flex cursor-pointer items-center justify-between rounded px-2 py-1.5 text-xs transition-colors ${
                                  activeRequestId === saved.request.id
                                    ? 'border-l border-accent bg-accent/10 text-accent-text'
                                    : 'text-muted hover:bg-raised hover:text-fg'
                                }`}
                                onClick={() => onSelectRequest(saved.request)}
                              >
                                <div className="flex min-w-0 flex-1 items-center gap-2">
                                  <span className={`rounded px-1 text-[9px] font-extrabold ${getMethodColor(saved.request.method)}`}>
                                    {saved.request.method}
                                  </span>
                                  <span className="truncate font-medium">{saved.name}</span>
                                </div>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onDeleteSavedRequest(col.id, saved.id);
                                  }}
                                  className="p-0.5 text-subtle opacity-0 transition-all hover:text-error group-hover:opacity-100"
                                  title="Remove request"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ENVIRONMENTS */}
        {activeTab === 'environments' && (
          <div className="space-y-2">
            {showAddEnv && (
              <form onSubmit={handleAddEnv} className="flex gap-1.5 rounded-lg border border-border bg-input p-1.5">
                <input
                  type="text"
                  placeholder="Environment name…"
                  value={newEnvName}
                  onChange={(e) => setNewEnvName(e.target.value)}
                  className="flex-1 rounded border border-border bg-app px-2 py-1 text-xs text-fg outline-none focus:border-accent/50"
                  autoFocus
                />
                <button type="submit" className="rounded bg-accent px-2.5 py-1 text-xs font-semibold text-accent-fg transition-colors hover:bg-accent-hover">
                  Create
                </button>
              </form>
            )}

            {filteredEnvironments.length === 0 ? (
              <div className="py-8 text-center text-xs text-subtle">No environments found</div>
            ) : (
              <div className="space-y-0.5">
                {filteredEnvironments.map(env => (
                  <div
                    key={env.id}
                    className={`group flex cursor-pointer items-center justify-between rounded-lg border p-2 transition-colors ${
                      activeEnvironmentId === env.id
                        ? 'border-accent/30 bg-accent/10 text-accent-text'
                        : 'border-transparent text-muted hover:bg-raised hover:text-fg'
                    }`}
                    onClick={() => onEditEnvironment(env)}
                  >
                    <div className="flex min-w-0 items-center gap-2 text-xs font-medium">
                      <Globe className={`h-4 w-4 shrink-0 ${activeEnvironmentId === env.id ? 'text-accent-text' : 'text-subtle'}`} />
                      <span className="truncate">{env.name}</span>
                      <span className="shrink-0 rounded bg-raised px-1 py-0.5 text-[10px] text-subtle">
                        {env.variables.length} vars
                      </span>
                    </div>
                    <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                      {activeEnvironmentId !== env.id && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectEnvironment(env.id);
                          }}
                          className="p-0.5 text-muted hover:text-accent-text"
                          title="Activate"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteEnvironment(env.id);
                        }}
                        className="p-0.5 text-muted hover:text-error"
                        title="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* HISTORY */}
        {activeTab === 'history' && (
          <div className="space-y-2">
            {filteredHistory.length === 0 ? (
              <div className="py-8 text-center text-xs text-subtle">No request history</div>
            ) : (
              <div className="space-y-0.5">
                {filteredHistory.map(item => {
                  const time = new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                  return (
                    <div
                      key={item.id}
                      className="flex min-w-0 cursor-pointer flex-col gap-1 rounded-lg p-2 transition-colors hover:bg-raised"
                      onClick={() => onSelectHistoryItem(item)}
                    >
                      <div className="flex min-w-0 items-center gap-1.5 text-xs font-semibold">
                        <span className={`rounded px-1 text-[9px] font-extrabold ${getMethodColor(item.request.method)}`}>
                          {item.request.method}
                        </span>
                        <span className="flex-1 truncate font-medium text-fg">{item.request.url || 'No URL'}</span>
                      </div>

                      <div className="flex items-center justify-between text-[10px] text-subtle">
                        <span className="font-mono">{time}</span>
                        {item.response && (
                          <div className="flex items-center gap-1">
                            <span className={`font-semibold ${
                              item.response.status >= 200 && item.response.status < 300
                                ? 'text-success'
                                : item.response.status >= 300 && item.response.status < 400
                                ? 'text-info'
                                : 'text-error'
                            }`}>
                              {item.response.status}
                            </span>
                            <span>•</span>
                            <span>{item.response.timeMs}ms</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};

import { useState, useEffect, useMemo, useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Sidebar } from "./components/Sidebar";
import { RequestPanel } from "./components/RequestPanel";
import { ResponsePanel } from "./components/ResponsePanel";
import { VariableManager } from "./components/VariableManager";
import { NavRail, SidebarTab } from "./components/NavRail";
import { Topbar } from "./components/Topbar";
import { RightContextPanel } from "./components/RightContextPanel";
import { ResizablePanels } from "./components/ResizablePanels";
import { CommandPalette, CommandAction } from "./components/CommandPalette";
import { Rows2, Columns2 } from "lucide-react";
import { applyTheme, Theme } from "./theme";
import {
  Collection, Environment, HistoryItem, HttpRequest, HttpResponse,
  KeyValue, AppData
} from "./types";
import "./App.css";

// Helper to generate unique IDs
const generateId = () => Date.now().toString() + Math.random().toString(36).substring(2, 9);

const DEFAULT_REQUEST: HttpRequest = {
  id: "temp-request",
  name: "New Request",
  method: "GET",
  url: "",
  headers: [
    { key: "User-Agent", value: "Postern/0.1.0", enabled: true },
    { key: "Accept", value: "*/*", enabled: true }
  ],
  params: [],
  bodyType: "none",
  bodyRaw: "",
  bodyForm: [],
  settings: {
    timeout_ms: 30000,
    danger_accept_invalid_certs: false
  }
};

const THEME_CYCLE: Theme[] = ["dark", "light", "hc", "system"];

function App() {
  const [collections, setCollections] = useState<Collection[]>([]);
  const [environments, setEnvironments] = useState<Environment[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [activeEnvironmentId, setActiveEnvironmentId] = useState<string | null>(null);

  const [currentRequest, setCurrentRequest] = useState<HttpRequest>({ ...DEFAULT_REQUEST });
  const [currentResponse, setCurrentResponse] = useState<HttpResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [editingEnvironment, setEditingEnvironment] = useState<Environment | null>(null);

  // Shell / UI state
  const [theme, setTheme] = useState<Theme>("dark");
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>("collections");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [rightPanelOpen, setRightPanelOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [workbenchLayout, setWorkbenchLayout] = useState<"vertical" | "horizontal">("vertical");

  // Apply theme to <html> whenever it changes
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  // Load app data on startup
  useEffect(() => {
    async function loadData() {
      try {
        const data = await invoke("load_app_data") as AppData | null;
        if (data) {
          if (data.collections) setCollections(data.collections);
          if (data.environments) setEnvironments(data.environments);
          if (data.history) setHistory(data.history);
          if (data.activeEnvironmentId) setActiveEnvironmentId(data.activeEnvironmentId);
          if (data.settings?.theme) setTheme(data.settings.theme);
        }
      } catch (err) {
        console.error("Failed to load app data from Rust backend", err);
      }
    }
    loadData();
  }, []);

  // Save app data whenever collections, environments, history, active env or theme changes
  const saveAllData = async (
    cols = collections,
    envs = environments,
    hist = history,
    activeEnv = activeEnvironmentId,
    th: Theme = theme
  ) => {
    try {
      const data: AppData = {
        collections: cols,
        environments: envs,
        history: hist,
        activeEnvironmentId: activeEnv,
        settings: {
          theme: th,
          defaultTimeoutMs: 30000,
          sslVerification: true
        }
      };
      await invoke("save_app_data", { data });
    } catch (err) {
      console.error("Failed to save app data via Rust backend", err);
    }
  };

  // Environment variable substitution helper
  const resolveVariables = useCallback((text: string): string => {
    if (!text || !activeEnvironmentId) return text;

    const activeEnv = environments.find(e => e.id === activeEnvironmentId);
    if (!activeEnv) return text;

    let resolvedText = text;
    activeEnv.variables.forEach(v => {
      if (v.enabled && v.key) {
        // Replace all instances of {{variableKey}} with variableValue
        const regex = new RegExp(`\\{\\{\\s*${v.key.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')}\\s*\\}\\}`, 'g');
        resolvedText = resolvedText.replace(regex, v.value);
      }
    });

    return resolvedText;
  }, [activeEnvironmentId, environments]);

  const resolveKeyValuePairs = (pairs: KeyValue[]): KeyValue[] => {
    return pairs.map(p => ({
      ...p,
      key: resolveVariables(p.key),
      value: resolveVariables(p.value)
    }));
  };

  // Execute Request
  const handleSendRequest = async () => {
    if (!currentRequest.url) return;
    setLoading(true);
    setCurrentResponse(null);

    // Resolve query parameters and construct full request URL
    const resolvedUrl = resolveVariables(currentRequest.url);

    // Resolve headers
    const resolvedHeaders: Record<string, string> = {};
    resolveKeyValuePairs(currentRequest.headers).forEach(h => {
      if (h.enabled && h.key) {
        resolvedHeaders[h.key] = h.value;
      }
    });

    // Resolve body raw or form
    let resolvedBodyRaw = resolveVariables(currentRequest.bodyRaw);
    let resolvedBodyForm = currentRequest.bodyForm;

    if (currentRequest.bodyType === "urlencoded" || currentRequest.bodyType === "formdata") {
      resolvedBodyForm = resolveKeyValuePairs(currentRequest.bodyForm);
    }

    // Prepare Rust request payload
    const rustPayload = {
      url: resolvedUrl,
      method: currentRequest.method,
      headers: resolvedHeaders,
      body_type: currentRequest.bodyType,
      body_raw: currentRequest.bodyType === "raw" ? resolvedBodyRaw : null,
      body_form: (currentRequest.bodyType === "urlencoded" || currentRequest.bodyType === "formdata")
        ? resolvedBodyForm.filter(f => f.enabled).map(f => ({
            key: f.key,
            value: f.value,
            type: f.type || "text"
          }))
        : null,
      settings: {
        timeout_ms: currentRequest.settings.timeout_ms,
        danger_accept_invalid_certs: currentRequest.settings.danger_accept_invalid_certs
      }
    };

    try {
      const startTime = Date.now();
      const response = await invoke("execute_request", { payload: rustPayload }) as HttpResponse;

      const responseWithInfo = {
        ...response,
        timeMs: response.timeMs || (Date.now() - startTime)
      };

      setCurrentResponse(responseWithInfo);

      // Add to history
      const historyItem: HistoryItem = {
        id: generateId(),
        timestamp: Date.now(),
        request: { ...currentRequest },
        response: responseWithInfo
      };

      const updatedHistory = [historyItem, ...history.slice(0, 49)]; // Limit to 50 items
      setHistory(updatedHistory);
      saveAllData(collections, environments, updatedHistory, activeEnvironmentId);
    } catch (err: any) {
      console.error(err);
      const errResponse: HttpResponse = {
        status: 0,
        statusText: "Error",
        headers: {},
        body: "",
        timeMs: 0,
        sizeBytes: 0,
        isBinary: false,
        error: typeof err === "string" ? err : JSON.stringify(err)
      };

      setCurrentResponse(errResponse);

      // Add failed request to history
      const historyItem: HistoryItem = {
        id: generateId(),
        timestamp: Date.now(),
        request: { ...currentRequest },
        response: errResponse
      };

      const updatedHistory = [historyItem, ...history.slice(0, 49)];
      setHistory(updatedHistory);
      saveAllData(collections, environments, updatedHistory, activeEnvironmentId);
    } finally {
      setLoading(false);
    }
  };

  // Save request to collection
  const handleSaveRequest = (collectionId: string, name: string) => {
    const updatedCollections = collections.map(col => {
      if (col.id === collectionId) {
        const requestWithId = {
          ...currentRequest,
          id: generateId(),
          name: name
        };

        // Update request name
        setCurrentRequest(requestWithId);

        return {
          ...col,
          requests: [...col.requests, { id: generateId(), name, request: requestWithId }]
        };
      }
      return col;
    });

    setCollections(updatedCollections);
    saveAllData(updatedCollections, environments, history, activeEnvironmentId);
  };

  // Create empty collection
  const handleCreateCollection = (name: string) => {
    const newCol: Collection = {
      id: generateId(),
      name,
      requests: []
    };
    const updated = [...collections, newCol];
    setCollections(updated);
    saveAllData(updated, environments, history, activeEnvironmentId);
  };

  // Delete Collection
  const handleDeleteCollection = (id: string) => {
    const updated = collections.filter(c => c.id !== id);
    setCollections(updated);
    saveAllData(updated, environments, history, activeEnvironmentId);
  };

  // Delete saved request in collection
  const handleDeleteSavedRequest = (collectionId: string, requestId: string) => {
    const updated = collections.map(col => {
      if (col.id === collectionId) {
        return {
          ...col,
          requests: col.requests.filter(r => r.id !== requestId)
        };
      }
      return col;
    });
    setCollections(updated);
    saveAllData(updated, environments, history, activeEnvironmentId);
  };

  // Select request from collection
  const handleSelectRequest = (req: HttpRequest) => {
    setCurrentRequest({ ...req });
    setCurrentResponse(null);
  };

  // Start a fresh request
  const handleNewRequest = () => {
    setCurrentRequest({ ...DEFAULT_REQUEST });
    setCurrentResponse(null);
    document.getElementById("postern-url-input")?.focus();
  };

  // Select request from history
  const handleSelectHistoryItem = (item: HistoryItem) => {
    setCurrentRequest({ ...item.request });
    setCurrentResponse(item.response);
  };

  // Clear History
  const handleClearHistory = () => {
    setHistory([]);
    saveAllData(collections, environments, [], activeEnvironmentId);
  };

  // Create Environment
  const handleCreateEnvironment = (name: string) => {
    const newEnv: Environment = {
      id: generateId(),
      name,
      variables: []
    };
    const updated = [...environments, newEnv];
    setEnvironments(updated);
    saveAllData(collections, updated, history, activeEnvironmentId);
  };

  // Delete Environment
  const handleDeleteEnvironment = (id: string) => {
    const updated = environments.filter(e => e.id !== id);
    setEnvironments(updated);
    const newActiveEnvId = activeEnvironmentId === id ? null : activeEnvironmentId;
    setActiveEnvironmentId(newActiveEnvId);
    saveAllData(collections, updated, history, newActiveEnvId);
  };

  // Update Environment
  const handleSaveEnvironment = (updatedEnv: Environment) => {
    const updated = environments.map(e => e.id === updatedEnv.id ? updatedEnv : e);
    setEnvironments(updated);
    saveAllData(collections, updated, history, activeEnvironmentId);
  };

  const handleSelectEnvironment = (id: string | null) => {
    setActiveEnvironmentId(id);
    saveAllData(collections, environments, history, id);
  };

  const handleSetTheme = (next: Theme) => {
    setTheme(next);
    saveAllData(collections, environments, history, activeEnvironmentId, next);
  };

  const handleCycleTheme = () => {
    const idx = THEME_CYCLE.indexOf(theme);
    handleSetTheme(THEME_CYCLE[(idx + 1) % THEME_CYCLE.length]);
  };

  const activeEnvironmentName = useMemo(
    () => environments.find(e => e.id === activeEnvironmentId)?.name ?? null,
    [environments, activeEnvironmentId]
  );

  // Command palette actions — all map to existing operations
  const commandActions: CommandAction[] = useMemo(() => {
    const actions: CommandAction[] = [
      { id: "send", section: "Request", label: "Send request", hint: "⌘↵", run: handleSendRequest },
      { id: "new", section: "Request", label: "New request", run: handleNewRequest },
      { id: "focus-url", section: "Request", label: "Focus URL bar", run: () => document.getElementById("postern-url-input")?.focus() },
      { id: "layout", section: "View", label: "Toggle request/response layout", run: () => setWorkbenchLayout(l => l === "vertical" ? "horizontal" : "vertical") },
      { id: "code", section: "View", label: rightPanelOpen ? "Hide code panel" : "Show code panel", run: () => setRightPanelOpen(o => !o) },
      { id: "sidebar", section: "View", label: sidebarOpen ? "Hide sidebar" : "Show sidebar", run: () => setSidebarOpen(o => !o) },
      { id: "tab-collections", section: "Go to", label: "Collections", run: () => { setSidebarTab("collections"); setSidebarOpen(true); } },
      { id: "tab-environments", section: "Go to", label: "Environments", run: () => { setSidebarTab("environments"); setSidebarOpen(true); } },
      { id: "tab-history", section: "Go to", label: "History", run: () => { setSidebarTab("history"); setSidebarOpen(true); } },
      { id: "clear-history", section: "History", label: "Clear request history", run: handleClearHistory },
      { id: "theme", section: "Theme", label: "Cycle theme (dark/light/contrast/system)", run: handleCycleTheme },
    ];
    environments.forEach(env => {
      actions.push({
        id: `env-${env.id}`,
        section: "Activate env",
        label: env.name,
        keywords: "environment",
        run: () => handleSelectEnvironment(env.id),
      });
    });
    return actions;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [environments, rightPanelOpen, sidebarOpen, theme, currentRequest, collections, history, activeEnvironmentId]);

  // Global keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen(o => !o);
      } else if (mod && e.key === "Enter") {
        e.preventDefault();
        if (!loading) handleSendRequest();
      } else if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        // surfaced via RequestPanel's own Save button; trigger its modal hook
        document.getElementById("postern-save-btn")?.click();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, currentRequest, history, collections, environments, activeEnvironmentId]);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-app font-sans text-fg">
      <Topbar
        environments={environments}
        activeEnvironmentId={activeEnvironmentId}
        onSelectEnvironment={handleSelectEnvironment}
        theme={theme}
        onCycleTheme={handleCycleTheme}
        onOpenPalette={() => setPaletteOpen(true)}
        rightPanelOpen={rightPanelOpen}
        onToggleRightPanel={() => setRightPanelOpen(o => !o)}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Navigation rail */}
        <NavRail
          activeTab={sidebarTab}
          onChangeTab={setSidebarTab}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen(o => !o)}
        />

        {/* Left sidebar */}
        {sidebarOpen && (
          <Sidebar
            activeTab={sidebarTab}
            onChangeTab={setSidebarTab}
            collections={collections}
            environments={environments}
            history={history}
            activeEnvironmentId={activeEnvironmentId}
            activeRequestId={currentRequest.id !== "temp-request" ? currentRequest.id : null}
            onSelectRequest={handleSelectRequest}
            onSelectHistoryItem={handleSelectHistoryItem}
            onSelectEnvironment={handleSelectEnvironment}
            onCreateCollection={handleCreateCollection}
            onDeleteCollection={handleDeleteCollection}
            onCreateEnvironment={handleCreateEnvironment}
            onDeleteEnvironment={handleDeleteEnvironment}
            onEditEnvironment={setEditingEnvironment}
            onDeleteSavedRequest={handleDeleteSavedRequest}
            onClearHistory={handleClearHistory}
          />
        )}

        {/* Central workbench */}
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {/* Workbench layout toggle */}
          <div className="flex h-9 shrink-0 items-center justify-end gap-1 border-b border-border bg-surface px-3">
            <span className="mr-auto text-[11px] font-medium text-subtle">Workbench</span>
            <button
              onClick={() => setWorkbenchLayout("vertical")}
              title="Stack request over response"
              className={`flex h-6 w-6 items-center justify-center rounded transition-colors ${
                workbenchLayout === "vertical" ? "bg-accent/15 text-accent-text" : "text-subtle hover:text-fg"
              }`}
            >
              <Rows2 className="h-4 w-4" />
            </button>
            <button
              onClick={() => setWorkbenchLayout("horizontal")}
              title="Place request beside response"
              className={`flex h-6 w-6 items-center justify-center rounded transition-colors ${
                workbenchLayout === "horizontal" ? "bg-accent/15 text-accent-text" : "text-subtle hover:text-fg"
              }`}
            >
              <Columns2 className="h-4 w-4" />
            </button>
          </div>

          <ResizablePanels
            direction={workbenchLayout}
            initial={workbenchLayout === "vertical" ? 52 : 50}
            first={
              <RequestPanel
                request={currentRequest}
                collections={collections}
                onChangeRequest={setCurrentRequest}
                onSend={handleSendRequest}
                onSave={handleSaveRequest}
                loading={loading}
              />
            }
            second={<ResponsePanel response={currentResponse} loading={loading} />}
          />
        </main>

        {/* Right context panel */}
        {rightPanelOpen && (
          <RightContextPanel
            request={currentRequest}
            resolve={resolveVariables}
            activeEnvironmentName={activeEnvironmentName}
            onClose={() => setRightPanelOpen(false)}
          />
        )}
      </div>

      {/* Environment Variable Manager Modal */}
      {editingEnvironment && (
        <VariableManager
          environment={editingEnvironment}
          onSave={handleSaveEnvironment}
          onClose={() => setEditingEnvironment(null)}
        />
      )}

      {/* Command Palette */}
      <CommandPalette
        open={paletteOpen}
        actions={commandActions}
        onClose={() => setPaletteOpen(false)}
      />
    </div>
  );
}

export default App;

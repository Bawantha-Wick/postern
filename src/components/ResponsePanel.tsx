import React, { useState, useMemo } from 'react';
import { Copy, Check, Search, Download, AlertTriangle, Image as ImageIcon, FileText } from 'lucide-react';
import { HttpResponse } from '../types';

interface ResponsePanelProps {
  response: HttpResponse | null;
  loading: boolean;
}

export const ResponsePanel: React.FC<ResponsePanelProps> = ({ response, loading }) => {
  const [activeTab, setActiveTab] = useState<'body' | 'headers'>('body');
  const [bodyMode, setBodyMode] = useState<'pretty' | 'raw' | 'preview'>('pretty');
  const [copied, setCopied] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const handleCopy = () => {
    if (!response) return;

    let textToCopy = response.body;
    if (response.isBinary) {
      textToCopy = response.body; // base64 representation
    } else if (bodyMode === 'pretty') {
      try {
        const parsed = JSON.parse(response.body);
        textToCopy = JSON.stringify(parsed, null, 2);
      } catch (e) {
        // use raw
      }
    }

    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const getStatusColor = (status: number) => {
    if (status >= 200 && status < 300) return 'text-success border-success/30 bg-success/10';
    if (status >= 300 && status < 400) return 'text-info border-info/30 bg-info/10';
    if (status >= 400 && status < 500) return 'text-warning border-warning/30 bg-warning/10';
    return 'text-error border-error/30 bg-error/10';
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const contentType = useMemo(() => {
    if (!response) return '';
    const ct = Object.entries(response.headers).find(([k]) => k.toLowerCase() === 'content-type');
    return ct ? ct[1].toLowerCase() : '';
  }, [response]);

  const isImage = contentType.startsWith('image/');
  const isPdf = contentType.includes('pdf');

  const formattedBody = useMemo(() => {
    if (!response) return '';
    if (response.isBinary) return response.body; // Return base64 directly

    if (bodyMode === 'pretty') {
      try {
        const parsed = JSON.parse(response.body);
        return JSON.stringify(parsed, null, 2);
      } catch (e) {
        // Fallback to raw if not JSON
        return response.body;
      }
    }
    return response.body;
  }, [response, bodyMode]);

  // Search filter for body text (split lines and highlight search matches)
  const renderFormattedBodyLines = () => {
    if (!formattedBody) return null;
    if (response?.isBinary) return null;

    const lines = formattedBody.split('\n');
    if (!searchQuery) {
      return (
        <code className="select-text whitespace-pre font-mono text-xs text-fg">
          {formattedBody}
        </code>
      );
    }

    return (
      <code className="block select-text whitespace-pre font-mono text-xs text-fg">
        {lines.map((line, idx) => {
          if (!line.toLowerCase().includes(searchQuery.toLowerCase())) {
            return <div key={idx}>{line}</div>;
          }

          // Highlight match
          const parts = line.split(new RegExp(`(${searchQuery})`, 'gi'));
          return (
            <div key={idx} className="bg-accent/20">
              {parts.map((part, pIdx) =>
                part.toLowerCase() === searchQuery.toLowerCase()
                  ? <mark key={pIdx} className="rounded bg-accent px-0.5 font-semibold text-accent-fg">{part}</mark>
                  : part
              )}
            </div>
          );
        })}
      </code>
    );
  };

  const handleDownload = () => {
    if (!response) return;
    const blob = response.isBinary
      ? new Blob([Uint8Array.from(atob(response.body), c => c.charCodeAt(0))], { type: contentType })
      : new Blob([response.body], { type: contentType || 'text/plain' });

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `response_${Date.now()}.${response.isBinary ? 'bin' : 'txt'}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const headerBar = (extra?: React.ReactNode) => (
    <div className="flex min-h-[48px] items-center justify-between border-b border-border bg-surface px-4 py-3">
      <span className="text-xs font-semibold uppercase tracking-wider text-muted">Response</span>
      {extra}
    </div>
  );

  if (loading) {
    return (
      <div className="flex min-w-0 flex-1 flex-col bg-surface">
        {headerBar(
          <div className="flex items-center gap-2 text-xs text-subtle">
            <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-accent border-t-transparent" />
            <span>Sending request...</span>
          </div>
        )}
        <div className="flex flex-1 animate-pulse select-none flex-col items-center justify-center gap-3 p-6 text-subtle">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-accent border-t-transparent" />
          <p className="text-xs font-semibold">Executing HTTP request...</p>
        </div>
      </div>
    );
  }

  if (!response) {
    return (
      <div className="flex min-w-0 flex-1 flex-col bg-surface">
        {headerBar()}
        <div className="flex flex-1 select-none flex-col items-center justify-center gap-2 p-6 text-subtle">
          <FileText className="h-10 w-10 text-border" />
          <p className="text-xs font-semibold">Click Send to make a request and get a response.</p>
        </div>
      </div>
    );
  }

  if (response.error) {
    return (
      <div className="flex min-w-0 flex-1 flex-col bg-surface">
        {headerBar(
          <div className={`flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-bold ${getStatusColor(response.status)}`}>
            <span>{response.status}</span>
            <span>{response.statusText}</span>
          </div>
        )}
        <div className="flex-1 overflow-y-auto p-5">
          <div className="mx-auto flex max-w-2xl items-start gap-3 rounded-lg border border-error/20 bg-error/5 p-4">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-error" />
            <div className="space-y-1.5">
              <h4 className="text-xs font-bold text-error">Request Execution Failed</h4>
              <p className="break-all font-mono text-xs leading-relaxed text-error/80">{response.error}</p>
              <div className="pt-1 text-[10px] text-subtle">
                Make sure the URL is typed correctly, includes the protocol (http/https), and the backend service is running and accessible.
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col bg-surface">

      {/* Response Panel Header/Stats */}
      {headerBar(
        <div className="flex items-center gap-3 text-xs">
          <div className={`flex items-center gap-1.5 rounded border px-2 py-0.5 font-bold ${getStatusColor(response.status)}`}>
            <span>{response.status}</span>
            <span>{response.statusText}</span>
          </div>
          <div className="font-mono text-muted">
            Time: <span className="font-bold text-accent-text">{response.timeMs} ms</span>
          </div>
          <div className="font-mono text-muted">
            Size: <span className="font-bold text-accent-text">{formatSize(response.sizeBytes)}</span>
          </div>
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col">

        {/* Response Actions and Mode selection */}
        <div className="flex items-center justify-between border-b border-border bg-surface px-3 py-2 text-xs">

          {/* Tab buttons */}
          <div className="flex gap-4">
            <button
              onClick={() => setActiveTab('body')}
              className={`border-b-2 pb-1 font-semibold transition-all ${
                activeTab === 'body' ? 'border-accent text-accent-text' : 'border-transparent text-muted hover:text-fg'
              }`}
            >
              Body
            </button>
            <button
              onClick={() => setActiveTab('headers')}
              className={`border-b-2 pb-1 font-semibold transition-all ${
                activeTab === 'headers' ? 'border-accent text-accent-text' : 'border-transparent text-muted hover:text-fg'
              }`}
            >
              Headers ({Object.keys(response.headers).length})
            </button>
          </div>

          {/* Sub-toolbar (Only for Body) */}
          {activeTab === 'body' && (
            <div className="flex shrink-0 items-center gap-4">
              {/* Format selection */}
              {!response.isBinary && (
                <div className="flex items-center overflow-hidden rounded border border-border">
                  <button
                    onClick={() => setBodyMode('pretty')}
                    className={`px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      bodyMode === 'pretty' ? 'bg-accent font-semibold text-accent-fg' : 'text-muted hover:text-fg'
                    }`}
                  >
                    Pretty
                  </button>
                  <button
                    onClick={() => setBodyMode('raw')}
                    className={`px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      bodyMode === 'raw' ? 'bg-accent font-semibold text-accent-fg' : 'text-muted hover:text-fg'
                    }`}
                  >
                    Raw
                  </button>
                  {(isImage || isPdf) && (
                    <button
                      onClick={() => setBodyMode('preview')}
                      className={`px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        bodyMode === 'preview' ? 'bg-accent font-semibold text-accent-fg' : 'text-muted hover:text-fg'
                      }`}
                    >
                      Preview
                    </button>
                  )}
                </div>
              )}

              {response.isBinary && (
                <span className="flex items-center gap-1 rounded border border-border bg-surface px-2 py-0.5 text-[11px] font-bold text-muted">
                  <ImageIcon className="h-3.5 w-3.5 text-method-patch" /> BINARY PAYLOAD
                </span>
              )}

              {/* Search in body */}
              {!response.isBinary && (
                <div className="relative flex items-center rounded border border-border bg-input px-2 py-0.5 focus-within:border-accent/50">
                  <Search className="mr-1.5 h-3 w-3 text-subtle" />
                  <input
                    type="text"
                    placeholder="Search response..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-32 border-none bg-transparent text-[10px] text-fg placeholder-subtle outline-none"
                  />
                </div>
              )}

              {/* Copy/Download buttons */}
              <div className="flex gap-1.5">
                <button
                  onClick={handleCopy}
                  className="rounded border border-border bg-input p-1.5 text-muted transition-colors hover:border-strong hover:text-fg"
                  title="Copy response"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
                <button
                  onClick={handleDownload}
                  className="rounded border border-border bg-input p-1.5 text-muted transition-colors hover:border-strong hover:text-fg"
                  title="Save response to file"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Body and Headers Display Area */}
        <div className="flex-1 select-text overflow-y-auto bg-app/20 p-4 font-mono">

          {activeTab === 'body' && (
            <div className="h-full">
              {response.isBinary || bodyMode === 'preview' ? (
                <div className="mx-auto flex h-full max-w-xl items-center justify-center rounded-lg border border-border bg-app/30 p-6">
                  {isImage ? (
                    <img
                      src={`data:${contentType};base64,${response.body}`}
                      alt="Response graphic"
                      className="max-h-[300px] rounded border border-border bg-app object-contain shadow-lg"
                    />
                  ) : (
                    <div className="space-y-3 p-4 text-center">
                      <ImageIcon className="mx-auto h-12 w-12 text-border" />
                      <div>
                        <p className="text-xs font-semibold text-muted">Binary Preview Not Available</p>
                        <p className="mt-0.5 text-[10px] text-subtle">Content-Type: {contentType}</p>
                      </div>
                      <button
                        onClick={handleDownload}
                        className="mx-auto flex items-center gap-1.5 rounded bg-accent px-4 py-1.5 text-xs font-semibold text-accent-fg shadow transition-colors hover:bg-accent-hover"
                      >
                        <Download className="h-3.5 w-3.5" /> Download File
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <pre className="select-text overflow-x-auto">
                  {renderFormattedBodyLines()}
                </pre>
              )}
            </div>
          )}

          {activeTab === 'headers' && (
            <table className="min-w-full text-left text-xs text-muted">
              <thead>
                <tr className="border-b border-border text-[10px] uppercase tracking-wider text-subtle">
                  <th className="py-2 font-semibold">Header Name</th>
                  <th className="py-2 font-semibold">Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-mono">
                {Object.entries(response.headers).map(([key, val]) => (
                  <tr key={key} className="transition-colors hover:bg-raised">
                    <td className="select-text break-all py-2 pr-4 font-semibold text-accent-text">{key}</td>
                    <td className="select-text break-all py-2 text-fg">{val}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

        </div>
      </div>
    </div>
  );
};

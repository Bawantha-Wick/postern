import React, { useMemo, useState } from 'react';
import { Copy, Check, Code2, X } from 'lucide-react';
import { HttpRequest } from '../types';

interface RightContextPanelProps {
  request: HttpRequest;
  /** Variable resolver from App (applies the active environment). */
  resolve: (text: string) => string;
  activeEnvironmentName: string | null;
  onClose: () => void;
}

type Lang = 'curl' | 'fetch' | 'python';

const LANGS: { id: Lang; label: string }[] = [
  { id: 'curl', label: 'cURL' },
  { id: 'fetch', label: 'JS fetch' },
  { id: 'python', label: 'Python' },
];

const enabledHeaders = (req: HttpRequest, resolve: (t: string) => string) =>
  req.headers
    .filter((h) => h.enabled && h.key.trim())
    .map((h) => ({ key: resolve(h.key), value: resolve(h.value) }));

const enabledForm = (req: HttpRequest, resolve: (t: string) => string) =>
  req.bodyForm
    .filter((f) => f.enabled && f.key.trim())
    .map((f) => ({ key: resolve(f.key), value: resolve(f.value), type: f.type || 'text' }));

function genCurl(req: HttpRequest, resolve: (t: string) => string): string {
  const url = resolve(req.url) || '<url>';
  const parts: string[] = [`curl -X ${req.method} '${url}'`];
  enabledHeaders(req, resolve).forEach((h) => parts.push(`  -H '${h.key}: ${h.value}'`));

  if (req.bodyType === 'raw' && req.bodyRaw) {
    parts.push(`  --data-raw '${resolve(req.bodyRaw).replace(/'/g, "'\\''")}'`);
  } else if (req.bodyType === 'urlencoded') {
    enabledForm(req, resolve).forEach((f) => parts.push(`  --data-urlencode '${f.key}=${f.value}'`));
  } else if (req.bodyType === 'formdata') {
    enabledForm(req, resolve).forEach((f) =>
      parts.push(`  -F '${f.key}=${f.type === 'file' ? '@' + f.value : f.value}'`)
    );
  }
  return parts.join(' \\\n');
}

function genFetch(req: HttpRequest, resolve: (t: string) => string): string {
  const url = resolve(req.url) || '<url>';
  const headers = enabledHeaders(req, resolve);
  const opts: string[] = [`  method: '${req.method}'`];

  if (headers.length) {
    const h = headers.map((x) => `    '${x.key}': '${x.value}'`).join(',\n');
    opts.push(`  headers: {\n${h}\n  }`);
  }

  if (req.bodyType === 'raw' && req.bodyRaw) {
    opts.push(`  body: ${JSON.stringify(resolve(req.bodyRaw))}`);
  } else if (req.bodyType === 'urlencoded') {
    const pairs = enabledForm(req, resolve)
      .map((f) => `    ['${f.key}', '${f.value}']`)
      .join(',\n');
    opts.push(`  body: new URLSearchParams([\n${pairs}\n  ])`);
  } else if (req.bodyType === 'formdata') {
    return (
      `const form = new FormData();\n` +
      enabledForm(req, resolve)
        .map((f) => `form.append('${f.key}', ${f.type === 'file' ? `/* file: ${f.value} */ ''` : `'${f.value}'`});`)
        .join('\n') +
      `\n\nfetch('${url}', {\n${opts.join(',\n')},\n  body: form\n});`
    );
  }

  return `fetch('${url}', {\n${opts.join(',\n')}\n});`;
}

function genPython(req: HttpRequest, resolve: (t: string) => string): string {
  const url = resolve(req.url) || '<url>';
  const headers = enabledHeaders(req, resolve);
  const lines = ['import requests', ''];

  if (headers.length) {
    lines.push('headers = {');
    headers.forEach((h) => lines.push(`    '${h.key}': '${h.value}',`));
    lines.push('}');
  }

  const args: string[] = [`'${url}'`];
  if (headers.length) args.push('headers=headers');

  if (req.bodyType === 'raw' && req.bodyRaw) {
    lines.push(`data = ${JSON.stringify(resolve(req.bodyRaw))}`);
    args.push('data=data');
  } else if (req.bodyType === 'urlencoded') {
    lines.push('data = {');
    enabledForm(req, resolve).forEach((f) => lines.push(`    '${f.key}': '${f.value}',`));
    lines.push('}');
    args.push('data=data');
  } else if (req.bodyType === 'formdata') {
    lines.push('files = {');
    enabledForm(req, resolve).forEach((f) =>
      lines.push(
        f.type === 'file'
          ? `    '${f.key}': open('${f.value}', 'rb'),`
          : `    '${f.key}': (None, '${f.value}'),`
      )
    );
    lines.push('}');
    args.push('files=files');
  }

  lines.push('');
  lines.push(`response = requests.${req.method.toLowerCase()}(${args.join(', ')})`);
  lines.push('print(response.status_code, response.text)');
  return lines.join('\n');
}

export const RightContextPanel: React.FC<RightContextPanelProps> = ({
  request,
  resolve,
  activeEnvironmentName,
  onClose,
}) => {
  const [lang, setLang] = useState<Lang>('curl');
  const [copied, setCopied] = useState(false);

  const snippet = useMemo(() => {
    if (!request.url && request.bodyType === 'none') return '';
    if (lang === 'curl') return genCurl(request, resolve);
    if (lang === 'fetch') return genFetch(request, resolve);
    return genPython(request, resolve);
  }, [request, resolve, lang]);

  const handleCopy = () => {
    navigator.clipboard.writeText(snippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <aside className="flex w-80 shrink-0 flex-col border-l border-border bg-surface">
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-border px-3">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
          <Code2 className="h-4 w-4 text-accent-text" />
          Code
        </div>
        <button
          onClick={onClose}
          className="flex h-7 w-7 items-center justify-center rounded text-subtle transition-colors hover:bg-raised hover:text-fg"
          title="Close panel"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Language selector */}
      <div className="flex gap-1 border-b border-border p-2">
        {LANGS.map((l) => (
          <button
            key={l.id}
            onClick={() => setLang(l.id)}
            className={`flex-1 rounded px-2 py-1 text-[11px] font-semibold transition-colors ${
              lang === l.id
                ? 'bg-accent text-accent-fg'
                : 'text-muted hover:bg-raised hover:text-fg'
            }`}
          >
            {l.label}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between px-3 py-2">
        <span className="truncate text-[10px] text-subtle">
          {activeEnvironmentName ? `Resolved against “${activeEnvironmentName}”` : 'No environment active'}
        </span>
        <button
          onClick={handleCopy}
          disabled={!snippet}
          className="flex items-center gap-1 rounded border border-border bg-input px-2 py-1 text-[11px] text-muted transition-colors hover:border-strong hover:text-fg disabled:opacity-40"
        >
          {copied ? <Check className="h-3 w-3 text-success" /> : <Copy className="h-3 w-3" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>

      <div className="flex-1 overflow-auto px-3 pb-3">
        {snippet ? (
          <pre className="whitespace-pre-wrap break-all rounded-lg border border-border bg-input p-3 font-mono text-[11px] leading-relaxed text-fg select-text">
            {snippet}
          </pre>
        ) : (
          <div className="flex h-full items-center justify-center px-4 text-center text-[11px] text-subtle">
            Enter a request URL to generate a client snippet.
          </div>
        )}
      </div>
    </aside>
  );
};

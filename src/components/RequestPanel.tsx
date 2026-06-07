import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Save, Send, Eye, EyeOff } from 'lucide-react';
import { HttpRequest, HttpMethod, BodyType, KeyValue, Collection } from '../types';

interface RequestPanelProps {
  request: HttpRequest;
  collections: Collection[];
  onChangeRequest: (req: HttpRequest) => void;
  onSend: () => void;
  onSave: (collectionId: string, requestName: string) => void;
  loading: boolean;
}

const methodSelectColor = (method: HttpMethod) => {
  switch (method) {
    case 'GET': return 'text-method-get border-method-get/30 bg-method-get/10';
    case 'POST': return 'text-method-post border-method-post/30 bg-method-post/10';
    case 'PUT': return 'text-method-put border-method-put/30 bg-method-put/10';
    case 'DELETE': return 'text-method-delete border-method-delete/30 bg-method-delete/10';
    case 'PATCH': return 'text-method-patch border-method-patch/30 bg-method-patch/10';
    default: return 'text-fg border-border bg-raised';
  }
};

const inputCls =
  'rounded border border-border bg-input px-3 py-1.5 text-xs text-fg placeholder-subtle outline-none focus:border-accent/50';
const addBtnCls =
  'flex items-center gap-1 rounded border border-border bg-surface px-2.5 py-1 text-xs text-accent-text transition-all hover:border-strong';
const sectionLabel = 'text-xs font-semibold uppercase tracking-wider text-muted';
const emptyCls = 'rounded border border-dashed border-border bg-app/30 py-4 text-center text-xs text-subtle';

export const RequestPanel: React.FC<RequestPanelProps> = ({
  request,
  collections,
  onChangeRequest,
  onSend,
  onSave,
  loading
}) => {
  const [activeTab, setActiveTab] = useState<'params' | 'headers' | 'body' | 'auth' | 'settings'>('params');
  const [rawType, setRawType] = useState<'text' | 'json' | 'xml' | 'html'>('json');
  const [authType, setAuthType] = useState<'none' | 'bearer' | 'basic' | 'apikey'>('none');

  // Auth details state
  const [bearerToken, setBearerToken] = useState('');
  const [basicUser, setBasicUser] = useState('');
  const [basicPass, setBasicPass] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [apiKeyName, setApiKeyName] = useState('X-API-Key');
  const [apiKeyValue, setApiKeyValue] = useState('');
  const [apiKeyAddto, setApiKeyAddto] = useState<'header' | 'query'>('header');

  // Save dialog state
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [saveName, setSaveName] = useState(request.name || 'My Request');
  const [targetCollectionId, setTargetCollectionId] = useState('');

  // 1. Sync URL query params with Params editor
  // Parse params from URL when URL is edited manually
  const handleUrlChange = (newUrl: string) => {
    let newParams: KeyValue[] = [...request.params];

    try {
      if (newUrl.includes('?')) {
        const parts = newUrl.split('?');
        const queryString = parts[1];
        const urlParams = new URLSearchParams(queryString);

        // Build new params array based on url query
        const parsedParams: KeyValue[] = [];
        urlParams.forEach((value, key) => {
          parsedParams.push({ key, value, enabled: true });
        });

        // Merge existing params that might have been disabled, but prioritize url ones
        newParams = parsedParams;
      } else {
        // If there's no query in the URL, we keep disabled params but remove enabled ones,
        // or just clear the enabled params. Let's clear enabled ones.
        newParams = request.params.filter(p => !p.enabled);
      }
    } catch (e) {
      // Ignore URL parsing errors during half-typed URLs
    }

    onChangeRequest({
      ...request,
      url: newUrl,
      params: newParams
    });
  };

  // Re-build URL query string when params are edited
  const updateUrlFromParams = (paramsList: KeyValue[]) => {
    let baseUrl = request.url.split('?')[0] || '';
    const enabledParams = paramsList.filter(p => p.enabled && p.key.trim() !== '');

    if (enabledParams.length > 0) {
      const searchParams = new URLSearchParams();
      enabledParams.forEach(p => {
        searchParams.append(p.key, p.value);
      });
      baseUrl = `${baseUrl}?${searchParams.toString()}`;
    }

    onChangeRequest({
      ...request,
      url: baseUrl,
      params: paramsList
    });
  };

  // Helper to add parameter row
  const addParam = () => {
    const newParams = [...request.params, { key: '', value: '', enabled: true }];
    updateUrlFromParams(newParams);
  };

  const updateParam = (index: number, fields: Partial<KeyValue>) => {
    const newParams = request.params.map((p, i) => i === index ? { ...p, ...fields } : p);
    updateUrlFromParams(newParams);
  };

  const deleteParam = (index: number) => {
    const newParams = request.params.filter((_, i) => i !== index);
    updateUrlFromParams(newParams);
  };

  // 2. Headers Management
  const addHeader = () => {
    onChangeRequest({
      ...request,
      headers: [...request.headers, { key: '', value: '', enabled: true }]
    });
  };

  const updateHeader = (index: number, fields: Partial<KeyValue>) => {
    const newHeaders = request.headers.map((h, i) => i === index ? { ...h, ...fields } : h);
    onChangeRequest({ ...request, headers: newHeaders });
  };

  const deleteHeader = (index: number) => {
    const newHeaders = request.headers.filter((_, i) => i !== index);
    onChangeRequest({ ...request, headers: newHeaders });
  };

  // 3. Body Management (Form data / Url encoded)
  const addBodyFormRow = () => {
    onChangeRequest({
      ...request,
      bodyForm: [...request.bodyForm, { key: '', value: '', enabled: true, type: 'text' }]
    });
  };

  const updateBodyFormRow = (index: number, fields: Partial<KeyValue>) => {
    const newBodyForm = request.bodyForm.map((f, i) => i === index ? { ...f, ...fields } : f);
    onChangeRequest({ ...request, bodyForm: newBodyForm });
  };

  const deleteBodyFormRow = (index: number) => {
    const newBodyForm = request.bodyForm.filter((_, i) => i !== index);
    onChangeRequest({ ...request, bodyForm: newBodyForm });
  };

  // 4. Auth Appliers
  // Apply Auth dynamically to headers/params when sending
  const applyAuth = () => {
    let cleanHeaders = request.headers.filter(h =>
      !h.key.toLowerCase().startsWith('authorization') &&
      !(apiKeyAddto === 'header' && h.key === apiKeyName)
    );
    let cleanParams = request.params.filter(p =>
      !(apiKeyAddto === 'query' && p.key === apiKeyName)
    );

    if (authType === 'bearer' && bearerToken) {
      cleanHeaders.push({
        key: 'Authorization',
        value: `Bearer ${bearerToken}`,
        enabled: true
      });
    } else if (authType === 'basic' && (basicUser || basicPass)) {
      const encoded = btoa(`${basicUser}:${basicPass}`);
      cleanHeaders.push({
        key: 'Authorization',
        value: `Basic ${encoded}`,
        enabled: true
      });
    } else if (authType === 'apikey' && apiKeyName && apiKeyValue) {
      if (apiKeyAddto === 'header') {
        cleanHeaders.push({
          key: apiKeyName,
          value: apiKeyValue,
          enabled: true
        });
      } else {
        cleanParams.push({
          key: apiKeyName,
          value: apiKeyValue,
          enabled: true
        });
      }
    }

    // Re-build URL if query params changed due to API Key
    let baseUrl = request.url.split('?')[0] || '';
    const enabledParams = cleanParams.filter(p => p.enabled && p.key.trim() !== '');
    if (enabledParams.length > 0) {
      const searchParams = new URLSearchParams();
      enabledParams.forEach(p => {
        searchParams.append(p.key, p.value);
      });
      baseUrl = `${baseUrl}?${searchParams.toString()}`;
    }

    onChangeRequest({
      ...request,
      url: baseUrl,
      headers: cleanHeaders,
      params: cleanParams
    });
  };

  useEffect(() => {
    applyAuth();
  }, [authType, bearerToken, basicUser, basicPass, apiKeyName, apiKeyValue, apiKeyAddto]);

  // Handle header auto-setting for body types
  const handleBodyTypeChange = (type: BodyType) => {
    let cleanHeaders = request.headers.filter(h => h.key.toLowerCase() !== 'content-type');

    if (type === 'raw') {
      let contentType = 'text/plain';
      if (rawType === 'json') contentType = 'application/json';
      if (rawType === 'xml') contentType = 'application/xml';
      if (rawType === 'html') contentType = 'text/html';

      cleanHeaders.push({ key: 'Content-Type', value: contentType, enabled: true });
    } else if (type === 'urlencoded') {
      cleanHeaders.push({ key: 'Content-Type', value: 'application/x-www-form-urlencoded', enabled: true });
    }

    onChangeRequest({
      ...request,
      bodyType: type,
      headers: cleanHeaders
    });
  };

  const handleRawTypeChange = (type: 'text' | 'json' | 'xml' | 'html') => {
    setRawType(type);
    let contentType = 'text/plain';
    if (type === 'json') contentType = 'application/json';
    if (type === 'xml') contentType = 'application/xml';
    if (type === 'html') contentType = 'text/html';

    const cleanHeaders = request.headers.filter(h => h.key.toLowerCase() !== 'content-type');
    cleanHeaders.push({ key: 'Content-Type', value: contentType, enabled: true });

    onChangeRequest({
      ...request,
      headers: cleanHeaders
    });
  };

  const handleSaveClick = () => {
    setSaveName(request.name || 'My Request');
    if (collections.length > 0) {
      setTargetCollectionId(collections[0].id);
    }
    setShowSaveModal(true);
  };

  const handleSaveConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetCollectionId) return;
    onSave(targetCollectionId, saveName.trim());
    setShowSaveModal(false);
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col bg-surface">
      {/* Top Address Bar */}
      <div className="flex items-center gap-3 border-b border-border bg-surface p-3">
        <select
          value={request.method}
          onChange={(e) => onChangeRequest({ ...request, method: e.target.value as HttpMethod })}
          className={`h-10 cursor-pointer rounded border px-3 py-2 text-sm font-extrabold outline-none ${methodSelectColor(request.method)}`}
        >
          <option value="GET">GET</option>
          <option value="POST">POST</option>
          <option value="PUT">PUT</option>
          <option value="DELETE">DELETE</option>
          <option value="PATCH">PATCH</option>
          <option value="HEAD">HEAD</option>
          <option value="OPTIONS">OPTIONS</option>
        </select>

        <input
          id="postern-url-input"
          type="text"
          value={request.url}
          onChange={(e) => handleUrlChange(e.target.value)}
          placeholder="Enter request URL (e.g. https://httpbin.org/get)"
          className="h-10 flex-1 rounded border border-border bg-input px-4 font-mono text-sm text-fg placeholder-subtle outline-none transition-all focus:border-accent/60"
        />

        <button
          onClick={onSend}
          disabled={loading || !request.url}
          className="flex h-10 shrink-0 items-center gap-2 rounded bg-accent px-5 text-sm font-semibold text-accent-fg shadow-lg transition-all active:scale-95 hover:bg-accent-hover disabled:bg-raised disabled:text-subtle disabled:shadow-none"
        >
          {loading ? (
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-accent-fg border-t-transparent" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          Send
        </button>

        <button
          id="postern-save-btn"
          onClick={handleSaveClick}
          className="flex h-10 shrink-0 items-center gap-2 rounded border border-border px-4 text-sm font-semibold text-muted transition-all hover:border-strong hover:bg-raised hover:text-fg"
        >
          <Save className="h-4 w-4" />
          Save
        </button>
      </div>

      {/* Tabs Menu */}
      <div className="flex border-b border-border bg-surface text-xs">
        {(['params', 'headers', 'body', 'auth', 'settings'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`border-b-2 px-5 py-3 font-semibold capitalize tracking-wide transition-all ${
              activeTab === tab
                ? 'border-accent text-accent-text'
                : 'border-transparent text-muted hover:text-fg'
            }`}
          >
            {tab}
            {tab === 'params' && request.params.length > 0 && (
              <span className="ml-1.5 rounded bg-raised px-1.5 py-0.5 text-[9px] font-extrabold text-subtle">
                {request.params.length}
              </span>
            )}
            {tab === 'headers' && request.headers.length > 0 && (
              <span className="ml-1.5 rounded bg-raised px-1.5 py-0.5 text-[9px] font-extrabold text-subtle">
                {request.headers.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab Contents Panel */}
      <div className="flex-1 overflow-y-auto bg-app/20 p-4">

        {/* PARAMS */}
        {activeTab === 'params' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className={sectionLabel}>Query Parameters</h3>
              <button onClick={addParam} className={addBtnCls}>
                <Plus className="h-3.5 w-3.5" /> Add Param
              </button>
            </div>

            {request.params.length === 0 ? (
              <p className={emptyCls}>No parameters defined. They will be auto-populated from the URL query.</p>
            ) : (
              <div className="space-y-1.5 font-mono">
                {request.params.map((param, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={param.enabled}
                      onChange={(e) => updateParam(index, { enabled: e.target.checked })}
                      className="h-4 w-4 accent-[var(--color-accent)]"
                    />
                    <input
                      type="text"
                      placeholder="Parameter Key"
                      value={param.key}
                      onChange={(e) => updateParam(index, { key: e.target.value })}
                      className={`flex-1 ${inputCls}`}
                    />
                    <input
                      type="text"
                      placeholder="Value"
                      value={param.value}
                      onChange={(e) => updateParam(index, { value: e.target.value })}
                      className={`flex-1 ${inputCls}`}
                    />
                    <button onClick={() => deleteParam(index)} className="p-1.5 text-subtle transition-colors hover:text-error">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* HEADERS */}
        {activeTab === 'headers' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className={sectionLabel}>Headers</h3>
              <button onClick={addHeader} className={addBtnCls}>
                <Plus className="h-3.5 w-3.5" /> Add Header
              </button>
            </div>

            {request.headers.length === 0 ? (
              <p className={emptyCls}>No headers defined.</p>
            ) : (
              <div className="space-y-1.5 font-mono">
                {request.headers.map((header, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={header.enabled}
                      onChange={(e) => updateHeader(index, { enabled: e.target.checked })}
                      className="h-4 w-4 accent-[var(--color-accent)]"
                    />
                    <input
                      type="text"
                      placeholder="Header Key"
                      value={header.key}
                      onChange={(e) => updateHeader(index, { key: e.target.value })}
                      className={`flex-1 ${inputCls}`}
                    />
                    <input
                      type="text"
                      placeholder="Value"
                      value={header.value}
                      onChange={(e) => updateHeader(index, { value: e.target.value })}
                      className={`flex-1 ${inputCls}`}
                    />
                    <button onClick={() => deleteHeader(index)} className="p-1.5 text-subtle transition-colors hover:text-error">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* AUTH */}
        {activeTab === 'auth' && (
          <div className="max-w-lg space-y-4">
            <div>
              <label className={`${sectionLabel} mb-1.5 block`}>Authentication Type</label>
              <select
                value={authType}
                onChange={(e) => setAuthType(e.target.value as any)}
                className={`w-full cursor-pointer ${inputCls}`}
              >
                <option value="none">No Auth</option>
                <option value="bearer">Bearer Token</option>
                <option value="basic">Basic Auth</option>
                <option value="apikey">API Key</option>
              </select>
            </div>

            {/* Bearer Token */}
            {authType === 'bearer' && (
              <div className="space-y-2 rounded border border-border bg-app/40 p-3">
                <label className="mb-1 block text-xs font-semibold text-fg">Bearer Token</label>
                <div className="flex gap-2">
                  <input
                    type="password"
                    placeholder="Token"
                    value={bearerToken}
                    onChange={(e) => setBearerToken(e.target.value)}
                    className={`flex-1 font-mono ${inputCls}`}
                  />
                </div>
              </div>
            )}

            {/* Basic Auth */}
            {authType === 'basic' && (
              <div className="space-y-3 rounded border border-border bg-app/40 p-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-fg">Username</label>
                    <input
                      type="text"
                      placeholder="Username"
                      value={basicUser}
                      onChange={(e) => setBasicUser(e.target.value)}
                      className={`w-full ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-fg">Password</label>
                    <div className="relative flex items-center">
                      <input
                        type={showPass ? "text" : "password"}
                        placeholder="Password"
                        value={basicPass}
                        onChange={(e) => setBasicPass(e.target.value)}
                        className={`w-full pr-8 font-mono ${inputCls}`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass(!showPass)}
                        className="absolute right-2 text-subtle hover:text-fg"
                      >
                        {showPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* API Key */}
            {authType === 'apikey' && (
              <div className="space-y-3 rounded border border-border bg-app/40 p-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-fg">Key</label>
                    <input
                      type="text"
                      placeholder="e.g. X-API-Key"
                      value={apiKeyName}
                      onChange={(e) => setApiKeyName(e.target.value)}
                      className={`w-full ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-fg">Value</label>
                    <input
                      type="text"
                      placeholder="Value"
                      value={apiKeyValue}
                      onChange={(e) => setApiKeyValue(e.target.value)}
                      className={`w-full ${inputCls}`}
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-fg">Add to</label>
                  <select
                    value={apiKeyAddto}
                    onChange={(e) => setApiKeyAddto(e.target.value as any)}
                    className={`w-full cursor-pointer ${inputCls}`}
                  >
                    <option value="header">Header</option>
                    <option value="query">Query Params</option>
                  </select>
                </div>
              </div>
            )}
          </div>
        )}

        {/* REQUEST BODY */}
        {activeTab === 'body' && (
          <div className="flex h-full min-h-[300px] flex-col space-y-4">
            {/* Body Type Selectors */}
            <div className="flex gap-4 border-b border-border pb-2.5 text-xs">
              {(['none', 'raw', 'urlencoded', 'formdata'] as const).map((bType) => (
                <label key={bType} className="flex cursor-pointer items-center gap-1.5 text-muted hover:text-fg">
                  <input
                    type="radio"
                    name="bodyType"
                    checked={request.bodyType === bType}
                    onChange={() => handleBodyTypeChange(bType)}
                    className="h-3.5 w-3.5 accent-[var(--color-accent)]"
                  />
                  <span className={`capitalize ${request.bodyType === bType ? 'font-semibold text-accent-text' : ''}`}>{bType}</span>
                </label>
              ))}
            </div>

            {/* NONE */}
            {request.bodyType === 'none' && (
              <p className={emptyCls}>This request does not have a body.</p>
            )}

            {/* RAW BODY */}
            {request.bodyType === 'raw' && (
              <div className="flex min-h-[200px] flex-1 flex-col gap-2">
                <div className="flex items-center justify-between">
                  <select
                    value={rawType}
                    onChange={(e) => handleRawTypeChange(e.target.value as any)}
                    className="cursor-pointer rounded border border-border bg-input px-2.5 py-1 text-[11px] font-semibold text-muted"
                  >
                    <option value="text">Text (Plain)</option>
                    <option value="json">JSON (application/json)</option>
                    <option value="xml">XML (application/xml)</option>
                    <option value="html">HTML (text/html)</option>
                  </select>
                </div>
                <textarea
                  value={request.bodyRaw}
                  onChange={(e) => onChangeRequest({ ...request, bodyRaw: e.target.value })}
                  placeholder={rawType === 'json' ? '{\n  "key": "value"\n}' : 'Enter raw body content...'}
                  className="h-full min-h-[180px] flex-1 resize-none rounded border border-border bg-input p-3 font-mono text-xs text-fg outline-none focus:border-accent/50"
                />
              </div>
            )}

            {/* URLENCODED */}
            {request.bodyType === 'urlencoded' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className={sectionLabel}>URL-Encoded Fields</h4>
                  <button onClick={addBodyFormRow} className={addBtnCls}>
                    <Plus className="h-3.5 w-3.5" /> Add Field
                  </button>
                </div>
                {request.bodyForm.length === 0 ? (
                  <p className={emptyCls}>No fields added.</p>
                ) : (
                  <div className="space-y-1.5 font-mono">
                    {request.bodyForm.map((field, index) => (
                      <div key={index} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={field.enabled}
                          onChange={(e) => updateBodyFormRow(index, { enabled: e.target.checked })}
                          className="h-4 w-4 accent-[var(--color-accent)]"
                        />
                        <input
                          type="text"
                          placeholder="Key"
                          value={field.key}
                          onChange={(e) => updateBodyFormRow(index, { key: e.target.value })}
                          className={`flex-1 ${inputCls}`}
                        />
                        <input
                          type="text"
                          placeholder="Value"
                          value={field.value}
                          onChange={(e) => updateBodyFormRow(index, { value: e.target.value })}
                          className={`flex-1 ${inputCls}`}
                        />
                        <button onClick={() => deleteBodyFormRow(index)} className="p-1.5 text-subtle transition-colors hover:text-error">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* FORM DATA */}
            {request.bodyType === 'formdata' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className={sectionLabel}>Multipart Form Data</h4>
                  <button onClick={addBodyFormRow} className={addBtnCls}>
                    <Plus className="h-3.5 w-3.5" /> Add Field
                  </button>
                </div>
                {request.bodyForm.length === 0 ? (
                  <p className={emptyCls}>No form-data fields added.</p>
                ) : (
                  <div className="space-y-1.5 font-mono">
                    {request.bodyForm.map((field, index) => (
                      <div key={index} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={field.enabled}
                          onChange={(e) => updateBodyFormRow(index, { enabled: e.target.checked })}
                          className="h-4 w-4 accent-[var(--color-accent)]"
                        />
                        <input
                          type="text"
                          placeholder="Key"
                          value={field.key}
                          onChange={(e) => updateBodyFormRow(index, { key: e.target.value })}
                          className={`flex-1 ${inputCls}`}
                        />
                        <select
                          value={field.type || 'text'}
                          onChange={(e) => updateBodyFormRow(index, { type: e.target.value as any, value: '' })}
                          className="cursor-pointer rounded border border-border bg-input px-2.5 py-1.5 text-xs text-muted outline-none focus:border-accent/50"
                        >
                          <option value="text">Text</option>
                          <option value="file">File Path</option>
                        </select>
                        <input
                          type="text"
                          placeholder={field.type === 'file' ? "Absolute file path (e.g. /home/user/image.png)" : "Value"}
                          value={field.value}
                          onChange={(e) => updateBodyFormRow(index, { value: e.target.value })}
                          className={`flex-[1.5] ${inputCls}`}
                        />
                        <button onClick={() => deleteBodyFormRow(index)} className="p-1.5 text-subtle transition-colors hover:text-error">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

          </div>
        )}

        {/* SETTINGS */}
        {activeTab === 'settings' && (
          <div className="max-w-lg space-y-4">
            <h3 className={sectionLabel}>Request Settings</h3>

            <div className="space-y-3 rounded border border-border bg-app/40 p-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-fg">Request Timeout (ms)</label>
                <input
                  type="number"
                  placeholder="No Timeout (0 or blank)"
                  value={request.settings.timeout_ms || ''}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    onChangeRequest({
                      ...request,
                      settings: {
                        ...request.settings,
                        timeout_ms: isNaN(val) ? null : val
                      }
                    });
                  }}
                  className={`w-full font-mono ${inputCls}`}
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <div>
                  <span className="block text-xs font-semibold text-fg">SSL Verification</span>
                  <span className="block text-[10px] text-subtle">Ignore invalid, self-signed certificates. Use with caution.</span>
                </div>
                <label className="relative inline-flex cursor-pointer items-center">
                  <input
                    type="checkbox"
                    checked={request.settings.danger_accept_invalid_certs}
                    onChange={(e) => onChangeRequest({
                      ...request,
                      settings: {
                        ...request.settings,
                        danger_accept_invalid_certs: e.target.checked
                      }
                    })}
                    className="peer sr-only"
                  />
                  <div className="h-5 w-9 rounded-full bg-strong after:absolute after:left-[2px] after:top-[2px] after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-all after:content-[''] peer-checked:bg-error peer-checked:after:translate-x-full"></div>
                </label>
              </div>
            </div>
          </div>
        )}

      </div>

      {/* Save Modal */}
      {showSaveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay p-4 backdrop-blur-sm">
          <form onSubmit={handleSaveConfirm} className="animate-scale-in flex w-full max-w-md flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-2xl">
            <div>
              <h3 className="text-sm font-bold text-fg">Save Request</h3>
              <p className="mt-0.5 text-[11px] text-muted">Save this request to a collection to reuse it later.</p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-muted">Request Name</label>
                <input
                  type="text"
                  required
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  className={`w-full ${inputCls}`}
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-muted">Target Collection</label>
                {collections.length === 0 ? (
                  <p className="rounded border border-error/20 bg-error/5 p-2 text-xs text-error">
                    Please create a collection in the sidebar first.
                  </p>
                ) : (
                  <select
                    value={targetCollectionId}
                    onChange={(e) => setTargetCollectionId(e.target.value)}
                    className={`w-full cursor-pointer ${inputCls}`}
                  >
                    {collections.map(col => (
                      <option key={col.id} value={col.id}>{col.name}</option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            <div className="mt-2 flex justify-end gap-2.5 border-t border-border pt-3">
              <button
                type="button"
                onClick={() => setShowSaveModal(false)}
                className="rounded border border-border px-4 py-2 text-xs text-muted transition-colors hover:border-strong hover:text-fg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={collections.length === 0}
                className="rounded bg-accent px-4 py-2 text-xs font-semibold text-accent-fg shadow transition-colors hover:bg-accent-hover disabled:bg-raised disabled:text-subtle"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
};

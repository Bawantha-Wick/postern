import React, { useState } from 'react';
import { Plus, Trash2, X, Save, ShieldCheck } from 'lucide-react';
import { Environment, EnvironmentVariable } from '../types';

interface VariableManagerProps {
  environment: Environment;
  onSave: (env: Environment) => void;
  onClose: () => void;
}

const inputCls =
  'rounded border border-border bg-input px-3 py-1.5 text-xs text-fg placeholder-subtle outline-none focus:border-accent/50';

export const VariableManager: React.FC<VariableManagerProps> = ({
  environment,
  onSave,
  onClose
}) => {
  const [name, setName] = useState(environment.name);
  const [variables, setVariables] = useState<EnvironmentVariable[]>(environment.variables);

  const addVariable = () => {
    setVariables([...variables, { key: '', value: '', enabled: true }]);
  };

  const updateVariable = (index: number, fields: Partial<EnvironmentVariable>) => {
    const updated = variables.map((v, i) => i === index ? { ...v, ...fields } : v);
    setVariables(updated);
  };

  const deleteVariable = (index: number) => {
    const updated = variables.filter((_, i) => i !== index);
    setVariables(updated);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim()) {
      onSave({
        ...environment,
        name: name.trim(),
        variables: variables.filter(v => v.key.trim() !== '')
      });
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay p-4 backdrop-blur-sm">
      <form onSubmit={handleSave} className="animate-scale-in flex max-h-[85vh] w-full max-w-2xl flex-col rounded-xl border border-border bg-surface p-6 shadow-2xl">
        {/* Header */}
        <div className="mb-4 flex items-center justify-between border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-accent-text" />
            <div>
              <h3 className="text-sm font-bold text-fg">Manage Environment</h3>
              <p className="mt-0.5 text-[11px] text-muted">Use variables via double curly brackets in request, like {"{{variableName}}"}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-subtle transition-colors hover:text-fg"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Environment Name */}
        <div className="mb-4">
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">Environment Name</label>
          <input
            type="text"
            required
            placeholder="e.g. Production"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={`w-full ${inputCls}`}
          />
        </div>

        {/* Variables List */}
        <div className="mb-4 min-h-[150px] flex-1 space-y-2 overflow-y-auto pr-1">
          <div className="flex items-center justify-between pb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">Variables</span>
            <button
              type="button"
              onClick={addVariable}
              className="flex items-center gap-1 rounded border border-border bg-input px-2.5 py-1.5 text-xs text-accent-text transition-all hover:border-strong"
            >
              <Plus className="h-3.5 w-3.5" /> Add Variable
            </button>
          </div>

          {variables.length === 0 ? (
            <p className="rounded border border-dashed border-border bg-app/30 py-6 text-center text-xs text-subtle">No variables defined. Define variables to store values like API keys or base URLs.</p>
          ) : (
            <div className="space-y-1.5 font-mono">
              {variables.map((variable, index) => (
                <div key={index} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={variable.enabled}
                    onChange={(e) => updateVariable(index, { enabled: e.target.checked })}
                    className="h-4 w-4 cursor-pointer accent-[var(--color-accent)]"
                  />
                  <input
                    type="text"
                    placeholder="Variable Key (e.g. baseUrl)"
                    value={variable.key}
                    onChange={(e) => updateVariable(index, { key: e.target.value })}
                    className={`flex-1 ${inputCls}`}
                  />
                  <input
                    type="text"
                    placeholder="Value"
                    value={variable.value}
                    onChange={(e) => updateVariable(index, { value: e.target.value })}
                    className={`flex-1 ${inputCls}`}
                  />
                  <button
                    type="button"
                    onClick={() => deleteVariable(index)}
                    className="p-1.5 text-subtle transition-colors hover:text-error"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex shrink-0 justify-end gap-2.5 border-t border-border pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-border px-4 py-2 text-xs text-muted transition-colors hover:border-strong hover:text-fg"
          >
            Close
          </button>
          <button
            type="submit"
            className="flex items-center gap-1.5 rounded bg-accent px-4 py-2 text-xs font-semibold text-accent-fg shadow transition-colors hover:bg-accent-hover"
          >
            <Save className="h-4 w-4" /> Save Changes
          </button>
        </div>
      </form>
    </div>
  );
};

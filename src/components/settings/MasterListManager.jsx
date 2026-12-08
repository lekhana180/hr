import React, { useState } from 'react';

/**
 * Reusable CRUD table + inline add form for master configuration lists
 * (Work Locations, Salary Locations, Designations, Employee Roles, Document Master).
 */
const MasterListManager = ({
  title,
  description,
  items = [],
  fields = [],
  saving = false,
  onSaveList,
  emptyMessage = 'No items configured yet.'
}) => {
  const buildInitialForm = () =>
    fields.reduce((acc, f) => {
      acc[f.name] = f.defaultValue ?? (f.type === 'checkbox' ? false : '');
      return acc;
    }, {});

  const [form, setForm] = useState(buildInitialForm);

  const handleAdd = async (e) => {
    e.preventDefault();
    const requiredMissing = fields.some(
      (f) => f.required && (typeof form[f.name] === 'string' ? !form[f.name].trim() : !form[f.name])
    );
    if (requiredMissing) return;

    const newItem = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      ...fields.reduce((acc, f) => {
        acc[f.name] = typeof form[f.name] === 'string' ? form[f.name].trim() : form[f.name];
        return acc;
      }, {}),
      status: 'Active'
    };

    const nextItems = [...items, newItem];
    const ok = await onSaveList(nextItems);
    if (ok !== false) {
      setForm(buildInitialForm());
    }
  };

  const handleToggleStatus = async (id) => {
    const nextItems = items.map((item) =>
      item.id === id
        ? { ...item, status: item.status === 'Inactive' ? 'Active' : 'Inactive' }
        : item
    );
    await onSaveList(nextItems);
  };

  const handleDelete = async (id) => {
    const nextItems = items.filter((item) => item.id !== id);
    await onSaveList(nextItems);
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">{title}</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{description}</p>
      </div>

      {/* Inline Add Form */}
      <form
        onSubmit={handleAdd}
        className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end text-xs"
      >
        {fields.map((field) => (
          <div key={field.name} className={field.colSpan || ''}>
            {field.type === 'checkbox' ? (
              <label className="flex items-center gap-2 h-9 cursor-pointer select-none font-semibold text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={Boolean(form[field.name])}
                  onChange={(e) => setForm((prev) => ({ ...prev, [field.name]: e.target.checked }))}
                  className="w-4 h-4 rounded text-blue-600 border-slate-300"
                />
                <span>{field.label}</span>
              </label>
            ) : (
              <>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {field.label} {field.required ? '*' : ''}
                </label>
                {field.type === 'select' ? (
                  <select
                    required={field.required}
                    value={form[field.name]}
                    onChange={(e) => setForm((prev) => ({ ...prev, [field.name]: e.target.value }))}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  >
                    {(field.options || []).map((opt) => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    type={field.type || 'text'}
                    required={field.required}
                    value={form[field.name]}
                    onChange={(e) => setForm((prev) => ({ ...prev, [field.name]: e.target.value }))}
                    placeholder={field.placeholder || ''}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                )}
              </>
            )}
          </div>
        ))}

        <div>
          <button
            type="submit"
            disabled={saving}
            className="w-full h-9 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-sm transition-colors disabled:opacity-50"
          >
            {saving ? 'Saving...' : '+ Add'}
          </button>
        </div>
      </form>

      {/* Items Table */}
      {items.length === 0 ? (
        <div className="p-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl text-xs text-slate-400">
          {emptyMessage}
        </div>
      ) : (
        <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-[11px] font-semibold text-slate-400">
                  {fields.map((f) => (
                    <th key={f.name} className="py-3 px-4">{f.label}</th>
                  ))}
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    {fields.map((f) => (
                      <td key={f.name} className="py-3 px-4 text-slate-700 dark:text-slate-200">
                        {f.type === 'checkbox' ? (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              item[f.name]
                                ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                                : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                            }`}
                          >
                            {item[f.name] ? 'Yes' : 'No'}
                          </span>
                        ) : (
                          <span className={f.primary ? 'font-bold text-slate-900 dark:text-white' : ''}>
                            {item[f.name] || '—'}
                          </span>
                        )}
                      </td>
                    ))}
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          item.status !== 'Inactive'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {item.status || 'Active'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleToggleStatus(item.id)}
                          className="text-[11px] font-semibold text-blue-600 hover:underline disabled:opacity-50"
                        >
                          {item.status !== 'Inactive' ? 'Disable' : 'Enable'}
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleDelete(item.id)}
                          className="text-[11px] font-semibold text-rose-600 hover:underline disabled:opacity-50"
                        >
                          Remove
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default MasterListManager;

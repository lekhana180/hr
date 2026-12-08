import React, { useState, useRef } from 'react';
import { employeeAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const HEADER_ALIASES = {
  name: 'name',
  fullname: 'name',
  'full name': 'name',
  employeename: 'name',
  'employee name': 'name',
  email: 'email',
  workemail: 'email',
  'work email': 'email',
  phone: 'phone',
  mobile: 'phone',
  phonenumber: 'phone',
  'phone number': 'phone',
  department: 'department',
  dept: 'department',
  designation: 'designation',
  title: 'designation',
  jobtitle: 'designation',
  'job title': 'designation',
  role: 'role',
  salary: 'salary',
  ctc: 'salary',
  employmenttype: 'employmentType',
  'employment type': 'employmentType',
  worklocation: 'workLocation',
  'work location': 'workLocation',
  location: 'workLocation',
  joiningdate: 'joiningDate',
  'joining date': 'joiningDate',
  joindate: 'joiningDate',
  manager: 'manager',
  reportingmanager: 'manager',
  'reporting manager': 'manager',
  employeecode: 'employeeCode',
  'employee code': 'employeeCode',
  employeeid: 'employeeCode',
  'employee id': 'employeeCode'
};

function detectDelimiter(headerLine) {
  const candidates = [',', '\t', ';', '|'];
  let best = ',';
  let maxCount = 0;
  for (const delim of candidates) {
    const count = headerLine.split(delim).length - 1;
    if (count > maxCount) {
      maxCount = count;
      best = delim;
    }
  }
  return best;
}

function parseDelimitedLine(line, delimiter) {
  const fields = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

function parseClientFileText(rawText) {
  const lines = rawText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return { rows: [], error: 'File must contain a header row and at least one employee row.' };
  }

  const delimiter = detectDelimiter(lines[0]);
  const rawHeaders = parseDelimitedLine(lines[0], delimiter);
  const mappedHeaders = rawHeaders.map((h) => {
    const key = h.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
    return HEADER_ALIASES[key] || HEADER_ALIASES[key.replace(/\s+/g, '')] || null;
  });

  if (!mappedHeaders.includes('name') || !mappedHeaders.includes('email')) {
    return {
      rows: [],
      error: 'Header row must include at least "name" and "email" columns.'
    };
  }

  const seenEmails = new Set();
  const rows = [];

  for (let i = 1; i < lines.length; i += 1) {
    const values = parseDelimitedLine(lines[i], delimiter);
    const obj = {};
    mappedHeaders.forEach((field, idx) => {
      if (field && values[idx] !== undefined) {
        obj[field] = values[idx];
      }
    });

    const name = (obj.name || '').trim();
    const email = (obj.email || '').trim().toLowerCase();
    let rowError = '';

    if (name.length < 2) {
      rowError = 'Name must be at least 2 characters';
    } else if (!EMAIL_REGEX.test(email)) {
      rowError = 'Invalid email address';
    } else if (seenEmails.has(email)) {
      rowError = 'Duplicate email in file';
    } else if (obj.salary && Number.isNaN(Number(String(obj.salary).replace(/,/g, '')))) {
      rowError = 'Invalid salary number';
    }

    if (!rowError) seenEmails.add(email);

    rows.push({
      rowNum: i,
      name,
      email,
      phone: obj.phone || '',
      department: obj.department || 'Engineering',
      designation: obj.designation || 'Staff',
      role: (obj.role || 'EMPLOYEE').toUpperCase(),
      salary: obj.salary ? Number(String(obj.salary).replace(/,/g, '')) : 0,
      employmentType: obj.employmentType || 'Full-Time',
      workLocation: obj.workLocation || 'In-Office (HQ)',
      joiningDate: obj.joiningDate || '',
      manager: obj.manager || '',
      employeeCode: obj.employeeCode || '',
      error: rowError
    });
  }

  return { rows, error: '' };
}

const downloadTemplate = (format) => {
  const delimiter = format === 'txt' ? '\t' : ',';
  const headers = [
    'name', 'email', 'phone', 'department', 'designation',
    'role', 'salary', 'employmentType', 'workLocation', 'joiningDate'
  ];
  const sampleRows = [
    ['Aarav Mehta', 'aarav.mehta@company.com', '+91 9876543210', 'Engineering', 'Software Engineer', 'EMPLOYEE', '85000', 'Full-Time', 'Bengaluru HQ', '2026-11-01'],
    ['Neha Kapoor', 'neha.kapoor@company.com', '+91 9876543211', 'People & HR', 'HR Executive', 'HR', '72000', 'Full-Time', 'Bengaluru HQ', '2026-11-05']
  ];
  const content = [headers.join(delimiter), ...sampleRows.map((r) => r.join(delimiter))].join('\n');
  const blob = new Blob([content], { type: format === 'txt' ? 'text/plain;charset=utf-8' : 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `employees_template.${format}`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

const BulkImportEmployeesModal = ({ isOpen, onClose, onSuccess }) => {
  const { showToast } = useAuth();
  const fileInputRef = useRef(null);

  const [fileName, setFileName] = useState('');
  const [parsedRows, setParsedRows] = useState([]);
  const [parseError, setParseError] = useState('');
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState(null);

  if (!isOpen) return null;

  const resetState = () => {
    setFileName('');
    setParsedRows([]);
    setParseError('');
    setResult(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFileSelected = (file) => {
    if (!file) return;
    setResult(null);
    setParseError('');

    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext !== 'csv' && ext !== 'txt') {
      setParseError('Only .csv and .txt files are supported.');
      setParsedRows([]);
      setFileName('');
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setParseError('File size exceeds the 2 MB limit.');
      setParsedRows([]);
      setFileName('');
      return;
    }

    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = typeof ev.target?.result === 'string' ? ev.target.result : '';
      const { rows, error } = parseClientFileText(text);
      if (error) {
        setParseError(error);
        setParsedRows([]);
      } else {
        setParsedRows(rows);
      }
    };
    reader.onerror = () => {
      setParseError('Failed to read the selected file.');
      setParsedRows([]);
    };
    reader.readAsText(file);
  };

  const validRows = parsedRows.filter((r) => !r.error);
  const invalidRows = parsedRows.filter((r) => r.error);

  const handleImport = async () => {
    if (validRows.length === 0) return;
    setImporting(true);
    try {
      const payload = validRows.map(({ error, rowNum, ...emp }) => emp);
      const res = await employeeAPI.bulkImport({ employees: payload });
      if (res.data?.success) {
        setResult(res.data);
        showToast(res.data.message || `Imported ${res.data.importedCount} employee(s).`, 'success');
        if (onSuccess) onSuccess();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Bulk import failed.', 'error');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="w-full max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-base text-slate-900 dark:text-white">
              Bulk Upload Employees (CSV / TXT)
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Upload a `.csv` (comma-separated) or `.txt` (tab, comma, semicolon, or pipe-separated) file with employee records.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 flex flex-col gap-4 overflow-y-auto text-xs">
          {/* Template Downloads */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
            <span className="text-slate-600 dark:text-slate-300 font-medium">
              Need a sample file format? Download a template:
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => downloadTemplate('csv')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-blue-600 font-semibold hover:bg-blue-50 dark:hover:bg-slate-800"
              >
                <span className="material-symbols-outlined text-[15px]">download</span>
                <span>Sample CSV</span>
              </button>
              <button
                type="button"
                onClick={() => downloadTemplate('txt')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-blue-600 font-semibold hover:bg-blue-50 dark:hover:bg-slate-800"
              >
                <span className="material-symbols-outlined text-[15px]">download</span>
                <span>Sample TXT</span>
              </button>
            </div>
          </div>

          {/* Dropzone / File Picker */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFileSelected(e.dataTransfer.files?.[0]);
            }}
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 rounded-2xl p-6 text-center cursor-pointer transition-colors bg-slate-50/50 dark:bg-slate-800/30"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt,text/csv,text/plain"
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
              className="hidden"
            />
            <span className="material-symbols-outlined text-[34px] text-blue-600">upload_file</span>
            <p className="font-bold text-sm text-slate-900 dark:text-white mt-1">
              {fileName ? `Selected: ${fileName}` : 'Click to choose or drag & drop CSV / TXT file'}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              Required columns: <code className="font-mono">name</code>, <code className="font-mono">email</code> · Optional: <code className="font-mono">phone, department, designation, role, salary, workLocation, joiningDate</code> (max 2 MB, up to 500 rows)
            </p>
          </div>

          {parseError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 font-medium">
              {parseError}
            </div>
          )}

          {/* Import Result Summary */}
          {result && (
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 font-bold text-emerald-800 dark:text-emerald-300">
                  <span className="material-symbols-outlined text-[18px]">check_circle</span>
                  <span>{result.message}</span>
                </div>
                {((result.failed && result.failed.length > 0) || (result.skipped && result.skipped.length > 0)) && (
                  <button
                    type="button"
                    onClick={() => {
                      const errItems = [
                        ...(result.failed || []).map((f) => ({
                          row: f.row || '',
                          name: f.name || '',
                          email: f.email || '',
                          error: f.reason || f.error || 'Validation error'
                        })),
                        ...(result.skipped || []).map((s) => ({
                          row: s.row || '',
                          name: s.name || '',
                          email: s.email || '',
                          error: s.reason || 'Already exists in database'
                        }))
                      ];
                      const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
                      const csv = '\uFEFF' + [
                        ['row', 'name', 'email', 'error'],
                        ...errItems.map((r) => [r.row, r.name, r.email, r.error])
                      ].map((row) => row.map(esc).join(',')).join('\r\n');
                      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `bulk_import_errors_${new Date().toISOString().split('T')[0]}.csv`;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                      URL.revokeObjectURL(url);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold"
                  >
                    <span className="material-symbols-outlined text-[14px]">download</span>
                    <span>Download Failed/Skipped CSV</span>
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-3 text-[11px]">
                <span className="text-emerald-700 dark:text-emerald-300 font-semibold">Imported: {result.importedCount}</span>
                <span className="text-amber-700 dark:text-amber-300 font-semibold">Skipped (existing): {result.skippedCount}</span>
                <span className="text-rose-700 dark:text-rose-300 font-semibold">Invalid: {result.failedCount}</span>
              </div>
              {result.skipped?.length > 0 && (
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  Skipped emails: {result.skipped.map((s) => s.email).join(', ')}
                </p>
              )}
            </div>
          )}

          {/* Preview Table */}
          {parsedRows.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  Preview ({parsedRows.length} rows)
                </span>
                <div className="flex items-center gap-3 text-[11px] font-semibold">
                  <span className="text-emerald-600">{validRows.length} valid</span>
                  {invalidRows.length > 0 && (
                    <>
                      <span className="text-rose-600">{invalidRows.length} invalid</span>
                      <button
                        type="button"
                        onClick={() => {
                          const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
                          const csv = '\uFEFF' + [
                            ['row', 'name', 'email', 'department', 'designation', 'role', 'salary', 'error'],
                            ...invalidRows.map((r) => [r.rowNum, r.name, r.email, r.department, r.designation, r.role, r.salary || '', r.error])
                          ].map((row) => row.map(esc).join(',')).join('\r\n');
                          const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = `bulk_import_invalid_rows_${new Date().toISOString().split('T')[0]}.csv`;
                          document.body.appendChild(a);
                          a.click();
                          document.body.removeChild(a);
                          URL.revokeObjectURL(url);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100"
                      >
                        <span className="material-symbols-outlined text-[13px]">download</span>
                        <span>Download Errors CSV</span>
                      </button>
                    </>
                  )}
                  <button type="button" onClick={resetState} className="text-slate-400 hover:text-slate-600 underline">
                    Clear
                  </button>
                </div>
              </div>

              <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden max-h-60 overflow-y-auto">
                <table className="w-full text-left text-[11px]">
                  <thead className="sticky top-0 bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-500">
                    <tr>
                      <th className="py-2 px-3">#</th>
                      <th className="py-2 px-3">Name</th>
                      <th className="py-2 px-3">Email</th>
                      <th className="py-2 px-3">Department</th>
                      <th className="py-2 px-3">Designation</th>
                      <th className="py-2 px-3">Role</th>
                      <th className="py-2 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {parsedRows.slice(0, 100).map((row) => (
                      <tr key={`${row.rowNum}-${row.email}`} className={row.error ? 'bg-rose-50/40 dark:bg-rose-950/20' : ''}>
                        <td className="py-2 px-3 font-mono text-slate-400">{row.rowNum}</td>
                        <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white">{row.name || '—'}</td>
                        <td className="py-2 px-3 font-mono text-slate-600 dark:text-slate-300">{row.email || '—'}</td>
                        <td className="py-2 px-3">{row.department}</td>
                        <td className="py-2 px-3">{row.designation}</td>
                        <td className="py-2 px-3 font-mono">{row.role}</td>
                        <td className="py-2 px-3">
                          {row.error ? (
                            <span className="text-rose-600 font-semibold">{row.error}</span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 font-semibold">
                              Ready
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {parsedRows.length > 100 && (
                <span className="text-[11px] text-slate-400">
                  Showing first 100 of {parsedRows.length} rows. All valid rows will be imported.
                </span>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50"
          >
            Close
          </button>
          <button
            type="button"
            disabled={importing || validRows.length === 0}
            onClick={handleImport}
            className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm disabled:opacity-50"
          >
            {importing ? 'Importing...' : `Import ${validRows.length} Employee${validRows.length === 1 ? '' : 's'}`}
          </button>
        </div>
      </div>
    </div>
  );
};

export default BulkImportEmployeesModal;

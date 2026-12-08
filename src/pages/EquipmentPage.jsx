import React, { useState } from 'react';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import { useAuth } from '../context/AuthContext';

const EquipmentPage = () => {
  const { user, showToast } = useAuth();
  const canManage = ['ADMIN', 'HR', 'HR ADMIN', 'HR_ADMIN'].includes((user?.role || '').toUpperCase());
  const [modalOpen, setModalOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [assets, setAssets] = useState(() => {
    try {
      const stored = localStorage.getItem('aisamrat_equipment');
      return stored ? JSON.parse(stored) : [];
    } catch (e) {
      return [];
    }
  });
  const [newAsset, setNewAsset] = useState({ tag: '', device: '', assignedTo: 'IT Stockroom', status: 'Available' });
  const [searchTerm, setSearchTerm] = useState('');

  const filteredAssets = assets.filter(item => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      (item.tag || '').toLowerCase().includes(q) ||
      (item.device || '').toLowerCase().includes(q) ||
      (item.assignedTo || '').toLowerCase().includes(q) ||
      (item.status || '').toLowerCase().includes(q)
    );
  });

  const handleAddAsset = (e) => {
    e.preventDefault();
    if (!newAsset.tag || !newAsset.device) return;
    const updated = [newAsset, ...assets];
    setAssets(updated);
    try {
      localStorage.setItem('aisamrat_equipment', JSON.stringify(updated));
    } catch (e) {}
    showToast(`Asset ${newAsset.tag} registered.`, 'success');
    setModalOpen(false);
    setNewAsset({ tag: '', device: '', assignedTo: 'IT Stockroom', status: 'Available' });
  };

  return (
    <div className="flex min-h-screen lg:h-screen bg-slate-50 dark:bg-slate-950 font-sans lg:overflow-hidden">
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      <div className="flex-1 flex flex-col min-w-0 lg:h-full lg:overflow-hidden">
        <Navbar
          breadcrumb="Hardware Inventory"
          onToggleMobileMenu={() => setMobileOpen(prev => !prev)}
        />

        <main className="p-6 lg:p-10 flex flex-col gap-6 max-w-7xl w-full mx-auto flex-1 min-h-0 lg:overflow-y-auto">
          {/* Header with Search Bar */}
          <div className="flex flex-col gap-4 border-b border-slate-200/80 dark:border-slate-800 pb-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Equipment & Assets
                </h1>
                <span className="text-xs text-slate-500 dark:text-slate-400 mt-1 block">
                  Track enterprise devices and hardware allocations ({assets.length} Registered).
                </span>
              </div>

              {canManage && (
                <button
                  onClick={() => setModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-md shadow-blue-600/20 transition-all cursor-pointer shrink-0 self-start sm:self-auto"
                >
                  <span className="material-symbols-outlined text-[16px]">add</span>
                  <span>+ Add Equipment</span>
                </button>
              )}
            </div>

            {/* Search Bar */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-2.5 shadow-2xs flex items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[18px]">search</span>
                <input
                  type="text"
                  placeholder="Search assets by tag, device model, assigned employee, status..."
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200/80 dark:border-slate-800 text-[11px] font-semibold text-slate-400">
                    <th className="py-3.5 px-6 font-semibold">Asset Tag</th>
                    <th className="py-3.5 px-6 font-semibold">Device</th>
                    <th className="py-3.5 px-6 font-semibold">Assigned To</th>
                    <th className="py-3.5 px-6 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredAssets.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="py-12 text-center text-slate-400">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <span className="material-symbols-outlined text-[28px] text-slate-300 dark:text-slate-600">devices</span>
                          <span className="text-xs font-medium">
                            {searchTerm ? 'No assets matching your search query.' : 'No equipment registered yet.'}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {searchTerm ? 'Try adjusting your search terms.' : 'Click "+ Add Equipment" to track company devices and allocations.'}
                          </span>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredAssets.map((item) => (
                      <tr key={item.tag} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-4 px-6 font-mono text-slate-500">{item.tag}</td>
                        <td className="py-4 px-6 font-bold text-slate-900 dark:text-white">{item.device}</td>
                        <td className="py-4 px-6 text-slate-600 dark:text-slate-300 font-medium">{item.assignedTo}</td>
                        <td className="py-4 px-6">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              item.status === 'Assigned'
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                                : 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                            }`}
                          >
                            {item.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </main>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">Register Equipment</h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <form onSubmit={handleAddAsset} className="flex flex-col gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Asset Tag ID
                </label>
                <input
                  type="text"
                  required
                  placeholder="AST-1090"
                  value={newAsset.tag}
                  onChange={(e) => setNewAsset({ ...newAsset, tag: e.target.value })}
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Device Description
                </label>
                <input
                  type="text"
                  required
                  placeholder="MacBook Pro 16 / Dell Monitor"
                  value={newAsset.device}
                  onChange={(e) => setNewAsset({ ...newAsset, device: e.target.value })}
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Assigned To
                </label>
                <input
                  type="text"
                  placeholder="Employee name or IT Stockroom"
                  value={newAsset.assignedTo}
                  onChange={(e) => setNewAsset({ ...newAsset, assignedTo: e.target.value })}
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Status
                </label>
                <select
                  value={newAsset.status}
                  onChange={(e) => setNewAsset({ ...newAsset, status: e.target.value })}
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                >
                  <option value="Available">Available</option>
                  <option value="Assigned">Assigned</option>
                </select>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-sm"
                >
                  Register Asset
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default EquipmentPage;

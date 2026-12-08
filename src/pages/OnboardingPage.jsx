import React, { useState } from 'react';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';

const OnboardingPage = () => {
  const [candidates, setCandidates] = useState([
    {
      id: 'c1',
      name: 'Alex Rivera · iOS Engineer',
      progress: '100%',
      progressColor: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
      items: [
        { id: '1', text: 'Signed Offer & NDA', done: true },
        { id: '2', text: 'MacBook Pro Provisioned', done: true },
        { id: '3', text: 'Work Email & SSO Activated', done: true }
      ]
    },
    {
      id: 'c2',
      name: 'Hannah Park · QA Analyst',
      progress: '67%',
      progressColor: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
      items: [
        { id: '4', text: 'Signed Offer & NDA', done: true },
        { id: '5', text: 'Laptop Shipped', done: true },
        { id: '6', text: 'Direct Deposit & Tax Forms', done: false }
      ]
    }
  ]);

  const toggleTask = (candidateId, taskId) => {
    setCandidates(prev =>
      prev.map(c => {
        if (c.id !== candidateId) return c;
        const newItems = c.items.map(item =>
          item.id === taskId ? { ...item, done: !item.done } : item
        );
        const doneCount = newItems.filter(i => i.done).length;
        const pct = Math.round((doneCount / newItems.length) * 100);
        return {
          ...c,
          items: newItems,
          progress: `${pct}%`,
          progressColor: pct === 100 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
        };
      })
    );
  };

  return (
    <div className="flex min-h-screen lg:h-screen bg-slate-50 dark:bg-slate-950 font-sans lg:overflow-hidden">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 lg:h-full lg:overflow-hidden">
        <Navbar breadcrumb="New Hire Readiness" />

        <main className="p-6 lg:p-10 flex flex-col gap-6 max-w-7xl w-full mx-auto flex-1 min-h-0 lg:overflow-y-auto">
          <div className="flex items-baseline justify-between border-b border-slate-200/80 dark:border-slate-800 pb-4">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Onboarding Checklists
            </h1>
            <span className="text-xs font-semibold text-slate-400">
              6 Active New Hires
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {candidates.map((cand) => (
              <div
                key={cand.id}
                className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col gap-5"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">
                    {cand.name}
                  </h3>
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${cand.progressColor}`}>
                    {cand.progress}
                  </span>
                </div>

                <div className="flex flex-col gap-3 text-xs pt-2">
                  {cand.items.map((item) => (
                    <label
                      key={item.id}
                      onClick={() => toggleTask(cand.id, item.id)}
                      className="flex items-center gap-2.5 cursor-pointer select-none group"
                    >
                      <span
                        className={`material-symbols-outlined text-[20px] transition-colors ${
                          item.done ? 'text-blue-600' : 'text-slate-300 dark:text-slate-600'
                        }`}
                      >
                        {item.done ? 'check_circle' : 'radio_button_unchecked'}
                      </span>
                      <span
                        className={`text-slate-800 dark:text-slate-200 font-medium ${
                          item.done ? 'text-slate-500 line-through dark:text-slate-400' : ''
                        }`}
                      >
                        {item.text}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </main>
      </div>
    </div>
  );
};

export default OnboardingPage;

import React from 'react';
import {
  AgentSkeletonStyles,
  AgentShimmer,
  AgentTopProgressBar,
  AgentStatusBanner,
} from './AgentSkeletonBase';
import { useSkeletonProgress } from './useSkeletonProgress';

const ADMIN_AGENTS_STAGES = [
  { label: 'Authenticating admin console session...', icon: '🔐' },
  { label: 'Loading partner agent applications...', icon: '📋' },
  { label: 'Syncing RERA verification & status logs...', icon: '🛡️' },
  { label: 'Preparing agent management dashboard...', icon: '✨' },
];

const AdminAgentsSkeleton = () => {
  const { progress, stageIndex, stage } = useSkeletonProgress(ADMIN_AGENTS_STAGES, 8000);

  return (
    <div className="bg-gradient-to-br from-blue-50/40 via-gray-50 to-indigo-50/40 dark:from-slate-950 dark:via-gray-900 dark:to-indigo-950/20 min-h-screen transition-colors duration-300 pb-12">
      <AgentSkeletonStyles />
      <AgentTopProgressBar progress={progress} />

      <div className="p-6 max-w-7xl mx-auto">
        <AgentStatusBanner
          title="Loading Agent Directory"
          progress={progress}
          stageIndex={stageIndex}
          stage={stage}
          gradientId="admin-agents-grad"
        />

        {/* Header & Filter Tabs */}
        <div
          className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8"
          style={{ animation: 'ask-fade-in-up 0.55s 100ms both ease-out' }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/15 text-blue-600 flex items-center justify-center text-lg">
              👔
            </div>
            <AgentShimmer className="h-8 w-52 rounded-xl" delay={120} />
          </div>

          <div className="flex w-full md:w-auto bg-white/90 dark:bg-gray-800/90 p-1.5 rounded-xl shadow-sm border border-gray-200/70 dark:border-gray-700 gap-2 overflow-x-auto">
            {[0, 1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className={`h-8 w-20 rounded-lg flex items-center justify-center px-2 ${i === 0 ? 'bg-blue-500/20 border border-blue-500/30' : 'bg-gray-100/80 dark:bg-gray-700/60'}`}
              >
                <AgentShimmer className="h-3 w-12 rounded" delay={160 + i * 40} />
              </div>
            ))}
          </div>
        </div>

        {/* Table Container */}
        <div
          className="bg-white/90 dark:bg-gray-800/90 backdrop-blur-md rounded-2xl shadow-xl overflow-hidden border border-gray-200/70 dark:border-gray-700"
          style={{ animation: 'ask-fade-in-up 0.55s 180ms both ease-out' }}
        >
          {/* Search Bar */}
          <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-700 bg-gray-50/60 dark:bg-gray-800/60">
            <div className="h-10 w-full md:max-w-md bg-white dark:bg-gray-900/60 border border-gray-200/80 dark:border-gray-700 rounded-xl flex items-center gap-2.5 px-3.5">
              <span className="text-xs opacity-50">🔍</span>
              <AgentShimmer className="h-3.5 w-48 rounded" delay={200} />
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50/80 dark:bg-gray-700/40 border-b border-gray-100 dark:border-gray-700">
                  <th className="p-4"><AgentShimmer className="h-3.5 w-28 rounded" delay={220} /></th>
                  <th className="p-4"><AgentShimmer className="h-3.5 w-20 rounded" delay={250} /></th>
                  <th className="p-4"><AgentShimmer className="h-3.5 w-24 rounded" delay={280} /></th>
                  <th className="p-4"><AgentShimmer className="h-3.5 w-16 rounded" delay={310} /></th>
                  <th className="p-4"><AgentShimmer className="h-3.5 w-20 rounded ml-auto" delay={340} /></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700/70">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <tr key={i}>
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <AgentShimmer className="w-10 h-10 rounded-full shrink-0" delay={260 + i * 60} />
                        <div className="space-y-2">
                          <AgentShimmer className="h-4 w-32 rounded" delay={290 + i * 60} />
                          <AgentShimmer className="h-3 w-40 rounded" delay={320 + i * 60} />
                        </div>
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="space-y-2">
                        <AgentShimmer className="h-4 w-24 rounded" delay={330 + i * 60} />
                        <AgentShimmer className="h-3 w-16 rounded" delay={360 + i * 60} />
                      </div>
                    </td>
                    <td className="p-4">
                      <AgentShimmer className="h-6 w-20 rounded-lg" delay={370 + i * 60} />
                    </td>
                    <td className="p-4">
                      <div className="h-6 w-20 rounded-full bg-blue-50/80 dark:bg-blue-900/25 border border-blue-100 dark:border-blue-800/40 flex items-center justify-center px-2">
                        <AgentShimmer className="h-3 w-12 rounded-full" delay={400 + i * 60} />
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="flex justify-end gap-2">
                        <AgentShimmer className="h-8 w-8 rounded-lg" delay={430 + i * 60} />
                        <AgentShimmer className="h-8 w-8 rounded-lg" delay={460 + i * 60} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminAgentsSkeleton;

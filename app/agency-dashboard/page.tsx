'use client';

import { useAgency } from '@/lib/hooks/useAgency';
import { useClients } from '@/lib/hooks/useClients';
import { useProjects } from '@/lib/hooks/useProjects';

export default function OverviewPage() {
  const { agency } = useAgency();
  const { clients } = useClients(agency?.id);
  const { projects } = useProjects(agency?.id);

  const stats = [
    {
      name: 'Total Clients',
      value: clients.length,
      description: 'Active clients in your agency',
    },
    {
      name: 'Total Projects',
      value: projects.length,
      description: 'Website generation projects',
    },
    {
      name: 'Active Projects',
      value: projects.filter((p) => p.status === 'generating' || p.status === 'pending').length,
      description: 'Currently in progress',
    },
    {
      name: 'Live Websites',
      value: projects.filter((p) => p.status === 'live').length,
      description: 'Successfully deployed',
    },
  ];

  const brandColor = agency?.branding_config?.primary_color || '#3b82f6';

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Dashboard Overview</h1>
        <p className="text-gray-600 mt-2">Welcome back to your agency dashboard</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat) => (
          <div
            key={stat.name}
            className="bg-white rounded-lg shadow p-6 border-l-4"
            style={{ borderLeftColor: brandColor }}
          >
            <p className="text-sm font-medium text-gray-600">{stat.name}</p>
            <p className="text-3xl font-bold text-gray-900 mt-2">{stat.value}</p>
            <p className="text-xs text-gray-500 mt-1">{stat.description}</p>
          </div>
        ))}
      </div>

      {/* Recent Activity */}
      <div className="mt-8 bg-white rounded-lg shadow p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Recent Projects</h2>
        {projects.length === 0 ? (
          <p className="text-gray-500 text-center py-8">No projects yet. Create your first project to get started.</p>
        ) : (
          <div className="space-y-4">
            {projects.slice(0, 5).map((project) => (
              <div key={project.id} className="flex items-center justify-between border-b pb-4 last:border-b-0">
                <div>
                  <p className="font-medium text-gray-900">
                    {project.client?.name || 'Unknown Client'}
                  </p>
                  <p className="text-sm text-gray-500 mt-1 truncate max-w-md">
                    {project.ai_prompt}
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-medium ${
                    project.status === 'live'
                      ? 'bg-green-100 text-green-800'
                      : project.status === 'generating'
                      ? 'bg-blue-100 text-blue-800'
                      : project.status === 'failed'
                      ? 'bg-red-100 text-red-800'
                      : 'bg-gray-100 text-gray-800'
                  }`}
                >
                  {project.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

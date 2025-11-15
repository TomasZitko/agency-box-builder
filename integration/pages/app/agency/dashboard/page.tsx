// =====================================================
// AGENCY DASHBOARD - Main Overview Page
// =====================================================
// Route: /app/agency/dashboard

import { createServerComponentClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export default async function AgencyDashboardPage() {
  const supabase = createServerComponentClient({ cookies });

  // Get current session
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    redirect('/login');
  }

  // Fetch agency data
  const { data: agency, error: agencyError } = await supabase
    .from('agencies')
    .select('*')
    .single();

  if (agencyError) {
    return <div>Error loading agency data: {agencyError.message}</div>;
  }

  // Fetch user's role in the agency
  const { data: member } = await supabase
    .from('agency_members')
    .select('role')
    .eq('user_id', session.user.id)
    .single();

  // Fetch dashboard stats
  const { count: clientCount } = await supabase
    .from('clients')
    .select('*', { count: 'exact', head: true });

  const { count: projectCount } = await supabase
    .from('agency_projects')
    .select('*', { count: 'exact', head: true });

  const { count: liveProjectCount } = await supabase
    .from('agency_projects')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'live');

  // Fetch recent projects
  const { data: recentProjects } = await supabase
    .from('agency_projects')
    .select(`
      id,
      ai_prompt,
      status,
      generated_url,
      created_at,
      client:clients (
        name,
        email
      )
    `)
    .order('created_at', { ascending: false })
    .limit(5);

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">{agency.name}</h1>
          <p className="text-gray-600 mt-1">Agency Dashboard</p>
          <span className="inline-block mt-2 px-3 py-1 bg-blue-100 text-blue-800 text-sm font-medium rounded-full">
            {member?.role || 'member'}
          </span>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-sm font-medium text-gray-500">Total Clients</h3>
            <p className="text-3xl font-bold text-gray-900 mt-2">{clientCount || 0}</p>
          </div>
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-sm font-medium text-gray-500">Total Projects</h3>
            <p className="text-3xl font-bold text-gray-900 mt-2">{projectCount || 0}</p>
          </div>
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-sm font-medium text-gray-500">Live Websites</h3>
            <p className="text-3xl font-bold text-green-600 mt-2">{liveProjectCount || 0}</p>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="bg-white rounded-lg shadow p-6 mb-8">
          <h2 className="text-xl font-bold text-gray-900 mb-4">Quick Actions</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <a
              href="/app/agency/clients/new"
              className="flex items-center justify-center px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
            >
              + Add New Client
            </a>
            <a
              href="/app/agency/projects/new"
              className="flex items-center justify-center px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition"
            >
              + Create Project
            </a>
            <a
              href="/app/agency/team"
              className="flex items-center justify-center px-4 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition"
            >
              👥 Manage Team
            </a>
          </div>
        </div>

        {/* Recent Projects */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-bold text-gray-900 mb-4">Recent Projects</h2>
          {recentProjects && recentProjects.length > 0 ? (
            <div className="space-y-4">
              {recentProjects.map((project: any) => (
                <div
                  key={project.id}
                  className="border border-gray-200 rounded-lg p-4 hover:border-blue-500 transition"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="font-medium text-gray-900">
                        {project.client?.name || 'Unknown Client'}
                      </h3>
                      <p className="text-sm text-gray-600 mt-1 line-clamp-1">
                        {project.ai_prompt}
                      </p>
                      <p className="text-xs text-gray-500 mt-2">
                        {new Date(project.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="ml-4">
                      <span
                        className={`inline-block px-3 py-1 text-sm font-medium rounded-full ${
                          project.status === 'live'
                            ? 'bg-green-100 text-green-800'
                            : project.status === 'generating'
                            ? 'bg-yellow-100 text-yellow-800'
                            : project.status === 'failed'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}
                      >
                        {project.status}
                      </span>
                    </div>
                  </div>
                  {project.generated_url && (
                    <a
                      href={project.generated_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:underline text-sm mt-2 inline-block"
                    >
                      View Website →
                    </a>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 text-center py-8">No projects yet. Create your first one!</p>
          )}
        </div>
      </div>
    </div>
  );
}

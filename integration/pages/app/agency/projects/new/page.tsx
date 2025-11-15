// =====================================================
// CREATE NEW PROJECT - Agency Project Generation Page
// =====================================================
// Route: /app/agency/projects/new
// This page demonstrates connecting to the unified AI generation

'use client';

import { useState, useEffect } from 'react';
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs';
import { useRouter } from 'next/navigation';

export default function NewProjectPage() {
  const router = useRouter();
  const supabase = createClientComponentClient();

  const [clients, setClients] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    client_id: '',
    ai_prompt: '',
  });

  // Fetch clients on mount
  useEffect(() => {
    async function fetchClients() {
      const { data } = await supabase
        .from('clients')
        .select('id, name, email')
        .order('name');

      if (data) {
        setClients(data);
      }
    }
    fetchClients();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Step 1: Get current agency_id
      const { data: agencyMember } = await supabase
        .from('agency_members')
        .select('agency_id')
        .single();

      if (!agencyMember) {
        throw new Error('Agency not found');
      }

      // Step 2: Create project in database
      const { data: project, error } = await supabase
        .from('agency_projects')
        .insert({
          agency_id: agencyMember.agency_id,
          client_id: formData.client_id,
          ai_prompt: formData.ai_prompt,
          status: 'pending',
        })
        .select()
        .single();

      if (error) throw error;

      // Step 3: Trigger AI generation via Edge Function
      // IMPORTANT: This calls the unified AI generation function
      const { data: generationResult, error: generationError } = await supabase.functions.invoke(
        'ai-website-generator',
        {
          body: {
            project_id: project.id,
            context_type: 'agency',
            prompt: formData.ai_prompt,
            metadata: {
              source: 'agency_dashboard',
              triggered_by: 'user',
            },
          },
        }
      );

      if (generationError) throw generationError;

      // Success! Redirect to project page
      router.push(`/app/agency/projects/${project.id}`);
    } catch (error: any) {
      console.error('Error creating project:', error);
      alert(`Failed to create project: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Create New Project</h1>
          <p className="text-gray-600 mt-1">Generate an AI-powered website for your client</p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow p-6 space-y-6">
          {/* Client Selection */}
          <div>
            <label htmlFor="client_id" className="block text-sm font-medium text-gray-700 mb-2">
              Select Client *
            </label>
            <select
              id="client_id"
              required
              value={formData.client_id}
              onChange={(e) => setFormData({ ...formData, client_id: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">-- Choose a client --</option>
              {clients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.name} ({client.email})
                </option>
              ))}
            </select>
            {clients.length === 0 && (
              <p className="text-sm text-gray-500 mt-2">
                No clients found.{' '}
                <a href="/app/agency/clients/new" className="text-blue-600 hover:underline">
                  Add a client first
                </a>
              </p>
            )}
          </div>

          {/* AI Prompt */}
          <div>
            <label htmlFor="ai_prompt" className="block text-sm font-medium text-gray-700 mb-2">
              Website Description *
            </label>
            <textarea
              id="ai_prompt"
              required
              rows={6}
              value={formData.ai_prompt}
              onChange={(e) => setFormData({ ...formData, ai_prompt: e.target.value })}
              placeholder="Describe the website you want to generate... (e.g., 'Create a modern landing page for a coffee shop with a dark theme, hero section, menu showcase, and contact form')"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <p className="text-sm text-gray-500 mt-2">
              Be as detailed as possible. The AI will use this to generate the website.
            </p>
          </div>

          {/* Info Box */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h3 className="text-sm font-medium text-blue-900 mb-2">
              🤖 AI Generation Process
            </h3>
            <ul className="text-sm text-blue-800 space-y-1">
              <li>• Your project will be saved with status "generating"</li>
              <li>• The AI engine will create the website based on your prompt</li>
              <li>
                • Files will be saved to: <code className="bg-blue-100 px-1 rounded">
                  /agencies/{'<agency_id>'}/clients/{'<client_id>'}/projects/{'<project_id>'}
                </code>
              </li>
              <li>• Once complete, you'll receive a public URL to share with your client</li>
            </ul>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between pt-4">
            <button
              type="button"
              onClick={() => router.back()}
              className="px-6 py-2 text-gray-700 hover:text-gray-900"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !formData.client_id || !formData.ai_prompt}
              className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition"
            >
              {loading ? (
                <span className="flex items-center">
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Generating...
                </span>
              ) : (
                'Generate Website'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

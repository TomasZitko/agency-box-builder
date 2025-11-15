/**
 * Example Client Implementation for Agency Management Module
 *
 * This file demonstrates how to use the agency management module
 * in a TypeScript/JavaScript application.
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type {
  Database,
  Agency,
  Client,
  AgencyProject,
  CreateClientInput,
  CreateProjectInput,
  ProjectStatus,
  AgencyRole,
} from '../src/types/agency.types';

// =====================================================
// SETUP
// =====================================================

const supabaseUrl = process.env.SUPABASE_URL || 'http://localhost:54321';
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || 'your-anon-key';

const supabase: SupabaseClient<Database> = createClient(supabaseUrl, supabaseAnonKey);

// =====================================================
// AGENCY OPERATIONS
// =====================================================

/**
 * Sign up a new agency
 */
async function signUpAgency(
  email: string,
  password: string,
  agencyName: string,
  brandingConfig?: any
) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        type: 'agency',
        agency_name: agencyName,
        branding_config: brandingConfig,
      },
    },
  });

  if (error) {
    throw new Error(`Failed to sign up: ${error.message}`);
  }

  console.log('✅ Agency created:', agencyName);
  return data;
}

/**
 * Get current agency details
 */
async function getCurrentAgency(): Promise<Agency> {
  const { data, error } = await supabase
    .from('agencies')
    .select('*')
    .single();

  if (error) {
    throw new Error(`Failed to get agency: ${error.message}`);
  }

  return data;
}

/**
 * Update agency branding
 */
async function updateAgencyBranding(brandingConfig: any) {
  const { data, error } = await supabase
    .from('agencies')
    .update({ branding_config: brandingConfig })
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to update branding: ${error.message}`);
  }

  return data;
}

// =====================================================
// CLIENT OPERATIONS
// =====================================================

/**
 * Create a new client
 */
async function createClient(input: Omit<CreateClientInput, 'agency_id'>): Promise<Client> {
  const agency = await getCurrentAgency();

  const { data, error } = await supabase
    .from('clients')
    .insert({
      agency_id: agency.id,
      name: input.name,
      email: input.email,
      metadata: input.metadata || {},
    })
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to create client: ${error.message}`);
  }

  console.log('✅ Client created:', data.name);
  return data;
}

/**
 * Get all clients for current agency
 */
async function getAllClients(): Promise<Client[]> {
  const { data, error } = await supabase
    .from('clients')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Failed to get clients: ${error.message}`);
  }

  return data;
}

/**
 * Get a specific client by ID
 */
async function getClient(clientId: string): Promise<Client> {
  const { data, error } = await supabase
    .from('clients')
    .select('*')
    .eq('id', clientId)
    .single();

  if (error) {
    throw new Error(`Failed to get client: ${error.message}`);
  }

  return data;
}

/**
 * Update client information
 */
async function updateClient(clientId: string, updates: Partial<Client>) {
  const { data, error } = await supabase
    .from('clients')
    .update(updates)
    .eq('id', clientId)
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to update client: ${error.message}`);
  }

  return data;
}

/**
 * Delete a client
 */
async function deleteClient(clientId: string) {
  const { error } = await supabase
    .from('clients')
    .delete()
    .eq('id', clientId);

  if (error) {
    throw new Error(`Failed to delete client: ${error.message}`);
  }

  console.log('✅ Client deleted');
}

// =====================================================
// PROJECT OPERATIONS
// =====================================================

/**
 * Create a new project (triggers AI generation)
 */
async function createProject(input: Omit<CreateProjectInput, 'agency_id'>): Promise<AgencyProject> {
  const agency = await getCurrentAgency();

  const { data, error } = await supabase
    .from('agency_projects')
    .insert({
      client_id: input.client_id,
      agency_id: agency.id,
      ai_prompt: input.ai_prompt,
      metadata: input.metadata || {},
    })
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to create project: ${error.message}`);
  }

  console.log('✅ Project created:', data.id);
  console.log('Status:', data.status);

  // Optionally, trigger the edge function manually
  // await triggerAIGeneration(data.id);

  return data;
}

/**
 * Manually trigger AI generation for a project
 */
async function triggerAIGeneration(projectId: string) {
  const { data: session } = await supabase.auth.getSession();

  if (!session.session) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(`${supabaseUrl}/functions/v1/ai-website-generator`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${session.session.access_token}`,
    },
    body: JSON.stringify({ project_id: projectId }),
  });

  const result = await response.json();

  if (!result.success) {
    throw new Error(`Failed to trigger generation: ${result.error}`);
  }

  console.log('✅ AI generation triggered');
  return result;
}

/**
 * Get project status with polling
 */
async function waitForProjectCompletion(
  projectId: string,
  maxAttempts = 20,
  intervalMs = 1000
): Promise<AgencyProject> {
  for (let i = 0; i < maxAttempts; i++) {
    const { data, error } = await supabase
      .from('agency_projects')
      .select('*')
      .eq('id', projectId)
      .single();

    if (error) {
      throw new Error(`Failed to get project: ${error.message}`);
    }

    if (data.status === 'live' || data.status === 'failed') {
      return data;
    }

    console.log(`⏳ Status: ${data.status} (attempt ${i + 1}/${maxAttempts})`);
    await new Promise(resolve => setTimeout(resolve, intervalMs));
  }

  throw new Error('Project generation timed out');
}

/**
 * Get all projects for current agency
 */
async function getAllProjects(): Promise<AgencyProject[]> {
  const { data, error } = await supabase
    .from('agency_projects')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Failed to get projects: ${error.message}`);
  }

  return data;
}

/**
 * Get projects with client details
 */
async function getProjectsWithDetails() {
  const { data, error } = await supabase
    .from('agency_projects')
    .select(`
      *,
      client:clients(*)
    `)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Failed to get projects: ${error.message}`);
  }

  return data;
}

/**
 * Get projects by status
 */
async function getProjectsByStatus(status: ProjectStatus): Promise<AgencyProject[]> {
  const { data, error } = await supabase
    .from('agency_projects')
    .select('*')
    .eq('status', status)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Failed to get projects: ${error.message}`);
  }

  return data;
}

// =====================================================
// TEAM MANAGEMENT
// =====================================================

/**
 * Get team members
 */
async function getTeamMembers() {
  const { data, error } = await supabase
    .from('agency_members')
    .select('*')
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(`Failed to get team members: ${error.message}`);
  }

  return data;
}

/**
 * Add team member
 */
async function addTeamMember(userId: string, role: AgencyRole) {
  const agency = await getCurrentAgency();

  const { data, error } = await supabase
    .from('agency_members')
    .insert({
      agency_id: agency.id,
      user_id: userId,
      role,
    })
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to add team member: ${error.message}`);
  }

  return data;
}

/**
 * Update team member role
 */
async function updateTeamMemberRole(memberId: string, role: AgencyRole) {
  const { data, error } = await supabase
    .from('agency_members')
    .update({ role })
    .eq('id', memberId)
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to update role: ${error.message}`);
  }

  return data;
}

// =====================================================
// ANALYTICS
// =====================================================

/**
 * Get dashboard statistics
 */
async function getDashboardStats() {
  const [clients, projects, liveProjects] = await Promise.all([
    supabase.from('clients').select('id', { count: 'exact', head: true }),
    supabase.from('agency_projects').select('id', { count: 'exact', head: true }),
    supabase.from('agency_projects').select('id', { count: 'exact', head: true }).eq('status', 'live'),
  ]);

  return {
    totalClients: clients.count || 0,
    totalProjects: projects.count || 0,
    liveProjects: liveProjects.count || 0,
  };
}

// =====================================================
// EXAMPLE USAGE
// =====================================================

async function exampleWorkflow() {
  try {
    // 1. Sign up as an agency
    await signUpAgency(
      'demo@agency.com',
      'SecurePassword123!',
      'Demo Digital Agency',
      {
        primary_color: '#0066CC',
        logo_url: 'https://example.com/logo.png',
      }
    );

    // 2. Sign in
    await supabase.auth.signInWithPassword({
      email: 'demo@agency.com',
      password: 'SecurePassword123!',
    });

    // 3. Create a client
    const client = await createClient({
      name: 'John Doe',
      email: 'john@example.com',
      metadata: {
        company: 'Acme Corp',
        industry: 'Technology',
      },
    });

    // 4. Create a project for the client
    const project = await createProject({
      client_id: client.id,
      ai_prompt: 'Create a modern landing page for a SaaS product with pricing and testimonials',
      metadata: {
        template_preference: 'modern',
      },
    });

    // 5. Trigger AI generation
    await triggerAIGeneration(project.id);

    // 6. Wait for completion
    const completedProject = await waitForProjectCompletion(project.id);

    console.log('🎉 Project completed!');
    console.log('URL:', completedProject.generated_url);
    console.log('Storage Path:', completedProject.storage_path);

    // 7. Get dashboard stats
    const stats = await getDashboardStats();
    console.log('📊 Dashboard Stats:', stats);

  } catch (error) {
    console.error('❌ Error:', error);
  }
}

// Run the example (comment out in production)
// exampleWorkflow();

// =====================================================
// EXPORT FOR USE IN OTHER MODULES
// =====================================================

export {
  supabase,
  signUpAgency,
  getCurrentAgency,
  updateAgencyBranding,
  createClient,
  getAllClients,
  getClient,
  updateClient,
  deleteClient,
  createProject,
  triggerAIGeneration,
  waitForProjectCompletion,
  getAllProjects,
  getProjectsWithDetails,
  getProjectsByStatus,
  getTeamMembers,
  addTeamMember,
  updateTeamMemberRole,
  getDashboardStats,
};

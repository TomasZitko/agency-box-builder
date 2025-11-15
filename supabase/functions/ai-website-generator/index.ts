// =====================================================
// AI WEBSITE GENERATOR - MOCK EDGE FUNCTION
// =====================================================
// This is a mock implementation that simulates AI website generation
// In production, this would call actual AI services and website builders

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';

// =====================================================
// TYPES
// =====================================================

interface ProjectGenerationRequest {
  project_id: string;
  agency_id?: string;
  client_id?: string;
  ai_prompt?: string;
}

interface ProjectGenerationResponse {
  success: boolean;
  project_id: string;
  generated_url?: string;
  storage_path?: string;
  error?: string;
}

// =====================================================
// HELPER FUNCTIONS
// =====================================================

/**
 * Simulates AI website generation process
 * In production, this would call your actual AI/website generation service
 */
async function generateWebsite(prompt: string, projectId: string): Promise<{
  url: string;
  storagePath: string;
}> {
  console.log(`[Mock AI] Generating website for prompt: "${prompt}"`);

  // Simulate processing time (2 seconds)
  await new Promise((resolve) => setTimeout(resolve, 2000));

  // Generate mock data
  const timestamp = Date.now();
  const mockUrl = `https://generated-sites.example.com/${projectId}/index.html`;
  const mockStoragePath = `websites/${projectId}/build-${timestamp}`;

  console.log(`[Mock AI] Generation complete! URL: ${mockUrl}`);

  return {
    url: mockUrl,
    storagePath: mockStoragePath,
  };
}

/**
 * Fetch project details from database
 */
async function getProject(supabase: any, projectId: string) {
  const { data, error } = await supabase
    .from('agency_projects')
    .select('*')
    .eq('id', projectId)
    .single();

  if (error) {
    throw new Error(`Failed to fetch project: ${error.message}`);
  }

  return data;
}

/**
 * Update project with generation results
 */
async function updateProjectStatus(
  supabase: any,
  projectId: string,
  status: string,
  generatedUrl?: string,
  storagePath?: string,
  metadata?: any
) {
  const { data, error } = await supabase.rpc('complete_project_generation', {
    p_project_id: projectId,
    p_status: status,
    p_generated_url: generatedUrl,
    p_storage_path: storagePath,
    p_metadata: metadata,
  });

  if (error) {
    throw new Error(`Failed to update project: ${error.message}`);
  }

  return data;
}

// =====================================================
// MAIN HANDLER
// =====================================================

serve(async (req: Request): Promise<Response> => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      },
    });
  }

  try {
    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    // Parse request body
    const body: ProjectGenerationRequest = await req.json();
    const { project_id } = body;

    if (!project_id) {
      return new Response(
        JSON.stringify({
          success: false,
          error: 'project_id is required',
        } as ProjectGenerationResponse),
        {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }

    console.log(`[AI Generator] Starting generation for project: ${project_id}`);

    // Fetch project details
    const project = await getProject(supabase, project_id);
    console.log(`[AI Generator] Project found: ${project.ai_prompt}`);

    // Update status to generating (if not already)
    if (project.status === 'pending') {
      await updateProjectStatus(supabase, project_id, 'generating');
      console.log(`[AI Generator] Status updated to 'generating'`);
    }

    // Generate the website (mock)
    const generationStartTime = Date.now();
    const { url, storagePath } = await generateWebsite(
      project.ai_prompt,
      project_id
    );
    const generationDuration = Date.now() - generationStartTime;

    // Update project with results
    const updatedMetadata = {
      ...project.metadata,
      generation_started_at: new Date(generationStartTime).toISOString(),
      generation_completed_at: new Date().toISOString(),
      generation_duration_ms: generationDuration,
      ai_model_used: 'mock-ai-v1',
      template_used: 'default',
      is_mock: true, // Flag to indicate this is mock data
    };

    await updateProjectStatus(
      supabase,
      project_id,
      'live',
      url,
      storagePath,
      updatedMetadata
    );

    console.log(`[AI Generator] Project completed successfully`);

    // Return success response
    const response: ProjectGenerationResponse = {
      success: true,
      project_id,
      generated_url: url,
      storage_path: storagePath,
    };

    return new Response(JSON.stringify(response), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch (error) {
    console.error('[AI Generator] Error:', error);

    // Try to update project status to failed
    try {
      const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
      const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
      const supabase = createClient(supabaseUrl, supabaseServiceKey);

      const body: ProjectGenerationRequest = await req.clone().json();
      if (body.project_id) {
        await updateProjectStatus(
          supabase,
          body.project_id,
          'failed',
          undefined,
          undefined,
          {
            error_message: error.message,
            failed_at: new Date().toISOString(),
          }
        );
      }
    } catch (updateError) {
      console.error('[AI Generator] Failed to update error status:', updateError);
    }

    const errorResponse: ProjectGenerationResponse = {
      success: false,
      project_id: '',
      error: error.message,
    };

    return new Response(JSON.stringify(errorResponse), {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
    });
  }
});

/* =====================================================
 * USAGE EXAMPLE:
 * =====================================================
 *
 * To invoke this function:
 *
 * curl -X POST https://your-project.supabase.co/functions/v1/ai-website-generator \
 *   -H "Content-Type: application/json" \
 *   -H "Authorization: Bearer YOUR_ANON_KEY" \
 *   -d '{
 *     "project_id": "uuid-here"
 *   }'
 *
 * The function will:
 * 1. Fetch the project from the database
 * 2. Simulate AI generation (2 second delay)
 * 3. Update the project status to 'live'
 * 4. Set a mock generated_url and storage_path
 *
 * =====================================================
 */

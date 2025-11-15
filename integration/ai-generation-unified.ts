// =====================================================
// UNIFIED AI GENERATION LOGIC
// =====================================================
// This module handles website generation for both B2C and Agency contexts
// - B2C: Save to /{user_id}/...
// - Agency: Save to /{agency_id}/{client_id}/...

import { createClient } from '@supabase/supabase-js';

// =====================================================
// TYPES
// =====================================================

interface GenerationContext {
  type: 'b2c' | 'agency';
  userId?: string;
  agencyId?: string;
  clientId?: string;
  projectId?: string; // For agency projects
  websiteId?: string; // For B2C websites
}

interface GenerationRequest {
  prompt: string;
  context: GenerationContext;
  metadata?: Record<string, any>;
}

interface GenerationResult {
  success: boolean;
  generatedUrl?: string;
  storagePath?: string;
  error?: string;
}

// =====================================================
// STORAGE PATH GENERATOR
// =====================================================

/**
 * Generates the correct storage path based on context
 * - B2C: /users/{user_id}/websites/{website_id}/
 * - Agency: /agencies/{agency_id}/clients/{client_id}/projects/{project_id}/
 */
function getStoragePath(context: GenerationContext): string {
  const timestamp = Date.now();

  if (context.type === 'b2c') {
    if (!context.userId || !context.websiteId) {
      throw new Error('B2C context requires userId and websiteId');
    }
    return `users/${context.userId}/websites/${context.websiteId}/build-${timestamp}`;
  } else {
    if (!context.agencyId || !context.clientId || !context.projectId) {
      throw new Error('Agency context requires agencyId, clientId, and projectId');
    }
    return `agencies/${context.agencyId}/clients/${context.clientId}/projects/${context.projectId}/build-${timestamp}`;
  }
}

/**
 * Generates the public URL for the generated website
 */
function getPublicUrl(storagePath: string): string {
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://your-project.supabase.co';
  return `${baseUrl}/storage/v1/object/public/websites/${storagePath}/index.html`;
}

// =====================================================
// MAIN AI GENERATION FUNCTION
// =====================================================

/**
 * Unified AI website generation function
 * Handles both B2C and Agency contexts
 */
export async function generateWebsite(request: GenerationRequest): Promise<GenerationResult> {
  const { prompt, context, metadata = {} } = request;

  console.log(`[AI Generation] Starting generation for ${context.type} context`);

  try {
    // Step 1: Determine storage path
    const storagePath = getStoragePath(context);
    console.log(`[AI Generation] Storage path: ${storagePath}`);

    // Step 2: Call the actual AI service
    // IMPORTANT: Replace this with your real AI generation logic
    const generatedContent = await callAIService(prompt, context);

    // Step 3: Upload generated files to Supabase Storage
    const uploadResult = await uploadToStorage(storagePath, generatedContent);

    if (!uploadResult.success) {
      throw new Error(`Upload failed: ${uploadResult.error}`);
    }

    // Step 4: Generate public URL
    const generatedUrl = getPublicUrl(storagePath);

    // Step 5: Update database based on context
    await updateDatabase(context, {
      status: 'live',
      generatedUrl,
      storagePath,
      metadata: {
        ...metadata,
        generation_completed_at: new Date().toISOString(),
        storage_path: storagePath,
      },
    });

    console.log(`[AI Generation] Generation completed successfully`);

    return {
      success: true,
      generatedUrl,
      storagePath,
    };
  } catch (error: any) {
    console.error(`[AI Generation] Error:`, error);

    // Update database with failed status
    await updateDatabase(context, {
      status: 'failed',
      metadata: {
        error_message: error.message,
        failed_at: new Date().toISOString(),
      },
    });

    return {
      success: false,
      error: error.message,
    };
  }
}

// =====================================================
// AI SERVICE INTEGRATION
// =====================================================

/**
 * Calls your actual AI service to generate website content
 * IMPORTANT: Replace this mock implementation with your real AI engine
 */
async function callAIService(
  prompt: string,
  context: GenerationContext
): Promise<{ html: string; css: string; js: string }> {
  console.log(`[AI Service] Generating website for prompt: "${prompt}"`);

  // TODO: Replace with actual AI service call
  // Examples:
  // - OpenAI GPT-4 with code generation
  // - Anthropic Claude with structured output
  // - Custom AI website builder service
  // - Template-based generation

  // Mock implementation (2 second delay)
  await new Promise((resolve) => setTimeout(resolve, 2000));

  // Mock generated content
  return {
    html: `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Generated Website</title>
    <link rel="stylesheet" href="styles.css">
</head>
<body>
    <h1>AI Generated Website</h1>
    <p>Prompt: ${prompt}</p>
    <p>Context: ${context.type}</p>
    <script src="script.js"></script>
</body>
</html>
    `,
    css: `
body {
    font-family: Arial, sans-serif;
    max-width: 1200px;
    margin: 0 auto;
    padding: 20px;
}
h1 {
    color: #333;
}
    `,
    js: `
console.log('Website generated successfully');
    `,
  };
}

// =====================================================
// STORAGE UPLOAD
// =====================================================

/**
 * Uploads generated files to Supabase Storage
 */
async function uploadToStorage(
  storagePath: string,
  content: { html: string; css: string; js: string }
): Promise<{ success: boolean; error?: string }> {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  try {
    // Upload HTML file
    const { error: htmlError } = await supabase.storage
      .from('websites')
      .upload(`${storagePath}/index.html`, content.html, {
        contentType: 'text/html',
        upsert: true,
      });

    if (htmlError) throw htmlError;

    // Upload CSS file
    const { error: cssError } = await supabase.storage
      .from('websites')
      .upload(`${storagePath}/styles.css`, content.css, {
        contentType: 'text/css',
        upsert: true,
      });

    if (cssError) throw cssError;

    // Upload JS file
    const { error: jsError } = await supabase.storage
      .from('websites')
      .upload(`${storagePath}/script.js`, content.js, {
        contentType: 'application/javascript',
        upsert: true,
      });

    if (jsError) throw jsError;

    console.log(`[Storage] Files uploaded successfully to ${storagePath}`);

    return { success: true };
  } catch (error: any) {
    console.error(`[Storage] Upload failed:`, error);
    return { success: false, error: error.message };
  }
}

// =====================================================
// DATABASE UPDATE
// =====================================================

/**
 * Updates the appropriate database table based on context
 */
async function updateDatabase(
  context: GenerationContext,
  update: {
    status: string;
    generatedUrl?: string;
    storagePath?: string;
    metadata?: Record<string, any>;
  }
): Promise<void> {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  if (context.type === 'b2c') {
    // Update websites table for B2C users
    const { error } = await supabase
      .from('websites')
      .update({
        status: update.status,
        url: update.generatedUrl,
        storage_path: update.storagePath,
        metadata: update.metadata,
        updated_at: new Date().toISOString(),
      })
      .eq('id', context.websiteId!);

    if (error) {
      throw new Error(`Failed to update website: ${error.message}`);
    }

    console.log(`[Database] Updated website ${context.websiteId} with status ${update.status}`);
  } else {
    // Update agency_projects table for Agency users
    const { error } = await supabase
      .from('agency_projects')
      .update({
        status: update.status,
        generated_url: update.generatedUrl,
        storage_path: update.storagePath,
        metadata: update.metadata,
        updated_at: new Date().toISOString(),
      })
      .eq('id', context.projectId!);

    if (error) {
      throw new Error(`Failed to update project: ${error.message}`);
    }

    console.log(`[Database] Updated project ${context.projectId} with status ${update.status}`);
  }
}

// =====================================================
// EDGE FUNCTION WRAPPER
// =====================================================

/**
 * Edge function handler that can be called from Supabase Edge Functions
 * This replaces the mock ai-website-generator edge function
 */
export async function handleEdgeFunctionRequest(request: Request): Promise<Response> {
  try {
    const body = await request.json();
    const { project_id, website_id, context_type, prompt, metadata } = body;

    // Determine context
    let context: GenerationContext;

    if (context_type === 'agency' || project_id) {
      // Fetch project details to get agency_id and client_id
      const supabase = createClient(
        process.env.SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
      );

      const { data: project, error } = await supabase
        .from('agency_projects')
        .select('agency_id, client_id, ai_prompt')
        .eq('id', project_id)
        .single();

      if (error) throw new Error(`Project not found: ${error.message}`);

      context = {
        type: 'agency',
        agencyId: project.agency_id,
        clientId: project.client_id,
        projectId: project_id,
      };
    } else {
      // B2C context
      const supabase = createClient(
        process.env.SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
      );

      const { data: website, error } = await supabase
        .from('websites')
        .select('user_id, ai_prompt')
        .eq('id', website_id)
        .single();

      if (error) throw new Error(`Website not found: ${error.message}`);

      context = {
        type: 'b2c',
        userId: website.user_id,
        websiteId: website_id,
      };
    }

    // Generate website
    const result = await generateWebsite({
      prompt: prompt || (context.type === 'agency' ? 'ai_prompt' : 'ai_prompt'),
      context,
      metadata,
    });

    return new Response(JSON.stringify(result), {
      status: result.success ? 200 : 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch (error: any) {
    console.error('[Edge Function] Error:', error);

    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
      }),
      {
        status: 500,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
        },
      }
    );
  }
}

// =====================================================
// USAGE EXAMPLES
// =====================================================

/**
 * Example 1: B2C Website Generation
 */
export async function exampleB2CGeneration(userId: string, websiteId: string, prompt: string) {
  return generateWebsite({
    prompt,
    context: {
      type: 'b2c',
      userId,
      websiteId,
    },
    metadata: {
      source: 'user_dashboard',
      template: 'default',
    },
  });
}

/**
 * Example 2: Agency Project Generation
 */
export async function exampleAgencyGeneration(
  agencyId: string,
  clientId: string,
  projectId: string,
  prompt: string
) {
  return generateWebsite({
    prompt,
    context: {
      type: 'agency',
      agencyId,
      clientId,
      projectId,
    },
    metadata: {
      source: 'agency_dashboard',
      template: 'agency_default',
    },
  });
}

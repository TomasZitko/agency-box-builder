-- =====================================================
-- EXAMPLE SQL QUERIES FOR AGENCY MANAGEMENT MODULE
-- =====================================================
-- This file contains common queries you might use

-- =====================================================
-- BASIC QUERIES
-- =====================================================

-- Get current user's agency
SELECT * FROM public.agencies
WHERE id = public.get_agency_id();

-- Get current user's role
SELECT public.get_user_role();

-- Get all clients for current agency
SELECT * FROM public.clients
WHERE agency_id = public.get_agency_id()
ORDER BY created_at DESC;

-- Get all projects for current agency
SELECT
  p.*,
  c.name as client_name,
  c.email as client_email
FROM public.agency_projects p
JOIN public.clients c ON c.id = p.client_id
WHERE p.agency_id = public.get_agency_id()
ORDER BY p.created_at DESC;

-- =====================================================
-- ANALYTICS QUERIES
-- =====================================================

-- Agency dashboard stats
SELECT
  (SELECT COUNT(*) FROM public.clients WHERE agency_id = public.get_agency_id()) as total_clients,
  (SELECT COUNT(*) FROM public.agency_projects WHERE agency_id = public.get_agency_id()) as total_projects,
  (SELECT COUNT(*) FROM public.agency_projects WHERE agency_id = public.get_agency_id() AND status = 'live') as live_projects,
  (SELECT COUNT(*) FROM public.agency_projects WHERE agency_id = public.get_agency_id() AND status = 'generating') as generating_projects,
  (SELECT COUNT(*) FROM public.agency_members WHERE agency_id = public.get_agency_id()) as team_members;

-- Projects by status
SELECT
  status,
  COUNT(*) as count,
  AVG(EXTRACT(EPOCH FROM (updated_at - created_at))) as avg_duration_seconds
FROM public.agency_projects
WHERE agency_id = public.get_agency_id()
GROUP BY status;

-- Recent activity (last 7 days)
SELECT
  DATE(created_at) as date,
  COUNT(*) as projects_created
FROM public.agency_projects
WHERE agency_id = public.get_agency_id()
  AND created_at >= NOW() - INTERVAL '7 days'
GROUP BY DATE(created_at)
ORDER BY date DESC;

-- Top clients by project count
SELECT
  c.id,
  c.name,
  c.email,
  COUNT(p.id) as project_count,
  COUNT(CASE WHEN p.status = 'live' THEN 1 END) as live_projects
FROM public.clients c
LEFT JOIN public.agency_projects p ON p.client_id = c.id
WHERE c.agency_id = public.get_agency_id()
GROUP BY c.id, c.name, c.email
ORDER BY project_count DESC
LIMIT 10;

-- =====================================================
-- DETAILED QUERIES WITH JOINS
-- =====================================================

-- Projects with full details
SELECT
  p.id,
  p.ai_prompt,
  p.status,
  p.generated_url,
  p.created_at,
  p.updated_at,
  c.name as client_name,
  c.email as client_email,
  a.name as agency_name,
  p.metadata->>'generation_duration_ms' as generation_time_ms,
  p.metadata->>'ai_model_used' as ai_model
FROM public.agency_projects p
JOIN public.clients c ON c.id = p.client_id
JOIN public.agencies a ON a.id = p.agency_id
WHERE p.agency_id = public.get_agency_id()
ORDER BY p.created_at DESC;

-- Agency members with user details
SELECT
  am.id,
  am.role,
  am.created_at,
  u.email,
  u.created_at as user_created_at
FROM public.agency_members am
JOIN auth.users u ON u.id = am.user_id
WHERE am.agency_id = public.get_agency_id()
ORDER BY am.created_at ASC;

-- =====================================================
-- ADMIN QUERIES (must be admin role)
-- =====================================================

-- View all agencies (superadmin only - requires service role)
-- This bypasses RLS, so only use with service role key
SELECT
  a.id,
  a.name,
  a.created_at,
  COUNT(DISTINCT c.id) as client_count,
  COUNT(DISTINCT p.id) as project_count,
  COUNT(DISTINCT am.id) as member_count
FROM public.agencies a
LEFT JOIN public.clients c ON c.agency_id = a.id
LEFT JOIN public.agency_projects p ON p.agency_id = a.id
LEFT JOIN public.agency_members am ON am.agency_id = a.id
GROUP BY a.id, a.name, a.created_at
ORDER BY a.created_at DESC;

-- Find projects stuck in 'generating' status for >10 minutes
SELECT
  p.*,
  c.name as client_name,
  a.name as agency_name,
  EXTRACT(EPOCH FROM (NOW() - p.updated_at)) as stuck_for_seconds
FROM public.agency_projects p
JOIN public.clients c ON c.id = p.client_id
JOIN public.agencies a ON a.id = p.agency_id
WHERE p.status = 'generating'
  AND p.updated_at < NOW() - INTERVAL '10 minutes'
ORDER BY p.updated_at ASC;

-- =====================================================
-- USEFUL UPDATES
-- =====================================================

-- Update agency branding
UPDATE public.agencies
SET branding_config = jsonb_set(
  branding_config,
  '{primary_color}',
  '"#FF5733"'
)
WHERE id = public.get_agency_id();

-- Add metadata to a client
UPDATE public.clients
SET metadata = metadata || '{"preferred_contact": "email", "timezone": "EST"}'::jsonb
WHERE id = 'client-id-here'
  AND agency_id = public.get_agency_id();

-- Retry a failed project
UPDATE public.agency_projects
SET
  status = 'pending',
  metadata = metadata || jsonb_build_object(
    'retry_count', COALESCE((metadata->>'retry_count')::int, 0) + 1,
    'retry_at', NOW()
  )
WHERE id = 'project-id-here'
  AND agency_id = public.get_agency_id()
  AND status = 'failed';

-- =====================================================
-- CLEANUP QUERIES (use with caution)
-- =====================================================

-- Delete all failed projects older than 30 days
DELETE FROM public.agency_projects
WHERE agency_id = public.get_agency_id()
  AND status = 'failed'
  AND created_at < NOW() - INTERVAL '30 days';

-- Archive old clients (soft delete by adding metadata)
UPDATE public.clients
SET metadata = metadata || '{"archived": true, "archived_at": "' || NOW()::text || '"}'::jsonb
WHERE agency_id = public.get_agency_id()
  AND created_at < NOW() - INTERVAL '1 year'
  AND NOT EXISTS (
    SELECT 1 FROM public.agency_projects
    WHERE client_id = clients.id
      AND status = 'live'
  );

-- =====================================================
-- MONITORING QUERIES
-- =====================================================

-- Check table sizes
SELECT
  schemaname,
  tablename,
  pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS size
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN ('agencies', 'clients', 'agency_members', 'agency_projects')
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;

-- Check active RLS policies
SELECT
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('agencies', 'clients', 'agency_members', 'agency_projects');

-- Check database triggers
SELECT
  trigger_name,
  event_object_table,
  action_timing,
  event_manipulation
FROM information_schema.triggers
WHERE trigger_schema = 'public'
ORDER BY event_object_table;

-- =====================================================
-- PERFORMANCE OPTIMIZATION QUERIES
-- =====================================================

-- Find slow queries (requires pg_stat_statements extension)
-- SELECT
--   query,
--   calls,
--   total_time,
--   mean_time,
--   max_time
-- FROM pg_stat_statements
-- WHERE query LIKE '%agency%'
-- ORDER BY mean_time DESC
-- LIMIT 10;

-- Check index usage
SELECT
  schemaname,
  tablename,
  indexname,
  idx_scan,
  idx_tup_read,
  idx_tup_fetch
FROM pg_stat_user_indexes
WHERE schemaname = 'public'
  AND tablename IN ('agencies', 'clients', 'agency_members', 'agency_projects')
ORDER BY idx_scan DESC;

-- =====================================================
-- TESTING QUERIES
-- =====================================================

-- Create a test client (for testing purposes)
INSERT INTO public.clients (agency_id, name, email, metadata)
VALUES (
  public.get_agency_id(),
  'Test Client ' || FLOOR(RANDOM() * 1000),
  'test' || FLOOR(RANDOM() * 1000) || '@example.com',
  '{"test": true}'::jsonb
)
RETURNING *;

-- Create a test project (for testing purposes)
INSERT INTO public.agency_projects (client_id, agency_id, ai_prompt)
SELECT
  c.id,
  public.get_agency_id(),
  'Test website for ' || c.name
FROM public.clients c
WHERE c.agency_id = public.get_agency_id()
LIMIT 1
RETURNING *;

-- View recent notifications (for debugging triggers)
-- Note: This requires being connected with LISTEN/NOTIFY
-- LISTEN project_generation;
-- Then in another session, create a project and watch for notifications

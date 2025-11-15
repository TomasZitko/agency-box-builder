'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { AgencyProject, ProjectWithDetails, CreateProjectInput } from '@/src/types/agency.types';

export function useProjects(agencyId?: string) {
  const [projects, setProjects] = useState<ProjectWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (agencyId) {
      fetchProjects();
    }
  }, [agencyId]);

  const fetchProjects = async () => {
    if (!agencyId) return;

    try {
      setLoading(true);
      setError(null);

      const { data, error: fetchError } = await supabase
        .from('agency_projects')
        .select(`
          *,
          client:clients(*)
        `)
        .eq('agency_id', agencyId)
        .order('created_at', { ascending: false });

      if (fetchError) throw fetchError;

      setProjects(data || []);
    } catch (err: any) {
      setError(err.message);
      console.error('Error fetching projects:', err);
    } finally {
      setLoading(false);
    }
  };

  const createProject = async (input: Omit<CreateProjectInput, 'agency_id'>) => {
    if (!agencyId) return;

    try {
      setError(null);

      const { data, error: createError } = await supabase
        .from('agency_projects')
        .insert({
          ...input,
          agency_id: agencyId,
          status: 'pending',
          metadata: input.metadata || {},
        })
        .select(`
          *,
          client:clients(*)
        `)
        .single();

      if (createError) throw createError;

      setProjects((prev) => [data, ...prev]);
      return data;
    } catch (err: any) {
      setError(err.message);
      console.error('Error creating project:', err);
      throw err;
    }
  };

  return {
    projects,
    loading,
    error,
    createProject,
    refetch: fetchProjects,
  };
}

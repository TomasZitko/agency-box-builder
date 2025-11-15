'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { Agency, UpdateAgencyInput } from '@/src/types/agency.types';

export function useAgency() {
  const [agency, setAgency] = useState<Agency | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchAgency();
  }, []);

  const fetchAgency = async () => {
    try {
      setLoading(true);
      setError(null);

      // Get the current user
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        throw new Error('No authenticated user');
      }

      // Get the agency for the current user
      const { data: member, error: memberError } = await supabase
        .from('agency_members')
        .select('agency_id')
        .eq('user_id', user.id)
        .single();

      if (memberError) throw memberError;

      // Fetch agency details
      const { data: agencyData, error: agencyError } = await supabase
        .from('agencies')
        .select('*')
        .eq('id', member.agency_id)
        .single();

      if (agencyError) throw agencyError;

      setAgency(agencyData);
    } catch (err: any) {
      setError(err.message);
      console.error('Error fetching agency:', err);
    } finally {
      setLoading(false);
    }
  };

  const updateAgency = async (updates: UpdateAgencyInput) => {
    if (!agency) return;

    try {
      setLoading(true);
      setError(null);

      const { data, error: updateError } = await supabase
        .from('agencies')
        .update(updates)
        .eq('id', agency.id)
        .select()
        .single();

      if (updateError) throw updateError;

      setAgency(data);
      return data;
    } catch (err: any) {
      setError(err.message);
      console.error('Error updating agency:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return {
    agency,
    loading,
    error,
    updateAgency,
    refetch: fetchAgency,
  };
}

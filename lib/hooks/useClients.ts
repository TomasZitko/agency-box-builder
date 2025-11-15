'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { Client, CreateClientInput, UpdateClientInput } from '@/src/types/agency.types';

export function useClients(agencyId?: string) {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (agencyId) {
      fetchClients();
    }
  }, [agencyId]);

  const fetchClients = async () => {
    if (!agencyId) return;

    try {
      setLoading(true);
      setError(null);

      const { data, error: fetchError } = await supabase
        .from('clients')
        .select('*')
        .eq('agency_id', agencyId)
        .order('created_at', { ascending: false });

      if (fetchError) throw fetchError;

      setClients(data || []);
    } catch (err: any) {
      setError(err.message);
      console.error('Error fetching clients:', err);
    } finally {
      setLoading(false);
    }
  };

  const createClient = async (input: Omit<CreateClientInput, 'agency_id'>) => {
    if (!agencyId) return;

    try {
      setError(null);

      const { data, error: createError } = await supabase
        .from('clients')
        .insert({
          ...input,
          agency_id: agencyId,
          metadata: input.metadata || {},
        })
        .select()
        .single();

      if (createError) throw createError;

      setClients((prev) => [data, ...prev]);
      return data;
    } catch (err: any) {
      setError(err.message);
      console.error('Error creating client:', err);
      throw err;
    }
  };

  const updateClient = async (clientId: string, updates: UpdateClientInput) => {
    try {
      setError(null);

      const { data, error: updateError } = await supabase
        .from('clients')
        .update(updates)
        .eq('id', clientId)
        .select()
        .single();

      if (updateError) throw updateError;

      setClients((prev) =>
        prev.map((client) => (client.id === clientId ? data : client))
      );
      return data;
    } catch (err: any) {
      setError(err.message);
      console.error('Error updating client:', err);
      throw err;
    }
  };

  const deleteClient = async (clientId: string) => {
    try {
      setError(null);

      const { error: deleteError } = await supabase
        .from('clients')
        .delete()
        .eq('id', clientId);

      if (deleteError) throw deleteError;

      setClients((prev) => prev.filter((client) => client.id !== clientId));
    } catch (err: any) {
      setError(err.message);
      console.error('Error deleting client:', err);
      throw err;
    }
  };

  return {
    clients,
    loading,
    error,
    createClient,
    updateClient,
    deleteClient,
    refetch: fetchClients,
  };
}

'use client';

import { useState } from 'react';
import { Client, CreateProjectInput } from '@/src/types/agency.types';

interface ProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: Omit<CreateProjectInput, 'agency_id'>) => Promise<void>;
  clients: Client[];
  brandColor?: string;
}

export default function ProjectModal({
  isOpen,
  onClose,
  onSubmit,
  clients,
  brandColor = '#3b82f6',
}: ProjectModalProps) {
  const [formData, setFormData] = useState({
    client_id: '',
    ai_prompt: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      await onSubmit({
        client_id: formData.client_id,
        ai_prompt: formData.ai_prompt,
      });

      // Reset form
      setFormData({
        client_id: '',
        ai_prompt: '',
      });
      onClose();
    } catch (error) {
      console.error('Error creating project:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4">
        <div className="p-6 border-b">
          <h2 className="text-xl font-semibold text-gray-900">Generate New Project</h2>
          <p className="text-sm text-gray-600 mt-1">
            Create an AI-generated website for your client
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Select Client *
            </label>
            <select
              required
              value={formData.client_id}
              onChange={(e) => setFormData({ ...formData, client_id: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-opacity-50"
            >
              <option value="">Choose a client...</option>
              {clients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.name} ({client.email})
                </option>
              ))}
            </select>
            {clients.length === 0 && (
              <p className="mt-2 text-sm text-amber-600">
                No clients available. Please create a client first.
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              AI Generation Prompt *
            </label>
            <textarea
              required
              value={formData.ai_prompt}
              onChange={(e) => setFormData({ ...formData, ai_prompt: e.target.value })}
              rows={8}
              placeholder="Describe the website you want to generate...&#10;&#10;Example: Create a modern landing page for a sustainable fashion brand. Include a hero section with eco-friendly messaging, product showcase, about section highlighting sustainability practices, and a contact form. Use earth tones and clean typography."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-opacity-50 resize-none"
            />
            <p className="mt-2 text-xs text-gray-500">
              Be specific about design, content, and features you want included.
            </p>
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="flex">
              <svg
                className="h-5 w-5 text-blue-400 mt-0.5"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fillRule="evenodd"
                  d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                  clipRule="evenodd"
                />
              </svg>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-blue-800">How it works</h3>
                <p className="mt-1 text-sm text-blue-700">
                  Our AI will generate a complete website based on your prompt. The project
                  will be queued for generation and you'll be notified when it's ready.
                </p>
              </div>
            </div>
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || clients.length === 0}
              className="flex-1 px-4 py-2 rounded-lg text-white font-medium hover:opacity-90 disabled:opacity-50"
              style={{ backgroundColor: brandColor }}
            >
              {isSubmitting ? 'Creating Project...' : 'Generate Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

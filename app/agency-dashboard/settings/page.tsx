'use client';

import { useState, useEffect } from 'react';
import { useAgency } from '@/lib/hooks/useAgency';

export default function SettingsPage() {
  const { agency, loading, updateAgency } = useAgency();
  const [formData, setFormData] = useState({
    name: '',
    logo_url: '',
    primary_color: '#3b82f6',
    secondary_color: '',
    company_website: '',
    custom_domain: '',
  });
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Populate form when agency data loads
  useEffect(() => {
    if (agency) {
      setFormData({
        name: agency.name || '',
        logo_url: agency.branding_config?.logo_url || '',
        primary_color: agency.branding_config?.primary_color || '#3b82f6',
        secondary_color: agency.branding_config?.secondary_color || '',
        company_website: agency.branding_config?.company_website || '',
        custom_domain: agency.branding_config?.custom_domain || '',
      });
    }
  }, [agency]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveSuccess(false);

    try {
      await updateAgency({
        name: formData.name,
        branding_config: {
          logo_url: formData.logo_url || undefined,
          primary_color: formData.primary_color,
          secondary_color: formData.secondary_color || undefined,
          company_website: formData.company_website || undefined,
          custom_domain: formData.custom_domain || undefined,
        },
      });

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (error) {
      console.error('Error updating agency:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const brandColor = formData.primary_color || '#3b82f6';

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-300 border-t-blue-600"></div>
        <span className="ml-3 text-gray-600">Loading settings...</span>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Agency Settings</h1>
        <p className="text-gray-600 mt-2">Customize your agency branding and configuration</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Settings Form */}
        <div className="lg:col-span-2">
          <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow">
            <div className="p-6 space-y-6">
              {/* Agency Name */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Agency Name
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-opacity-50"
                  required
                />
              </div>

              {/* Logo URL */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Logo URL
                </label>
                <input
                  type="url"
                  value={formData.logo_url}
                  onChange={(e) => setFormData({ ...formData, logo_url: e.target.value })}
                  placeholder="https://example.com/logo.png"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-opacity-50"
                />
                <p className="mt-1 text-xs text-gray-500">
                  Enter a URL to your agency logo image
                </p>
              </div>

              {/* Brand Colors */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Primary Brand Color
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={formData.primary_color}
                      onChange={(e) =>
                        setFormData({ ...formData, primary_color: e.target.value })
                      }
                      className="h-10 w-20 border border-gray-300 rounded cursor-pointer"
                    />
                    <input
                      type="text"
                      value={formData.primary_color}
                      onChange={(e) =>
                        setFormData({ ...formData, primary_color: e.target.value })
                      }
                      placeholder="#3b82f6"
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-opacity-50"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Secondary Color
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={formData.secondary_color || '#6b7280'}
                      onChange={(e) =>
                        setFormData({ ...formData, secondary_color: e.target.value })
                      }
                      className="h-10 w-20 border border-gray-300 rounded cursor-pointer"
                    />
                    <input
                      type="text"
                      value={formData.secondary_color}
                      onChange={(e) =>
                        setFormData({ ...formData, secondary_color: e.target.value })
                      }
                      placeholder="#6b7280"
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-opacity-50"
                    />
                  </div>
                </div>
              </div>

              {/* Company Website */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Company Website
                </label>
                <input
                  type="url"
                  value={formData.company_website}
                  onChange={(e) =>
                    setFormData({ ...formData, company_website: e.target.value })
                  }
                  placeholder="https://youragency.com"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-opacity-50"
                />
              </div>

              {/* Custom Domain */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Custom Domain
                </label>
                <input
                  type="text"
                  value={formData.custom_domain}
                  onChange={(e) =>
                    setFormData({ ...formData, custom_domain: e.target.value })
                  }
                  placeholder="clients.youragency.com"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-opacity-50"
                />
                <p className="mt-1 text-xs text-gray-500">
                  Custom domain for client portals (optional)
                </p>
              </div>
            </div>

            {/* Form Actions */}
            <div className="px-6 py-4 bg-gray-50 border-t flex items-center justify-between rounded-b-lg">
              <div>
                {saveSuccess && (
                  <span className="text-sm text-green-600 font-medium">
                    ✓ Settings saved successfully!
                  </span>
                )}
              </div>
              <button
                type="submit"
                disabled={isSaving}
                className="px-6 py-2 rounded-lg text-white font-medium hover:opacity-90 disabled:opacity-50 transition-opacity"
                style={{ backgroundColor: brandColor }}
              >
                {isSaving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>

        {/* Preview Panel */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-lg shadow p-6 sticky top-8">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Preview</h3>

            <div className="space-y-4">
              {/* Logo Preview */}
              <div>
                <p className="text-xs font-medium text-gray-600 mb-2">Logo</p>
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 flex items-center justify-center bg-gray-50">
                  {formData.logo_url ? (
                    <img
                      src={formData.logo_url}
                      alt="Logo preview"
                      className="max-h-16 max-w-full object-contain"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                        e.currentTarget.nextElementSibling?.classList.remove('hidden');
                      }}
                    />
                  ) : (
                    <div
                      className="h-16 w-16 rounded-lg flex items-center justify-center text-white font-bold text-2xl"
                      style={{ backgroundColor: brandColor }}
                    >
                      {formData.name.charAt(0).toUpperCase() || 'A'}
                    </div>
                  )}
                  <div className="hidden text-gray-400 text-sm">Invalid image URL</div>
                </div>
              </div>

              {/* Color Swatches */}
              <div>
                <p className="text-xs font-medium text-gray-600 mb-2">Brand Colors</p>
                <div className="flex gap-2">
                  <div className="flex-1">
                    <div
                      className="h-16 rounded-lg border"
                      style={{ backgroundColor: formData.primary_color }}
                    />
                    <p className="text-xs text-gray-500 mt-1 text-center">Primary</p>
                  </div>
                  {formData.secondary_color && (
                    <div className="flex-1">
                      <div
                        className="h-16 rounded-lg border"
                        style={{ backgroundColor: formData.secondary_color }}
                      />
                      <p className="text-xs text-gray-500 mt-1 text-center">Secondary</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Sample Button */}
              <div>
                <p className="text-xs font-medium text-gray-600 mb-2">Button Preview</p>
                <button
                  type="button"
                  className="w-full px-4 py-2 rounded-lg text-white font-medium"
                  style={{ backgroundColor: brandColor }}
                >
                  Sample Button
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

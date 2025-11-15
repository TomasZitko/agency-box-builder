'use client';

import { useAgency } from '@/lib/hooks/useAgency';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

const navigation = [
  { name: 'Overview', href: '/agency-dashboard' },
  { name: 'Clients', href: '/agency-dashboard/clients' },
  { name: 'Projects', href: '/agency-dashboard/projects' },
  { name: 'Settings', href: '/agency-dashboard/settings' },
];

export default function AgencyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { agency, loading } = useAgency();
  const pathname = usePathname();

  // Apply brand color to CSS custom property
  useEffect(() => {
    if (agency?.branding_config?.primary_color) {
      document.documentElement.style.setProperty(
        '--agency-color',
        agency.branding_config.primary_color
      );
    }
  }, [agency]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-center">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-gray-300 border-t-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading agency dashboard...</p>
        </div>
      </div>
    );
  }

  const brandColor = agency?.branding_config?.primary_color || '#3b82f6';

  return (
    <div className="flex h-screen bg-gray-100">
      {/* Sidebar */}
      <aside className="w-64 bg-white shadow-lg">
        <div className="flex flex-col h-full">
          {/* Agency Branding */}
          <div
            className="p-6 border-b"
            style={{ borderColor: `${brandColor}20` }}
          >
            {agency?.branding_config?.logo_url ? (
              <img
                src={agency.branding_config.logo_url}
                alt={agency.name}
                className="h-10 w-auto mb-2"
              />
            ) : (
              <div
                className="h-10 w-10 rounded-lg mb-2 flex items-center justify-center text-white font-bold text-xl"
                style={{ backgroundColor: brandColor }}
              >
                {agency?.name.charAt(0).toUpperCase()}
              </div>
            )}
            <h1 className="text-xl font-bold text-gray-900">{agency?.name}</h1>
            <p className="text-sm text-gray-500 mt-1">Agency Dashboard</p>
          </div>

          {/* Navigation */}
          <nav className="flex-1 p-4 space-y-1">
            {navigation.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`block px-4 py-3 rounded-lg transition-colors ${
                    isActive
                      ? 'text-white font-medium'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                  style={
                    isActive
                      ? { backgroundColor: brandColor }
                      : undefined
                  }
                >
                  {item.name}
                </Link>
              );
            })}
          </nav>

          {/* Footer */}
          <div className="p-4 border-t">
            <button className="w-full px-4 py-2 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors">
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto">
        <div className="max-w-7xl mx-auto p-8">
          {children}
        </div>
      </main>
    </div>
  );
}

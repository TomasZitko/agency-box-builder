# Agency Dashboard UI

A complete Next.js-based dashboard for managing your agency's clients and AI-generated website projects.

## Features

### 🎨 Agency Branding
- Custom logo and brand colors
- Real-time brand color application throughout the UI
- Settings page for easy customization

### 👥 Client Management
- Create, view, and manage clients
- Store client metadata (company, industry, phone, notes)
- Clean table interface with search and filtering

### 🚀 Project Management
- AI-powered website generation
- Project status tracking (pending, generating, live, failed)
- Client-project association
- Custom AI prompts for each project

### 📊 Dashboard Overview
- Key metrics and statistics
- Recent project activity
- Quick access to all features

## Route Structure

The dashboard is implemented as a self-contained route group at `/agency-dashboard`:

```
/agency-dashboard
├── layout.tsx          # Main layout with sidebar navigation
├── page.tsx            # Overview/Dashboard home
├── /clients
│   └── page.tsx        # Client management
├── /projects
│   └── page.tsx        # Project management
└── /settings
    └── page.tsx        # Agency settings
```

## Components

### Layout Components
- **AgencyLayout** (`app/agency-dashboard/layout.tsx`)
  - Sidebar navigation
  - Agency branding integration
  - Responsive design

### UI Components
- **ClientModal** (`components/agency/ClientModal.tsx`)
  - Create new clients
  - Form validation
  - Brand-aware styling

- **ProjectModal** (`components/agency/ProjectModal.tsx`)
  - Generate new projects
  - Client selection
  - AI prompt input

## Hooks

### Database Hooks (lib/hooks/)

#### `useAgency()`
Manages agency data and branding configuration.

```typescript
const { agency, loading, error, updateAgency, refetch } = useAgency();
```

#### `useClients(agencyId)`
Manages client CRUD operations.

```typescript
const {
  clients,
  loading,
  error,
  createClient,
  updateClient,
  deleteClient,
  refetch
} = useClients(agencyId);
```

#### `useProjects(agencyId)`
Manages project operations and AI generation.

```typescript
const {
  projects,
  loading,
  error,
  createProject,
  refetch
} = useProjects(agencyId);
```

## Getting Started

### Prerequisites

1. Supabase local instance running:
   ```bash
   npm run supabase:start
   ```

2. Database migrations applied:
   ```bash
   npm run migrate
   ```

### Development

1. Install dependencies:
   ```bash
   npm install
   ```

2. Start the Next.js development server:
   ```bash
   npm run dev
   ```

3. Open [http://localhost:3000/agency-dashboard](http://localhost:3000/agency-dashboard)

### Environment Variables

Required environment variables (see `.env.example`):

```env
NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

For local development, these are automatically set to work with Supabase local instance.

## Database Integration

The dashboard integrates with the following Supabase tables:

- **agencies** - Agency tenant data with branding configuration
- **clients** - Client records with metadata
- **agency_projects** - Website generation projects
- **agency_members** - Team member roles and permissions

All queries respect Row Level Security (RLS) policies configured in the database.

## Styling

The dashboard uses:
- **Tailwind CSS** for utility-first styling
- **CSS Custom Properties** for dynamic brand colors
- **Responsive design** with mobile-first approach

Brand colors are applied dynamically based on agency settings:

```typescript
// Primary color applied to buttons, links, and active states
style={{ backgroundColor: brandColor }}
```

## Moving the Dashboard

The dashboard is designed as a self-contained route group for easy relocation:

1. Copy the entire `/agency-dashboard` folder to your target location
2. Copy the `/components/agency` folder
3. Copy the `/lib` folder (hooks and Supabase client)
4. Update import paths if necessary
5. Ensure Supabase environment variables are configured

## Future Enhancements

Potential improvements for the dashboard:

- [ ] Real-time project status updates via Supabase Realtime
- [ ] Advanced filtering and search for clients/projects
- [ ] Bulk operations (multi-select, batch actions)
- [ ] Client portal access management
- [ ] Analytics and reporting dashboard
- [ ] Email notifications for project completion
- [ ] Team member management UI
- [ ] Project templates and presets
- [ ] File upload for logos and assets
- [ ] Dark mode support

## TypeScript Types

All TypeScript types are defined in `src/types/agency.types.ts` and shared between the backend and frontend for type safety.

## Authentication

The dashboard assumes an authenticated user context. For production use, you'll need to:

1. Implement authentication flow (sign-up, login, logout)
2. Add auth guards to protected routes
3. Handle session management
4. Implement proper error handling for auth failures

## Support

For issues or questions about the dashboard:
- Check the main [README.md](./README.md) for backend documentation
- Review [QUICKSTART.md](./QUICKSTART.md) for setup instructions
- See [TESTING.md](./TESTING.md) for testing guidelines

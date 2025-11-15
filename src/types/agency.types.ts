// =====================================================
// AGENCY MANAGEMENT MODULE - TYPESCRIPT INTERFACES
// =====================================================
// Type definitions for all database tables and related types

// =====================================================
// ENUMS
// =====================================================

/**
 * User roles within an agency
 */
export enum AgencyRole {
  ADMIN = 'admin',
  MEMBER = 'member',
  VIEWER = 'viewer'
}

/**
 * Project status lifecycle
 */
export enum ProjectStatus {
  PENDING = 'pending',
  GENERATING = 'generating',
  LIVE = 'live',
  FAILED = 'failed'
}

// =====================================================
// TABLE INTERFACES
// =====================================================

/**
 * Agency - Main tenant record
 */
export interface Agency {
  id: string;
  name: string;
  branding_config: BrandingConfig;
  stripe_connect_id: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Branding configuration for agency customization
 */
export interface BrandingConfig {
  logo_url?: string;
  primary_color?: string;
  secondary_color?: string;
  company_website?: string;
  custom_domain?: string;
  [key: string]: any; // Allow additional custom fields
}

/**
 * Client - Customers of an agency
 */
export interface Client {
  id: string;
  agency_id: string;
  name: string;
  email: string;
  metadata: ClientMetadata;
  created_at: string;
  updated_at: string;
}

/**
 * Client metadata for storing additional information
 */
export interface ClientMetadata {
  phone?: string;
  company?: string;
  industry?: string;
  notes?: string;
  [key: string]: any; // Allow additional custom fields
}

/**
 * AgencyMember - Links users to agencies with roles
 */
export interface AgencyMember {
  id: string;
  agency_id: string;
  user_id: string;
  role: AgencyRole;
  created_at: string;
  updated_at: string;
}

/**
 * AgencyProject - Website generation project
 */
export interface AgencyProject {
  id: string;
  client_id: string;
  agency_id: string;
  ai_prompt: string;
  status: ProjectStatus;
  storage_path: string | null;
  generated_url: string | null;
  metadata: ProjectMetadata;
  created_at: string;
  updated_at: string;
}

/**
 * Project metadata for storing generation details
 */
export interface ProjectMetadata {
  generation_started_at?: string;
  generation_completed_at?: string;
  generation_duration_ms?: number;
  error_message?: string;
  ai_model_used?: string;
  template_used?: string;
  [key: string]: any; // Allow additional custom fields
}

// =====================================================
// DATABASE RESPONSE TYPES (with relationships)
// =====================================================

/**
 * Agency with member count
 */
export interface AgencyWithStats extends Agency {
  member_count?: number;
  client_count?: number;
  project_count?: number;
}

/**
 * Client with associated projects
 */
export interface ClientWithProjects extends Client {
  projects?: AgencyProject[];
}

/**
 * Project with related client and agency information
 */
export interface ProjectWithDetails extends AgencyProject {
  client?: Client;
  agency?: Agency;
}

/**
 * Agency member with user details
 */
export interface AgencyMemberWithUser extends AgencyMember {
  user?: {
    id: string;
    email: string;
    user_metadata?: Record<string, any>;
  };
}

// =====================================================
// INPUT TYPES (for creating/updating records)
// =====================================================

/**
 * Input for creating a new agency
 */
export interface CreateAgencyInput {
  name: string;
  branding_config?: BrandingConfig;
  stripe_connect_id?: string;
}

/**
 * Input for updating an agency
 */
export interface UpdateAgencyInput {
  name?: string;
  branding_config?: BrandingConfig;
  stripe_connect_id?: string;
}

/**
 * Input for creating a new client
 */
export interface CreateClientInput {
  agency_id: string;
  name: string;
  email: string;
  metadata?: ClientMetadata;
}

/**
 * Input for updating a client
 */
export interface UpdateClientInput {
  name?: string;
  email?: string;
  metadata?: ClientMetadata;
}

/**
 * Input for creating a new agency member
 */
export interface CreateAgencyMemberInput {
  agency_id: string;
  user_id: string;
  role: AgencyRole;
}

/**
 * Input for updating an agency member
 */
export interface UpdateAgencyMemberInput {
  role?: AgencyRole;
}

/**
 * Input for creating a new project
 */
export interface CreateProjectInput {
  client_id: string;
  agency_id: string;
  ai_prompt: string;
  metadata?: ProjectMetadata;
}

/**
 * Input for updating a project
 */
export interface UpdateProjectInput {
  ai_prompt?: string;
  status?: ProjectStatus;
  storage_path?: string;
  generated_url?: string;
  metadata?: ProjectMetadata;
}

// =====================================================
// FUNCTION PARAMETER TYPES
// =====================================================

/**
 * Parameters for completing project generation
 */
export interface CompleteProjectGenerationParams {
  project_id: string;
  status: ProjectStatus;
  generated_url?: string;
  storage_path?: string;
  metadata?: ProjectMetadata;
}

// =====================================================
// JWT CLAIMS
// =====================================================

/**
 * Custom JWT claims for agency context
 */
export interface AgencyJWTClaims {
  agency_id?: string;
  role?: AgencyRole;
  [key: string]: any;
}

// =====================================================
// WEBHOOK/EVENT PAYLOADS
// =====================================================

/**
 * Payload for project generation event
 */
export interface ProjectGenerationEvent {
  project_id: string;
  agency_id: string;
  client_id: string;
  ai_prompt: string;
}

/**
 * User signup metadata for agency creation
 */
export interface AgencyUserSignupMetadata {
  type: 'agency';
  agency_name?: string;
  branding_config?: BrandingConfig;
}

// =====================================================
// API RESPONSE TYPES
// =====================================================

/**
 * Standard API response wrapper
 */
export interface ApiResponse<T> {
  data?: T;
  error?: ApiError;
}

/**
 * API error structure
 */
export interface ApiError {
  message: string;
  code?: string;
  details?: any;
}

/**
 * Paginated response
 */
export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    page_size: number;
    total_count: number;
    total_pages: number;
  };
}

// =====================================================
// HELPER TYPE UTILITIES
// =====================================================

/**
 * Make all properties optional except specified keys
 */
export type PartialExcept<T, K extends keyof T> = Partial<T> & Pick<T, K>;

/**
 * Database table names
 */
export type TableName = 'agencies' | 'clients' | 'agency_members' | 'agency_projects';

/**
 * Map of table names to their types
 */
export interface DatabaseTables {
  agencies: Agency;
  clients: Client;
  agency_members: AgencyMember;
  agency_projects: AgencyProject;
}

// =====================================================
// SUPABASE SPECIFIC TYPES
// =====================================================

/**
 * Supabase database schema type
 */
export interface Database {
  public: {
    Tables: {
      agencies: {
        Row: Agency;
        Insert: Omit<Agency, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Agency, 'id' | 'created_at' | 'updated_at'>>;
      };
      clients: {
        Row: Client;
        Insert: Omit<Client, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<Client, 'id' | 'created_at' | 'updated_at'>>;
      };
      agency_members: {
        Row: AgencyMember;
        Insert: Omit<AgencyMember, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<AgencyMember, 'id' | 'created_at' | 'updated_at'>>;
      };
      agency_projects: {
        Row: AgencyProject;
        Insert: Omit<AgencyProject, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<AgencyProject, 'id' | 'created_at' | 'updated_at'>>;
      };
    };
    Functions: {
      get_agency_id: {
        Args: Record<string, never>;
        Returns: string;
      };
      get_user_role: {
        Args: Record<string, never>;
        Returns: AgencyRole;
      };
      complete_project_generation: {
        Args: {
          p_project_id: string;
          p_status: ProjectStatus;
          p_generated_url?: string;
          p_storage_path?: string;
          p_metadata?: ProjectMetadata;
        };
        Returns: AgencyProject;
      };
    };
  };
}

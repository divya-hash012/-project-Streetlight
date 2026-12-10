export const COMPLAINT_CATEGORIES = [
  'Streetlight not working',
  'Streetlight flickering',
  'Damaged streetlight pole',
  'Dim streetlight',
  'Electrical wiring problem',
  'Other',
] as const;

export type ComplaintCategory = (typeof COMPLAINT_CATEGORIES)[number];

export const COMPLAINT_STATUSES = ['PENDING', 'IN PROGRESS', 'RESOLVED'] as const;

export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

export const COMPLAINT_PRIORITIES = ['HIGH', 'MEDIUM', 'STANDARD'] as const;

export type ComplaintPriority = (typeof COMPLAINT_PRIORITIES)[number];

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  mobile: string;
  role: 'citizen' | 'admin';
  emailVerified?: boolean;
  createdAt?: string;
}

export interface ComplaintRecord {
  id: string;
  complaintId: string;
  userId: string;
  userName: string;
  email: string;
  mobile: string;
  poleNumber: string;
  location: string;
  category: ComplaintCategory;
  description: string;
  hasPhoto: boolean;
  imageUrl: string | null;
  latitude: number | null;
  longitude: number | null;
  priority: ComplaintPriority;
  slaHours: number;
  status: ComplaintStatus;
  adminRemarks: string;
  createdAt: string;
  updatedAt: string;
}

export interface StatsSummary {
  total: number;
  pending: number;
  inProgress: number;
  resolved: number;
  resolutionRate?: number;
  avgResolutionHours?: number | null;
}

export interface PoleDuplicateInfo {
  exists: boolean;
  activeCount: number;
  latestComplaintId: string | null;
  latestStatus: ComplaintStatus | null;
  latestUpdatedAt: string | null;
}

export interface AdminBootstrapStatus {
  configured: boolean;
  envManaged: boolean;
  suggestedEmail: string;
}

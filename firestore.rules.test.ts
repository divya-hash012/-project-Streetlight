export interface DirtyDozenCase {
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    name: '01. Unauthenticated read on user profile',
    collectionPath: '/users/citizen_1',
    operation: 'get',
    auth: null,
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '02. Cross-user profile read',
    collectionPath: '/users/citizen_2',
    operation: 'get',
    auth: { uid: 'citizen_1', email: 'c1@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '03. Citizen self-promotion into /admins',
    collectionPath: '/admins/citizen_1',
    operation: 'create',
    auth: { uid: 'citizen_1', email: 'c1@example.com', email_verified: true },
    payload: { uid: 'citizen_1', fullName: 'Attacker', email: 'c1@example.com' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '04. Spoofed UID claiming admin email',
    collectionPath: '/complaints',
    operation: 'list',
    auth: { uid: 'spoof_uid', email: 'adminiadmin@gmail.com', email_verified: false },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '05. Complaint creation with forged userId',
    collectionPath: '/complaints/CMP-2026-9999',
    operation: 'create',
    auth: { uid: 'citizen_1', email: 'c1@example.com', email_verified: true },
    payload: { complaintId: 'CMP-2026-9999', userId: 'victim_uid', status: 'PENDING' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '06. Shadow ghost field injection on complaint create',
    collectionPath: '/complaints/CMP-2026-9998',
    operation: 'create',
    auth: { uid: 'citizen_1', email: 'c1@example.com', email_verified: true },
    payload: { complaintId: 'CMP-2026-9998', userId: 'citizen_1', isVerified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '07. Complaint create bypassing PENDING workflow state',
    collectionPath: '/complaints/CMP-2026-9997',
    operation: 'create',
    auth: { uid: 'citizen_1', email: 'c1@example.com', email_verified: true },
    payload: { complaintId: 'CMP-2026-9997', userId: 'citizen_1', status: 'RESOLVED' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '08. Complaint create with forged client timestamp',
    collectionPath: '/complaints/CMP-2026-9996',
    operation: 'create',
    auth: { uid: 'citizen_1', email: 'c1@example.com', email_verified: true },
    payload: { complaintId: 'CMP-2026-9996', userId: 'citizen_1', createdAt: '1999-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '09. Citizen modifying complaint status or adminRemarks',
    collectionPath: '/complaints/CMP-2026-0001',
    operation: 'update',
    auth: { uid: 'citizen_1', email: 'c1@example.com', email_verified: true },
    payload: { status: 'RESOLVED', adminRemarks: 'Self-approved' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '10. Mutating immutable userId on complaint update',
    collectionPath: '/complaints/CMP-2026-0001',
    operation: 'update',
    auth: { uid: 'W3mzb19Mw7YuuMUFl5JtgnhWpuN2', email: 'adminiadmin@gmail.com', email_verified: false },
    payload: { userId: 'other_user', status: 'IN PROGRESS' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '11. Oversized document ID poisoning (>128 chars)',
    collectionPath: `/complaints/${'A'.repeat(160)}`,
    operation: 'create',
    auth: { uid: 'citizen_1', email: 'c1@example.com', email_verified: true },
    payload: { complaintId: 'A'.repeat(160), userId: 'citizen_1' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '12. Unscoped blanket list query on /complaints by citizen',
    collectionPath: '/complaints',
    operation: 'list',
    auth: { uid: 'citizen_1', email: 'c1@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '13. Cross-citizen read of another citizen deletion notification',
    collectionPath: '/notifications/NTF-CMP-2026-0001-1',
    operation: 'get',
    auth: { uid: 'citizen_2', email: 'c2@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '14. Citizen spoofing notification creation',
    collectionPath: '/notifications/NTF-CMP-2026-0001-2',
    operation: 'create',
    auth: { uid: 'citizen_1', email: 'c1@example.com', email_verified: true },
    payload: {
      notificationId: 'NTF-CMP-2026-0001-2',
      userId: 'citizen_2',
      complaintId: 'CMP-2026-0001',
      deletionStatus: 'DELETED',
      isRead: false,
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '15. Citizen mutating immutable deletionStatus on notification',
    collectionPath: '/notifications/NTF-CMP-2026-0001-1',
    operation: 'update',
    auth: { uid: 'citizen_1', email: 'c1@example.com', email_verified: true },
    payload: { deletionStatus: 'ACTIVE', isRead: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '16. Citizen reading admin deletion audit history',
    collectionPath: '/deletionHistory',
    operation: 'list',
    auth: { uid: 'citizen_1', email: 'c1@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '17. Citizen attempting blanket list enumeration on /deletedComplaints',
    collectionPath: '/deletedComplaints',
    operation: 'list',
    auth: { uid: 'citizen_1', email: 'c1@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    name: '18. Citizen forging a /deletedComplaints marker',
    collectionPath: '/deletedComplaints/CMP-2026-0001',
    operation: 'create',
    auth: { uid: 'citizen_1', email: 'c1@example.com', email_verified: true },
    payload: { complaintId: 'CMP-2026-0001', status: 'DELETED' },
    expectedResult: 'PERMISSION_DENIED',
  },
];


import {
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  GoogleAuthProvider,
  linkWithCredential,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  verifyPasswordResetCode,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  COMPLAINT_CATEGORIES,
  type AuthUser,
  type ComplaintCategory,
  type ComplaintPriority,
  type ComplaintRecord,
  type ComplaintStatus,
  type DeletionHistoryRecord,
  type NotificationRecord,
  type PoleDuplicateInfo,
  type StatsSummary,
  type TrackComplaintLookupStatus,
} from '../shared/types';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  BOOTSTRAPPED_ADMIN_UID,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

let activeAuthOperations = 0;

export function isAuthOperationInProgress(): boolean {
  return activeAuthOperations > 0;
}

export function setAuthToken(_token: string | null) {
  // Handled natively by Firebase Auth SDK persistence
}

function toIsoString(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as { toDate?: unknown }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  return new Date().toISOString();
}

export function normalizeMobile(mobile: string): string {
  return mobile.replace(/[\s().-]/g, '').trim();
}

export function validateMobile(mobile: string): boolean {
  const cleaned = normalizeMobile(mobile);
  return /^\+?[0-9]{7,15}$/.test(cleaned);
}

function normalizePoleKey(poleNumber: string): string {
  const cleaned = poleNumber
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '_');
  return cleaned.slice(0, 120) || 'POLE';
}

function generateComplaintId(): string {
  const year = new Date().getUTCFullYear();
  const bytes = new Uint32Array(1);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    bytes[0] = Math.floor(Math.random() * 1_000_000);
  }
  const suffix = String(bytes[0] % 1_000_000).padStart(6, '0');
  return `CMP-${year}-${suffix}`;
}

export function classifyFaultPriority(
  category: ComplaintCategory,
  location: string,
  description: string
): { priority: ComplaintPriority; slaHours: number } {
  const combined = `${location} ${description}`.toLowerCase();
  const safetyKeywords = [
    'spark',
    'fire',
    'exposed wire',
    'live wire',
    'shock',
    'fallen',
    'leaning',
    'crash',
    'school',
    'hospital',
    'crosswalk',
    'intersection',
    'highway',
    'short circuit',
  ];

  const hasSafetyKeyword = safetyKeywords.some((kw) => combined.includes(kw));

  if (
    category === 'Electrical wiring problem' ||
    category === 'Damaged streetlight pole' ||
    hasSafetyKeyword
  ) {
    return { priority: 'HIGH', slaHours: 12 };
  }

  if (category === 'Streetlight not working' || category === 'Streetlight flickering') {
    return { priority: 'MEDIUM', slaHours: 24 };
  }

  return { priority: 'STANDARD', slaHours: 48 };
}

export class ApiAuthError extends Error {
  readonly code: string;

  constructor(message: string, code = 'auth/unknown') {
    super(message);
    this.name = 'ApiAuthError';
    this.code = code;
  }
}

export function getAuthErrorCode(err: unknown): string | null {
  if (err instanceof ApiAuthError) {
    return err.code;
  }
  if (err && typeof err === 'object' && 'code' in err) {
    return String((err as { code?: unknown }).code);
  }
  return null;
}

function mapFirebaseAuthError(err: unknown): ApiAuthError {
  if (err instanceof ApiAuthError) {
    return err;
  }
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : 'auth/unknown';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return new ApiAuthError(
        'Invalid email address or password. If you previously signed in with Google, click "Continue with Google" or reset your password.',
        code
      );
    case 'auth/email-already-in-use':
      return new ApiAuthError(
        'An account with this email address already exists. Sign in with this email, continue with Google, or reset your password.',
        code
      );
    case 'auth/weak-password':
      return new ApiAuthError('Password must be at least 6 characters long.', code);
    case 'auth/invalid-email':
      return new ApiAuthError('Please enter a valid email address.', code);
    case 'auth/operation-not-allowed':
      return new ApiAuthError(
        'Email/Password sign-in is currently turned off in Firebase Console. Sign in immediately using Google Sign-In, or enable Email/Password under Authentication → Sign-in method.',
        code
      );
    case 'auth/expired-action-code':
      return new ApiAuthError(
        'This password reset link has expired. Please request a new password reset email.',
        code
      );
    case 'auth/invalid-action-code':
      return new ApiAuthError(
        'This password reset link is invalid or has already been used. Please request a new password reset email.',
        code
      );
    case 'auth/requires-recent-login':
      return new ApiAuthError(
        'For security, please confirm your current password (or re-verify with Google) before saving a new password.',
        code
      );
    case 'auth/popup-closed-by-user':
      return new ApiAuthError('Sign-in popup was closed before completing.', code);
    case 'auth/popup-blocked':
      return new ApiAuthError(
        'Sign-in popup was blocked by your browser. Please allow popups and try again.',
        code
      );
    case 'auth/too-many-requests':
      return new ApiAuthError('Too many attempts. Please wait a moment and try again.', code);
    case 'auth/network-request-failed':
      return new ApiAuthError('Network error while connecting to authentication service.', code);
    default:
      return new ApiAuthError(err instanceof Error ? err.message : 'Authentication failed.', code);
  }
}

function mapFirestoreComplaint(
  id: string,
  data: Record<string, unknown>,
  imageUrl: string | null = null
): ComplaintRecord {
  return {
    id,
    complaintId: String(data.complaintId || id),
    userId: String(data.userId || ''),
    userName: String(data.userName || ''),
    email: String(data.email || ''),
    mobile: String(data.mobile || ''),
    poleNumber: String(data.poleNumber || ''),
    location: String(data.location || ''),
    category: (data.category as ComplaintCategory) || 'Other',
    description: String(data.description || ''),
    hasPhoto: Boolean(data.hasPhoto),
    imageUrl,
    latitude: typeof data.latitude === 'number' ? data.latitude : null,
    longitude: typeof data.longitude === 'number' ? data.longitude : null,
    priority: (data.priority as ComplaintPriority) || 'MEDIUM',
    slaHours: typeof data.slaHours === 'number' ? data.slaHours : 24,
    status: (data.status as ComplaintStatus) || 'PENDING',
    adminRemarks: typeof data.adminRemarks === 'string' ? data.adminRemarks : '',
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapFirestoreNotification(
  id: string,
  data: Record<string, unknown>
): NotificationRecord {
  return {
    id,
    notificationId: String(data.notificationId || id),
    userId: String(data.userId || ''),
    complaintId: String(data.complaintId || ''),
    poleNumber: String(data.poleNumber || ''),
    location: String(data.location || ''),
    deletionStatus: 'DELETED',
    deletionReason: typeof data.deletionReason === 'string' ? data.deletionReason : '',
    message: String(data.message || ''),
    resubmitInstructions: String(data.resubmitInstructions || ''),
    isRead: Boolean(data.isRead),
    createdAt: toIsoString(data.createdAt),
  };
}

function mapFirestoreDeletionHistory(
  id: string,
  data: Record<string, unknown>
): DeletionHistoryRecord {
  return {
    id,
    historyId: String(data.historyId || id),
    complaintId: String(data.complaintId || ''),
    userId: String(data.userId || ''),
    userName: String(data.userName || ''),
    email: String(data.email || ''),
    mobile: String(data.mobile || ''),
    poleNumber: String(data.poleNumber || ''),
    location: String(data.location || ''),
    category: (data.category as ComplaintCategory) || 'Other',
    description: String(data.description || ''),
    priority: (data.priority as ComplaintPriority) || 'MEDIUM',
    previousStatus: (data.previousStatus as ComplaintStatus) || 'PENDING',
    deletionReason: typeof data.deletionReason === 'string' ? data.deletionReason : '',
    deletedBy: String(data.deletedBy || BOOTSTRAPPED_ADMIN_EMAIL),
    deletedAt: toIsoString(data.deletedAt),
  };
}

export async function checkIsAdmin(fbUser: FirebaseUser): Promise<boolean> {
  return (
    fbUser.uid === BOOTSTRAPPED_ADMIN_UID &&
    fbUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL
  );
}

async function ensureUserProfile(
  fbUser: FirebaseUser,
  overrides?: { fullName?: string; mobile?: string }
): Promise<{ fullName: string; email: string; mobile: string; createdAt: string }> {
  const userPath = `users/${fbUser.uid}`;
  const userRef = doc(db, 'users', fbUser.uid);

  let existingSnap;
  try {
    existingSnap = await getDoc(userRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }

  const email = (fbUser.email || '').trim().toLowerCase();
  if (existingSnap && existingSnap.exists()) {
    const data = existingSnap.data();
    const currentFullName = String(data.fullName || fbUser.displayName || 'Citizen User');
    const currentMobile = String(data.mobile || '');
    const nextMobile =
      overrides?.mobile !== undefined && overrides.mobile.length > 0
        ? overrides.mobile
        : currentMobile;
    const nextFullName =
      overrides?.fullName && overrides.fullName.length >= 2 ? overrides.fullName : currentFullName;

    if (nextMobile !== currentMobile || nextFullName !== currentFullName) {
      try {
        await updateDoc(userRef, {
          fullName: nextFullName.slice(0, 100),
          email: email.slice(0, 160),
          mobile: nextMobile.slice(0, 20),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, userPath);
      }
    }

    return {
      fullName: nextFullName,
      email: String(data.email || email),
      mobile: nextMobile,
      createdAt: toIsoString(data.createdAt),
    };
  }

  const rawName = (overrides?.fullName || fbUser.displayName || email.split('@')[0] || 'Citizen').trim();
  const safeName = rawName.length >= 2 ? rawName.slice(0, 100) : 'Citizen User';
  const safeMobile = (overrides?.mobile || '').slice(0, 20);

  try {
    await setDoc(userRef, {
      uid: fbUser.uid,
      fullName: safeName,
      email: email.slice(0, 160),
      mobile: safeMobile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, userPath);
  }

  return {
    fullName: safeName,
    email,
    mobile: safeMobile,
    createdAt: new Date().toISOString(),
  };
}

export async function resolveAuthUser(
  fbUser: FirebaseUser,
  preferredRole?: 'citizen' | 'admin'
): Promise<AuthUser> {
  const isAdmin = await checkIsAdmin(fbUser);

  if (preferredRole === 'admin') {
    if (!isAdmin) {
      throw new Error(
        `Access denied. Only the authorized administrator account (${BOOTSTRAPPED_ADMIN_EMAIL}) can sign in here.`
      );
    }
    return {
      id: fbUser.uid,
      fullName: fbUser.displayName || 'Municipal Administrator',
      email: (fbUser.email || '').toLowerCase(),
      mobile: '',
      role: 'admin',
      emailVerified: fbUser.emailVerified,
    };
  }

  const profile = await ensureUserProfile(fbUser);
  return {
    id: fbUser.uid,
    fullName: profile.fullName,
    email: profile.email,
    mobile: profile.mobile,
    role: isAdmin && preferredRole !== 'citizen' ? 'admin' : 'citizen',
    emailVerified: fbUser.emailVerified,
    createdAt: profile.createdAt,
  };
}

async function syncPublicStatsFromComplaints(allRows: ComplaintRecord[]) {
  let pending = 0;
  let inProgress = 0;
  let resolved = 0;
  let totalResolutionHours = 0;
  let resolvedCount = 0;

  for (const c of allRows) {
    if (c.status === 'PENDING') pending += 1;
    else if (c.status === 'IN PROGRESS') inProgress += 1;
    else if (c.status === 'RESOLVED') {
      resolved += 1;
      const diffMs = new Date(c.updatedAt).getTime() - new Date(c.createdAt).getTime();
      if (Number.isFinite(diffMs) && diffMs >= 0) {
        totalResolutionHours += diffMs / (1000 * 3600);
        resolvedCount += 1;
      }
    }
  }

  const statsPath = 'publicStats/summary';
  try {
    await setDoc(doc(db, 'publicStats', 'summary'), {
      total: allRows.length,
      pending,
      inProgress,
      resolved,
      totalResolutionHours: Math.round(totalResolutionHours * 100) / 100,
      resolvedCount,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, statsPath);
  }
}

async function syncPoleIndexForPole(poleNumber: string) {
  const normalizedPole = poleNumber.trim().toUpperCase();
  const poleKey = normalizePoleKey(normalizedPole);
  const polePath = `poleIndex/${poleKey}`;

  let poleSnap;
  try {
    poleSnap = await getDocs(
      query(collection(db, 'complaints'), where('poleNumber', '==', normalizedPole), limit(50))
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'complaints');
  }

  const records = poleSnap.docs
    .map((d) => mapFirestoreComplaint(d.id, d.data()))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  if (records.length === 0) {
    try {
      await deleteDoc(doc(db, 'poleIndex', poleKey));
    } catch {
      // Ignore if non-existent
    }
    return;
  }

  const activeCount = records.filter((r) => r.status !== 'RESOLVED').length;
  const latest = records[0];
  try {
    await setDoc(doc(db, 'poleIndex', poleKey), {
      poleNumber: normalizedPole.slice(0, 40),
      activeCount,
      latestComplaintId: latest.complaintId,
      latestStatus: latest.status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, polePath);
  }
}

export const api = {
  getStats: async (): Promise<StatsSummary> => {
    const path = 'publicStats/summary';
    try {
      const snap = await getDoc(doc(db, 'publicStats', 'summary'));
      if (!snap.exists()) {
        return {
          total: 0,
          pending: 0,
          inProgress: 0,
          resolved: 0,
          resolutionRate: 0,
          avgResolutionHours: null,
        };
      }
      const data = snap.data();
      const total = Number(data.total ?? 0);
      const pending = Number(data.pending ?? 0);
      const inProgress = Number(data.inProgress ?? 0);
      const resolved = Number(data.resolved ?? 0);
      const totalResolutionHours = Number(data.totalResolutionHours ?? 0);
      const resolvedCount = Number(data.resolvedCount ?? 0);
      const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;
      const avgResolutionHours =
        resolvedCount > 0
          ? Math.max(0.1, Math.round((totalResolutionHours / resolvedCount) * 10) / 10)
          : null;

      return {
        total,
        pending,
        inProgress,
        resolved,
        resolutionRate,
        avgResolutionHours,
      };
    } catch {
      return {
        total: 0,
        pending: 0,
        inProgress: 0,
        resolved: 0,
        resolutionRate: 0,
        avgResolutionHours: null,
      };
    }
  },

  signInWithGoogle: async (preferredRole: 'citizen' | 'admin' = 'citizen'): Promise<{ user: AuthUser }> => {
    activeAuthOperations += 1;
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const user = await resolveAuthUser(cred.user, preferredRole);
      return { user };
    } catch (err) {
      if (err instanceof Error && (err.message.includes('Municipal Administrator') || err.message.includes('not yet verified'))) {
        await signOut(auth).catch(() => {});
        throw err;
      }
      throw mapFirebaseAuthError(err);
    } finally {
      activeAuthOperations = Math.max(0, activeAuthOperations - 1);
    }
  },

  registerCitizen: async (payload: {
    fullName: string;
    email: string;
    mobile: string;
    password: string;
    confirmPassword: string;
  }): Promise<{ user: AuthUser }> => {
    const fullName = payload.fullName.trim();
    const email = payload.email.trim().toLowerCase();
    const mobile = normalizeMobile(payload.mobile);

    if (fullName.length < 2 || fullName.length > 100) {
      throw new Error('Full name must be between 2 and 100 characters.');
    }
    if (!validateMobile(mobile)) {
      throw new Error('Please provide a valid 7 to 15 digit mobile number.');
    }
    if (payload.password.length < 6 || payload.password.length > 128) {
      throw new Error('Password must be between 6 and 128 characters.');
    }
    if (payload.password !== payload.confirmPassword) {
      throw new Error('Passwords do not match.');
    }

    activeAuthOperations += 1;
    try {
      let cred;
      try {
        cred = await createUserWithEmailAndPassword(auth, email, payload.password);
        await updateProfile(cred.user, { displayName: fullName }).catch(() => {});
      } catch (err) {
        throw mapFirebaseAuthError(err);
      }

      const profile = await ensureUserProfile(cred.user, { fullName, mobile });
      return {
        user: {
          id: cred.user.uid,
          fullName: profile.fullName,
          email: profile.email,
          mobile: profile.mobile,
          role: 'citizen',
          emailVerified: cred.user.emailVerified,
          createdAt: profile.createdAt,
        },
      };
    } finally {
      activeAuthOperations = Math.max(0, activeAuthOperations - 1);
    }
  },

  loginCitizen: async (payload: { email: string; password: string }): Promise<{ user: AuthUser }> => {
    const email = payload.email.trim().toLowerCase();
    if (!email || !payload.password) {
      throw new Error('Email and password are required.');
    }

    activeAuthOperations += 1;
    try {
      let cred;
      try {
        cred = await signInWithEmailAndPassword(auth, email, payload.password);
      } catch (err) {
        throw mapFirebaseAuthError(err);
      }

      const user = await resolveAuthUser(cred.user, 'citizen');
      return { user };
    } finally {
      activeAuthOperations = Math.max(0, activeAuthOperations - 1);
    }
  },

  forgotPassword: async (payload: { email: string }): Promise<{ message: string }> => {
    const email = payload.email.trim().toLowerCase();
    if (!email) {
      throw new ApiAuthError('Please enter your registered email address.', 'auth/invalid-email');
    }
    try {
      const continueUrl =
        typeof window !== 'undefined' ? window.location.origin : undefined;
      try {
        if (continueUrl) {
          await sendPasswordResetEmail(auth, email, {
            url: continueUrl,
            handleCodeInApp: false,
          });
        } else {
          await sendPasswordResetEmail(auth, email);
        }
      } catch (innerErr) {
        const innerCode =
          innerErr && typeof innerErr === 'object' && 'code' in innerErr
            ? String((innerErr as { code?: unknown }).code)
            : '';
        if (
          innerCode === 'auth/unauthorized-continue-uri' ||
          innerCode === 'auth/invalid-continue-uri'
        ) {
          await sendPasswordResetEmail(auth, email);
        } else {
          throw innerErr;
        }
      }

      return {
        message: `Password reset email sent to ${email}. Open the link from your inbox (or spam folder) to enter your New Password and Confirm Password.`,
      };
    } catch (err) {
      throw mapFirebaseAuthError(err);
    }
  },

  verifyResetCode: async (oobCode: string): Promise<{ email: string }> => {
    const cleaned = oobCode.trim();
    if (!cleaned) {
      throw new ApiAuthError('Reset code is missing or invalid.', 'auth/invalid-action-code');
    }
    try {
      const email = await verifyPasswordResetCode(auth, cleaned);
      return { email };
    } catch (err) {
      throw mapFirebaseAuthError(err);
    }
  },

  confirmResetPassword: async (payload: {
    oobCode: string;
    newPassword: string;
    confirmPassword: string;
  }): Promise<{ message: string }> => {
    const cleaned = payload.oobCode.trim();
    if (!cleaned) {
      throw new ApiAuthError('Reset code is missing or invalid.', 'auth/invalid-action-code');
    }
    if (payload.newPassword.length < 6 || payload.newPassword.length > 128) {
      throw new ApiAuthError(
        'New password must be between 6 and 128 characters.',
        'auth/weak-password'
      );
    }
    if (payload.newPassword !== payload.confirmPassword) {
      throw new ApiAuthError(
        'New Password and Confirm Password do not match.',
        'auth/password-mismatch'
      );
    }
    try {
      await confirmPasswordReset(auth, cleaned, payload.newPassword);
      return {
        message: 'Your new password has been saved. Please sign in below.',
      };
    } catch (err) {
      throw mapFirebaseAuthError(err);
    }
  },

  hasPasswordProvider: (): boolean => {
    const fbUser = auth.currentUser;
    if (!fbUser) return false;
    return fbUser.providerData.some((p) => p.providerId === 'password');
  },

  setOrChangePassword: async (payload: {
    currentPassword?: string;
    newPassword: string;
    confirmPassword: string;
  }): Promise<{ message: string }> => {
    const fbUser = auth.currentUser;
    if (!fbUser || !fbUser.email) {
      throw new ApiAuthError('Please sign in first to manage your password.', 'auth/user-not-found');
    }
    if (payload.newPassword.length < 6 || payload.newPassword.length > 128) {
      throw new ApiAuthError(
        'New password must be between 6 and 128 characters.',
        'auth/weak-password'
      );
    }
    if (payload.newPassword !== payload.confirmPassword) {
      throw new ApiAuthError(
        'New Password and Confirm Password do not match.',
        'auth/password-mismatch'
      );
    }

    const hasPassword = fbUser.providerData.some((p) => p.providerId === 'password');
    const hasGoogle = fbUser.providerData.some((p) => p.providerId === 'google.com');

    try {
      if (hasPassword) {
        if (payload.currentPassword) {
          const cred = EmailAuthProvider.credential(fbUser.email, payload.currentPassword);
          await reauthenticateWithCredential(fbUser, cred);
        }
        await updatePassword(fbUser, payload.newPassword);
        return { message: 'Your password has been updated successfully.' };
      }

      const emailCred = EmailAuthProvider.credential(fbUser.email, payload.newPassword);
      try {
        await linkWithCredential(fbUser, emailCred);
      } catch (linkErr) {
        const code =
          linkErr && typeof linkErr === 'object' && 'code' in linkErr
            ? String((linkErr as { code?: unknown }).code)
            : '';
        if (code === 'auth/requires-recent-login' && hasGoogle) {
          await reauthenticateWithPopup(fbUser, googleProvider);
          await linkWithCredential(fbUser, emailCred);
        } else {
          throw linkErr;
        }
      }
      return {
        message: 'Password saved! You can now sign in with Google or with your email and password.',
      };
    } catch (err) {
      throw mapFirebaseAuthError(err);
    }
  },

  loginAdmin: async (payload: { email: string; password: string }): Promise<{ user: AuthUser }> => {
    const email = payload.email.trim().toLowerCase();
    if (!email || !payload.password) {
      throw new Error('Administrator email and password are required.');
    }
    if (email !== BOOTSTRAPPED_ADMIN_EMAIL) {
      throw new ApiAuthError(
        `Access denied. Only ${BOOTSTRAPPED_ADMIN_EMAIL} is authorized for administrator login.`,
        'auth/unauthorized-admin'
      );
    }

    activeAuthOperations += 1;
    try {
      let cred;
      try {
        cred = await signInWithEmailAndPassword(auth, email, payload.password);
      } catch (err) {
        throw mapFirebaseAuthError(err);
      }

      try {
        const user = await resolveAuthUser(cred.user, 'admin');
        return { user };
      } catch (err) {
        await signOut(auth).catch(() => {});
        throw err;
      }
    } finally {
      activeAuthOperations = Math.max(0, activeAuthOperations - 1);
    }
  },

  logout: async () => {
    await signOut(auth);
    return { message: 'Logged out.' };
  },

  checkPoleDuplicate: async (poleNumber: string): Promise<PoleDuplicateInfo> => {
    if (!auth.currentUser || poleNumber.trim().length < 1) {
      return {
        exists: false,
        activeCount: 0,
        latestComplaintId: null,
        latestStatus: null,
        latestUpdatedAt: null,
      };
    }

    const poleKey = normalizePoleKey(poleNumber);
    try {
      const snap = await getDoc(doc(db, 'poleIndex', poleKey));
      if (!snap.exists()) {
        return {
          exists: false,
          activeCount: 0,
          latestComplaintId: null,
          latestStatus: null,
          latestUpdatedAt: null,
        };
      }
      const data = snap.data();
      const activeCount = Number(data.activeCount ?? 0);
      return {
        exists: activeCount > 0,
        activeCount,
        latestComplaintId: data.latestComplaintId ? String(data.latestComplaintId) : null,
        latestStatus: (data.latestStatus as ComplaintStatus) || null,
        latestUpdatedAt: data.updatedAt ? toIsoString(data.updatedAt) : null,
      };
    } catch {
      return {
        exists: false,
        activeCount: 0,
        latestComplaintId: null,
        latestStatus: null,
        latestUpdatedAt: null,
      };
    }
  },

  submitComplaint: async (payload: {
    mobile: string;
    poleNumber: string;
    location: string;
    category: string;
    description: string;
    imageData?: string | null;
    latitude?: number | null;
    longitude?: number | null;
  }): Promise<{ complaint: ComplaintRecord }> => {
    const fbUser = auth.currentUser;
    if (!fbUser) {
      throw new Error('Please sign in to submit a complaint.');
    }

    const cleanedMobile = normalizeMobile(payload.mobile);
    const poleNumber = payload.poleNumber.trim().toUpperCase();
    const location = payload.location.trim();
    const category = payload.category.trim();
    const description = payload.description.trim();
    const latVal = payload.latitude ?? null;
    const lngVal = payload.longitude ?? null;

    if (!validateMobile(cleanedMobile)) {
      throw new Error('Please provide a valid 7 to 15 digit mobile number.');
    }
    if (poleNumber.length < 1 || poleNumber.length > 40) {
      throw new Error('Streetlight pole number must be 1 to 40 characters.');
    }
    if (location.length < 2 || location.length > 200) {
      throw new Error('Location / area name must be 2 to 200 characters.');
    }
    if (!COMPLAINT_CATEGORIES.includes(category as ComplaintCategory)) {
      throw new Error('Please select a valid complaint category.');
    }
    if (description.length < 3 || description.length > 1500) {
      throw new Error('Problem description must be between 3 and 1500 characters.');
    }
    if (latVal !== null && (!Number.isFinite(latVal) || latVal < -90 || latVal > 90)) {
      throw new Error('Latitude must be between -90 and 90.');
    }
    if (lngVal !== null && (!Number.isFinite(lngVal) || lngVal < -180 || lngVal > 180)) {
      throw new Error('Longitude must be between -180 and 180.');
    }

    let photoDataUrl: string | null = null;
    if (payload.imageData && typeof payload.imageData === 'string') {
      if (payload.imageData.length > 440_000) {
        throw new Error('Image is too large after compression. Please choose a smaller photo.');
      }
      photoDataUrl = payload.imageData;
    }

    const profile = await ensureUserProfile(fbUser, { mobile: cleanedMobile });
    const { priority, slaHours } = classifyFaultPriority(
      category as ComplaintCategory,
      location,
      description
    );

    const complaintId = generateComplaintId();
    const poleKey = normalizePoleKey(poleNumber);

    const statsRef = doc(db, 'publicStats', 'summary');
    const poleRef = doc(db, 'poleIndex', poleKey);

    let statsSnap;
    let poleSnap;
    try {
      [statsSnap, poleSnap] = await Promise.all([getDoc(statsRef), getDoc(poleRef)]);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, 'publicStats/summary');
    }

    const batch = writeBatch(db);
    const complaintRef = doc(db, 'complaints', complaintId);

    batch.set(complaintRef, {
      complaintId,
      userId: fbUser.uid,
      userName: profile.fullName.slice(0, 100),
      email: profile.email.slice(0, 160),
      mobile: cleanedMobile.slice(0, 20),
      poleNumber,
      location,
      category,
      description,
      hasPhoto: Boolean(photoDataUrl),
      ...(latVal !== null ? { latitude: latVal } : {}),
      ...(lngVal !== null ? { longitude: lngVal } : {}),
      priority,
      slaHours,
      status: 'PENDING',
      adminRemarks: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (photoDataUrl) {
      const attachRef = doc(db, 'complaints', complaintId, 'attachments', 'photo');
      batch.set(attachRef, {
        userId: fbUser.uid,
        dataUrl: photoDataUrl,
        createdAt: serverTimestamp(),
      });
    }

    if (statsSnap && statsSnap.exists()) {
      const s = statsSnap.data();
      batch.update(statsRef, {
        total: Number(s.total ?? 0) + 1,
        pending: Number(s.pending ?? 0) + 1,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(statsRef, {
        total: 1,
        pending: 1,
        inProgress: 0,
        resolved: 0,
        totalResolutionHours: 0,
        resolvedCount: 0,
        updatedAt: serverTimestamp(),
      });
    }

    if (poleSnap && poleSnap.exists()) {
      const p = poleSnap.data();
      batch.update(poleRef, {
        poleNumber,
        activeCount: Number(p.activeCount ?? 0) + 1,
        latestComplaintId: complaintId,
        latestStatus: 'PENDING',
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(poleRef, {
        poleNumber,
        activeCount: 1,
        latestComplaintId: complaintId,
        latestStatus: 'PENDING',
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `complaints/${complaintId}`);
    }

    const nowIso = new Date().toISOString();
    return {
      complaint: {
        id: complaintId,
        complaintId,
        userId: fbUser.uid,
        userName: profile.fullName,
        email: profile.email,
        mobile: cleanedMobile,
        poleNumber,
        location,
        category: category as ComplaintCategory,
        description,
        hasPhoto: Boolean(photoDataUrl),
        imageUrl: photoDataUrl,
        latitude: latVal,
        longitude: lngVal,
        priority,
        slaHours,
        status: 'PENDING',
        adminRemarks: '',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    };
  },

  getComplaintPhoto: async (complaintId: string): Promise<string | null> => {
    const path = `complaints/${complaintId}/attachments/photo`;
    try {
      const snap = await getDoc(doc(db, 'complaints', complaintId, 'attachments', 'photo'));
      if (!snap.exists()) return null;
      const dataUrl = snap.data().dataUrl;
      return typeof dataUrl === 'string' ? dataUrl : null;
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, path);
    }
  },

  getMyComplaints: async (params?: { status?: string; search?: string }) => {
    const uid = auth.currentUser?.uid;
    if (!uid) {
      return {
        complaints: [] as ComplaintRecord[],
        summary: { total: 0, pending: 0, inProgress: 0, resolved: 0 },
      };
    }

    const path = 'complaints';
    let snap;
    try {
      snap = await getDocs(
        query(collection(db, path), where('userId', '==', uid), limit(100))
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }

    const allOwn = snap.docs
      .map((d) => mapFirestoreComplaint(d.id, d.data()))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const summary: StatsSummary = {
      total: allOwn.length,
      pending: allOwn.filter((r) => r.status === 'PENDING').length,
      inProgress: allOwn.filter((r) => r.status === 'IN PROGRESS').length,
      resolved: allOwn.filter((r) => r.status === 'RESOLVED').length,
    };

    let filtered = allOwn;
    if (params?.status) {
      const targetStatus = params.status.trim().toUpperCase();
      filtered = filtered.filter((r) => r.status === targetStatus);
    }
    if (params?.search) {
      const term = params.search.trim().toUpperCase();
      filtered = filtered.filter(
        (r) =>
          r.complaintId.toUpperCase().includes(term) ||
          r.poleNumber.toUpperCase().includes(term) ||
          r.location.toUpperCase().includes(term)
      );
    }

    return {
      complaints: filtered,
      summary,
    };
  },

  trackMyComplaint: async (searchQuery: string): Promise<{
    lookupStatus: TrackComplaintLookupStatus;
    complaints: ComplaintRecord[];
  }> => {
    const uid = auth.currentUser?.uid;
    if (!uid) {
      throw new Error('Authentication required.');
    }
    const qNorm = searchQuery.trim().toUpperCase();
    if (!qNorm) {
      throw new Error('Please enter your Complaint ID.');
    }

    const path = 'complaints';
    let snap;
    try {
      snap = await getDocs(
        query(collection(db, path), where('userId', '==', uid), limit(100))
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }

    const matched = snap.docs
      .map((d) => mapFirestoreComplaint(d.id, d.data()))
      .filter(
        (c) =>
          c.complaintId.toUpperCase() === qNorm ||
          c.poleNumber.toUpperCase() === qNorm
      )
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    if (matched.length > 0) {
      const withPhotos = await Promise.all(
        matched.map(async (c) => {
          if (!c.hasPhoto) return c;
          const photo = await api.getComplaintPhoto(c.complaintId).catch(() => null);
          return { ...c, imageUrl: photo };
        })
      );

      return { lookupStatus: 'found', complaints: withPhotos };
    }

    // Check if the entered Complaint ID was deleted by the administrator
    if (/^[A-Z0-9_-]{3,40}$/.test(qNorm)) {
      try {
        const deletedSnap = await getDoc(doc(db, 'deletedComplaints', qNorm));
        if (deletedSnap.exists() && deletedSnap.data()?.status === 'DELETED') {
          return { lookupStatus: 'deleted', complaints: [] };
        }
      } catch {
        // Ignore and fall back to checking the citizen's own notifications
      }

      try {
        const notifSnap = await getDocs(
          query(collection(db, 'notifications'), where('userId', '==', uid), limit(100))
        );
        const wasDeleted = notifSnap.docs.some((d) => {
          const data = d.data();
          return (
            String(data.complaintId || '').trim().toUpperCase() === qNorm &&
            data.deletionStatus === 'DELETED'
          );
        });
        if (wasDeleted) {
          return { lookupStatus: 'deleted', complaints: [] };
        }
      } catch {
        // Non-fatal fallback
      }
    }

    return { lookupStatus: 'not_found', complaints: [] };
  },

  getAdminComplaints: async (params?: {
    status?: string;
    category?: string;
    priority?: string;
    search?: string;
  }) => {
    const path = 'complaints';
    let snap;
    try {
      snap = await getDocs(
        query(collection(db, path), orderBy('createdAt', 'desc'), limit(200))
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }

    const allRows = snap.docs.map((d) => mapFirestoreComplaint(d.id, d.data()));

    // Keep publicStats/summary synced whenever admin inspects
    void syncPublicStatsFromComplaints(allRows).catch(() => {});

    const countsByCategory = new Map<string, number>();
    let resolvedHoursSum = 0;
    let resolvedWithDuration = 0;

    for (const c of allRows) {
      countsByCategory.set(c.category, (countsByCategory.get(c.category) ?? 0) + 1);
      if (c.status === 'RESOLVED') {
        const hrs = (new Date(c.updatedAt).getTime() - new Date(c.createdAt).getTime()) / (1000 * 3600);
        if (Number.isFinite(hrs) && hrs >= 0) {
          resolvedHoursSum += hrs;
          resolvedWithDuration += 1;
        }
      }
    }

    const total = allRows.length;
    const pending = allRows.filter((c) => c.status === 'PENDING').length;
    const inProgress = allRows.filter((c) => c.status === 'IN PROGRESS').length;
    const resolved = allRows.filter((c) => c.status === 'RESOLVED').length;

    const summary: StatsSummary = {
      total,
      pending,
      inProgress,
      resolved,
      resolutionRate: total > 0 ? Math.round((resolved / total) * 100) : 0,
      avgResolutionHours:
        resolvedWithDuration > 0
          ? Math.max(0.1, Math.round((resolvedHoursSum / resolvedWithDuration) * 10) / 10)
          : null,
    };

    const priorityRank: Record<ComplaintPriority, number> = {
      HIGH: 1,
      MEDIUM: 2,
      STANDARD: 3,
    };

    let filtered = allRows;
    if (params?.status) {
      const target = params.status.trim().toUpperCase();
      filtered = filtered.filter((c) => c.status === target);
    }
    if (params?.category) {
      const target = params.category.trim();
      filtered = filtered.filter((c) => c.category === target);
    }
    if (params?.priority) {
      const target = params.priority.trim().toUpperCase();
      filtered = filtered.filter((c) => c.priority === target);
    }
    if (params?.search) {
      const term = params.search.trim().toUpperCase();
      filtered = filtered.filter(
        (c) =>
          c.complaintId.toUpperCase().includes(term) ||
          c.poleNumber.toUpperCase().includes(term) ||
          c.location.toUpperCase().includes(term) ||
          c.userName.toUpperCase().includes(term)
      );
    }

    filtered = [...filtered].sort((a, b) => {
      const pDiff = priorityRank[a.priority] - priorityRank[b.priority];
      if (pDiff !== 0) return pDiff;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    const categoryBreakdown = Array.from(countsByCategory.entries()).map(([category, count]) => ({
      category,
      count,
    }));

    return {
      complaints: filtered,
      summary,
      categoryBreakdown,
    };
  },

  updateAdminComplaint: async (
    complaintId: string,
    payload: { status: ComplaintStatus; priority?: ComplaintPriority; adminRemarks: string }
  ): Promise<{ complaint: ComplaintRecord }> => {
    const path = `complaints/${complaintId}`;
    const docRef = doc(db, 'complaints', complaintId);

    let existingSnap;
    try {
      existingSnap = await getDoc(docRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, path);
    }

    if (!existingSnap || !existingSnap.exists()) {
      throw new Error('Complaint not found.');
    }

    const existingData = existingSnap.data();
    const nextPriority = payload.priority || (existingData.priority as ComplaintPriority) || 'MEDIUM';
    const nextSla = nextPriority === 'HIGH' ? 12 : nextPriority === 'MEDIUM' ? 24 : 48;
    const remarks = payload.adminRemarks.trim().slice(0, 1000);

    try {
      await updateDoc(docRef, {
        status: payload.status,
        priority: nextPriority,
        slaHours: nextSla,
        adminRemarks: remarks,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }

    const updatedSnap = await getDoc(docRef);
    const poleNumber = String(existingData.poleNumber || '');
    if (poleNumber) {
      await syncPoleIndexForPole(poleNumber).catch(() => {});
    }

    const allSnap = await getDocs(query(collection(db, 'complaints'), limit(200)));
    await syncPublicStatsFromComplaints(
      allSnap.docs.map((d) => mapFirestoreComplaint(d.id, d.data()))
    ).catch(() => {});

    const imageUrl = existingData.hasPhoto
      ? await api.getComplaintPhoto(complaintId).catch(() => null)
      : null;

    return {
      complaint: mapFirestoreComplaint(complaintId, updatedSnap.data() ?? existingData, imageUrl),
    };
  },

  deleteAdminComplaint: async (
    complaintId: string,
    reason?: string
  ): Promise<{
    message: string;
    notification: NotificationRecord;
    historyRecord: DeletionHistoryRecord;
  }> => {
    const path = `complaints/${complaintId}`;
    const docRef = doc(db, 'complaints', complaintId);

    let existingSnap;
    try {
      existingSnap = await getDoc(docRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, path);
    }

    if (!existingSnap || !existingSnap.exists()) {
      throw new Error('Complaint not found.');
    }

    const existingData = existingSnap.data();
    const targetUserId = String(existingData.userId || '').trim();
    const poleNumber = String(existingData.poleNumber || 'UNKNOWN').trim().slice(0, 40) || 'UNKNOWN';
    const location = String(existingData.location || 'Location not specified').trim().slice(0, 200) || 'Location not specified';
    const cleanedReason = (reason ?? '').trim().slice(0, 500);
    const adminEmail = (auth.currentUser?.email || BOOTSTRAPPED_ADMIN_EMAIL).trim().toLowerCase().slice(0, 160);

    const suffixBytes = new Uint32Array(1);
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      crypto.getRandomValues(suffixBytes);
    } else {
      suffixBytes[0] = Math.floor(Math.random() * 1_000_000);
    }
    const suffix = `${Date.now().toString(36)}-${String(suffixBytes[0] % 10_000).padStart(4, '0')}`;
    const notificationId = `NTF-${complaintId}-${suffix}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
    const historyId = `DEL-${complaintId}-${suffix}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);

    const notificationMessage = cleanedReason
      ? `Your streetlight complaint (${complaintId}) for pole ${poleNumber} at ${location} has been deleted by the administrator. Reason: ${cleanedReason}`
      : `Your streetlight complaint (${complaintId}) for pole ${poleNumber} at ${location} has been deleted by the administrator.`;
    const safeMessage = notificationMessage.slice(0, 600);
    const resubmitInstructions =
      'If this streetlight fault still exists, please submit a new complaint from the Report Fault page with updated details.';

    const batch = writeBatch(db);

    if (existingData.hasPhoto) {
      batch.delete(doc(db, 'complaints', complaintId, 'attachments', 'photo'));
    }
    batch.delete(docRef);

    const notificationRef = doc(db, 'notifications', notificationId);
    batch.set(notificationRef, {
      notificationId,
      userId: targetUserId,
      complaintId,
      poleNumber,
      location,
      deletionStatus: 'DELETED',
      deletionReason: cleanedReason,
      message: safeMessage,
      resubmitInstructions,
      isRead: false,
      createdAt: serverTimestamp(),
    });

    const historyRef = doc(db, 'deletionHistory', historyId);
    const safeCategory = COMPLAINT_CATEGORIES.includes(existingData.category as ComplaintCategory)
      ? (existingData.category as ComplaintCategory)
      : 'Other';
    const safePriority: ComplaintPriority =
      existingData.priority === 'HIGH' || existingData.priority === 'STANDARD'
        ? existingData.priority
        : 'MEDIUM';
    const safeStatus: ComplaintStatus =
      existingData.status === 'IN PROGRESS' || existingData.status === 'RESOLVED'
        ? existingData.status
        : 'PENDING';

    batch.set(historyRef, {
      historyId,
      complaintId,
      userId: targetUserId,
      userName: String(existingData.userName || 'Citizen User').slice(0, 100) || 'Citizen User',
      email: String(existingData.email || 'unknown@example.com').slice(0, 160) || 'unknown@example.com',
      mobile: String(existingData.mobile || '').slice(0, 20),
      poleNumber,
      location,
      category: safeCategory,
      description: String(existingData.description || 'No description').slice(0, 1500) || 'No description',
      priority: safePriority,
      previousStatus: safeStatus,
      deletionReason: cleanedReason,
      deletedBy: adminEmail,
      deletedAt: serverTimestamp(),
    });

    const deletedMarkerRef = doc(db, 'deletedComplaints', complaintId);
    batch.set(deletedMarkerRef, {
      complaintId,
      status: 'DELETED',
      deletedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }

    if (poleNumber) {
      await syncPoleIndexForPole(poleNumber).catch(() => {});
    }

    const allSnap = await getDocs(query(collection(db, 'complaints'), limit(200)));
    await syncPublicStatsFromComplaints(
      allSnap.docs.map((d) => mapFirestoreComplaint(d.id, d.data()))
    ).catch(() => {});

    const nowIso = new Date().toISOString();
    return {
      message: `Complaint ${complaintId} deleted and citizen notified.`,
      notification: {
        id: notificationId,
        notificationId,
        userId: targetUserId,
        complaintId,
        poleNumber,
        location,
        deletionStatus: 'DELETED',
        deletionReason: cleanedReason,
        message: safeMessage,
        resubmitInstructions,
        isRead: false,
        createdAt: nowIso,
      },
      historyRecord: {
        id: historyId,
        historyId,
        complaintId,
        userId: targetUserId,
        userName: String(existingData.userName || 'Citizen User'),
        email: String(existingData.email || ''),
        mobile: String(existingData.mobile || ''),
        poleNumber,
        location,
        category: safeCategory,
        description: String(existingData.description || ''),
        priority: safePriority,
        previousStatus: safeStatus,
        deletionReason: cleanedReason,
        deletedBy: adminEmail,
        deletedAt: nowIso,
      },
    };
  },

  getMyNotifications: async (): Promise<{
    notifications: NotificationRecord[];
    unreadCount: number;
  }> => {
    const uid = auth.currentUser?.uid;
    if (!uid) {
      return { notifications: [], unreadCount: 0 };
    }

    const path = 'notifications';
    let snap;
    try {
      snap = await getDocs(
        query(collection(db, path), where('userId', '==', uid), limit(100))
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }

    const notifications = snap.docs
      .map((d) => mapFirestoreNotification(d.id, d.data()))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const unreadCount = notifications.filter((n) => !n.isRead).length;
    return { notifications, unreadCount };
  },

  markNotificationRead: async (notificationId: string): Promise<void> => {
    const path = `notifications/${notificationId}`;
    try {
      await updateDoc(doc(db, 'notifications', notificationId), {
        isRead: true,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  markAllNotificationsRead: async (notificationIds: string[]): Promise<void> => {
    const ids = notificationIds.slice(0, 100);
    if (ids.length === 0) return;

    const batch = writeBatch(db);
    for (const id of ids) {
      batch.update(doc(db, 'notifications', id), { isRead: true });
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'notifications');
    }
  },

  getAdminDeletionHistory: async (search?: string): Promise<{
    history: DeletionHistoryRecord[];
  }> => {
    const path = 'deletionHistory';
    let snap;
    try {
      snap = await getDocs(
        query(collection(db, path), orderBy('deletedAt', 'desc'), limit(200))
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }

    let history = snap.docs.map((d) => mapFirestoreDeletionHistory(d.id, d.data()));
    if (search && search.trim()) {
      const term = search.trim().toUpperCase();
      history = history.filter(
        (h) =>
          h.complaintId.toUpperCase().includes(term) ||
          h.poleNumber.toUpperCase().includes(term) ||
          h.location.toUpperCase().includes(term) ||
          h.userName.toUpperCase().includes(term) ||
          h.deletionReason.toUpperCase().includes(term)
      );
    }

    return { history };
  },
};

// made by alienGraphs | Firebase Web SDK initialization, Google Sign-In, and structured Firestore error helper
import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

// ===== SDK SINGLETONS =====
const app: FirebaseApp = initializeApp(firebaseConfig);
export const auth: Auth = getAuth(app);
export const db: Firestore = getFirestore(app, firebaseConfig.firestoreDatabaseId);

// ===== STRUCTURED FIRESTORE ERROR HANDLING =====
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: Array<{ providerId?: string | null; email?: string | null }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const u = auth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: u?.uid,
      email: u?.email,
      emailVerified: u?.emailVerified,
      isAnonymous: u?.isAnonymous,
      tenantId: u?.tenantId,
      providerInfo:
        u?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// ===== GOOGLE SIGN-IN HELPERS =====
export interface SignInOutcome {
  user: User | null;
  needsExternalBrowser: boolean;
  errorMessage: string | null;
}

export function getStandaloneBrowserUrl(): string {
  const url = new URL(window.location.href);
  if (url.hostname === '127.0.0.1') url.hostname = 'localhost';
  return url.toString();
}

export function isEmbeddedIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export async function signInWithGooglePopup(): Promise<SignInOutcome> {
  const currentUrl = new URL(window.location.href);
  if (currentUrl.hostname === '127.0.0.1') {
    currentUrl.hostname = 'localhost';
    window.location.replace(currentUrl.toString());
    return { user: null, needsExternalBrowser: false, errorMessage: null };
  }

  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    return { user: cred.user, needsExternalBrowser: false, errorMessage: null };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code ?? '';
    const popupFallbackCodes = new Set([
      'auth/popup-blocked',
      'auth/popup-closed-by-user',
      'auth/cancelled-popup-request',
      'auth/unauthorized-domain',
    ]);
    const needsExternal = isEmbeddedIframe() || popupFallbackCodes.has(code);
    const msg =
      code === 'auth/unauthorized-domain'
        ? 'Sign-in domain is propagating or unauthorized. Open in a full browser tab and retry.'
        : code === 'auth/popup-blocked'
          ? 'Sign-in popup was blocked. Tap "Open in Browser to Sign In" below.'
          : err instanceof Error
            ? err.message
            : 'Google Sign-In failed.';
    return { user: null, needsExternalBrowser: needsExternal, errorMessage: msg };
  }
}

export async function signOutGoogle(): Promise<void> {
  await signOut(auth);
}

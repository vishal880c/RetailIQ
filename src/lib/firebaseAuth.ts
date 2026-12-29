import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  type User as FirebaseUser,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
provider.addScope('https://www.googleapis.com/auth/userinfo.email');
provider.addScope('https://www.googleapis.com/auth/userinfo.profile');
provider.setCustomParameters({ prompt: 'select_account' });

// Strictly in-memory OAuth access token cache (never stored in localStorage/sessionStorage)
let cachedAccessToken: string | null = null;

export function getGoogleAccessToken(): string | null {
  return cachedAccessToken;
}

export function subscribeGoogleAuthState(
  onSignOut: () => void
): () => void {
  return onAuthStateChanged(auth, (user: FirebaseUser | null) => {
    if (!user) {
      cachedAccessToken = null;
      onSignOut();
    }
  });
}

export async function signInWithGooglePopup(): Promise<{
  accessToken: string;
  idToken: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}> {
  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error('Could not obtain a Google sign-in token. Please try again.');
  }
  const idToken = await result.user.getIdToken();
  cachedAccessToken = credential.accessToken;
  return {
    accessToken: credential.accessToken,
    idToken,
    email: result.user.email,
    displayName: result.user.displayName,
    photoURL: result.user.photoURL,
  };
}

let clerkSignOutHandler: (() => Promise<void>) | null = null;

export function registerClerkSignOut(fn: (() => Promise<void>) | null): void {
  clerkSignOutHandler = fn;
}

export async function signOutGoogle(): Promise<void> {
  cachedAccessToken = null;
  if (clerkSignOutHandler) {
    try {
      await clerkSignOutHandler();
    } catch {
      // Ignore Clerk sign-out errors if user was not signed in via Clerk
    }
  }
  try {
    await firebaseSignOut(auth);
  } catch {
    // Ignore if user only signed in via local email/password
  }
}

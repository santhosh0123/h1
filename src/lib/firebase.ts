import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

const ALLOWED_IMAGE_MIME_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/gif': 'gif',
};

const MAX_RAW_UPLOAD_BYTES = 20 * 1024 * 1024;
const MAX_STORED_IMAGE_BYTES = 660 * 1024;
const MAX_STORED_BASE64_LENGTH = 920000;

function uint8ArrayToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function loadHtmlImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode the selected image file.'));
    };
    img.src = objectUrl;
  });
}

function canvasToBlobAsync(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

async function prepareOptimizedMediaPayload(file: File): Promise<{
  contentType: string;
  dataBase64: string;
  byteSize: number;
}> {
  const normalizedMime = file.type.toLowerCase();
  if (!(normalizedMime in ALLOWED_IMAGE_MIME_TYPES)) {
    throw new Error('Please choose a valid raster image file (JPG, PNG, WebP, AVIF, or GIF).');
  }

  if (file.size <= 0 || file.size > MAX_RAW_UPLOAD_BYTES) {
    throw new Error('Image file must be non-empty and 20 MB or smaller.');
  }

  if (normalizedMime === 'image/gif') {
    if (file.size > MAX_STORED_IMAGE_BYTES) {
      throw new Error('Animated GIF files must be 660 KB or smaller.');
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const dataBase64 = uint8ArrayToBase64(bytes);
    return {
      contentType: 'image/gif',
      dataBase64,
      byteSize: bytes.byteLength,
    };
  }

  if (file.size <= MAX_STORED_IMAGE_BYTES) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const dataBase64 = uint8ArrayToBase64(bytes);
    if (dataBase64.length <= MAX_STORED_BASE64_LENGTH) {
      return {
        contentType: normalizedMime,
        dataBase64,
        byteSize: bytes.byteLength,
      };
    }
  }

  const img = await loadHtmlImageFromFile(file);
  const srcWidth = img.naturalWidth || img.width || 1200;
  const srcHeight = img.naturalHeight || img.height || 1600;
  const maxDimSteps = [2000, 1600, 1280, 1024, 820];
  const qualitySteps = [0.9, 0.82, 0.72, 0.62, 0.5];
  const outputMimes = ['image/webp', 'image/jpeg'];

  for (const maxEdge of maxDimSteps) {
    const scale = Math.min(1, maxEdge / Math.max(srcWidth, srcHeight));
    const targetWidth = Math.max(1, Math.round(srcWidth * scale));
    const targetHeight = Math.max(1, Math.round(srcHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser canvas is unavailable for image optimization.');
    }
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    for (const mime of outputMimes) {
      for (const quality of qualitySteps) {
        const blob = await canvasToBlobAsync(canvas, mime, quality);
        if (!blob) continue;
        const resolvedMime = blob.type.toLowerCase();
        if (!(resolvedMime in ALLOWED_IMAGE_MIME_TYPES)) continue;
        if (blob.size <= MAX_STORED_IMAGE_BYTES) {
          const bytes = new Uint8Array(await blob.arrayBuffer());
          const dataBase64 = uint8ArrayToBase64(bytes);
          if (dataBase64.length <= MAX_STORED_BASE64_LENGTH) {
            return {
              contentType: resolvedMime,
              dataBase64,
              byteSize: bytes.byteLength,
            };
          }
        }
      }
    }
  }

  throw new Error(
    'Image remains too large after optimization. Please choose a smaller image file.'
  );
}

export async function uploadBookCoverImage(file: File): Promise<string> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) {
    throw new Error('Please sign in with a verified Admin account before uploading images.');
  }

  const { contentType, dataBase64, byteSize } = await prepareOptimizedMediaPayload(file);
  const ext = ALLOWED_IMAGE_MIME_TYPES[contentType] || 'webp';
  const baseStem =
    file.name
      .replace(/\.[^.]+$/, '')
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'media';
  const cleanFileName = `${baseStem}.${ext}`.slice(0, 120);
  const mediaId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${baseStem}`
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 96);

  try {
    await setDoc(doc(db, 'media', mediaId), {
      contentType,
      dataBase64,
      fileName: cleanFileName,
      byteSize,
      uploadedBy: currentUser.uid,
      createdAt: serverTimestamp(),
    });
    return `/media/${mediaId}`;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `media/${mediaId}`);
  }
}

export const BOOTSTRAPPED_ADMIN_EMAIL = 'kevin.santhosh@gmail.com';
export const BOOTSTRAPPED_ADMIN_EMAILS = [
  'kevin.santhosh@gmail.com',
  'thomas.santhosh@gmail.com',
] as const;

export function isBootstrappedAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return (BOOTSTRAPPED_ADMIN_EMAILS as readonly string[]).includes(email.toLowerCase());
}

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
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (typeof window !== 'undefined') {
  void testConnection();
}

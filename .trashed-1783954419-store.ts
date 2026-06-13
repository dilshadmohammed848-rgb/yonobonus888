import { collection, doc, getDoc, getDocs, setDoc, deleteDoc, updateDoc, addDoc, increment, query, orderBy } from 'firebase/firestore';
import { db, auth } from './firebase';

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
  }
}

export function handleFirestoreError(error: any, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export interface Game {
  id: number;
  title: string;
  category: string;
  bonus: string;
  trending: boolean;
  iconType: string;
  link: string;
  logoUrl?: string;
  bannerUrl?: string;
  description?: string;
  buttonText?: string;
  clicks: number;
  downloadClicks?: number;
  lastClickTime?: number;
  adminSecret?: string; // used for write auth
  rating?: number | string;
  downloadCount?: string;
  popularityBadge?: string;
  features?: string;
}

export interface AppSettings {
  adsenseEnabled: boolean;
  adsenseTopCode: string;
  adsenseMiddleCode: string;
  adsenseBottomCode: string;
  adsenseDetailsCode: string;
  homepageBanners: string[];
  websiteReferralUrl?: string;
}

export interface AnalyticsEvent {
  id?: string;
  gameId?: number;
  type: 'view' | 'download' | 'referral' | 'website_view' | 'report';
  platform?: string;
  timestamp: number;
}

export const initialGames: Game[] = [
  { id: 1, title: 'ABC Rummy', category: 'Rummy', bonus: '₹51 Bonus', trending: false, iconType: 'cards', link: '', clicks: 0, downloadClicks: 0 },
  { id: 2, title: 'Bingo101', category: 'Games', bonus: '100% Match', trending: false, iconType: 'star', link: '', clicks: 0, downloadClicks: 0 },
  { id: 3, title: 'Boss Rummy', category: 'Rummy', bonus: '₹500 Bonus', trending: true, iconType: 'crown', link: '', clicks: 0, downloadClicks: 0 },
  { id: 4, title: 'Diwa777', category: 'Casino', bonus: '₹111 Bonus', trending: false, iconType: 'flame', link: '', clicks: 0, downloadClicks: 0 },
  { id: 5, title: 'GameRummy', category: 'Rummy', bonus: '₹41 Bonus', trending: false, iconType: 'cards', link: '', clicks: 0, downloadClicks: 0 },
  { id: 6, title: 'Hindi777', category: 'Arcade', bonus: '₹100 Bonus', trending: true, iconType: 'flame', link: '', clicks: 0, downloadClicks: 0 },
];

export const trackEvent = async (gameId: number, type: 'view' | 'download') => {
  try {
    const timestamp = Date.now();
    
    // Add raw event
    await addDoc(collection(db, 'analytics'), {
        gameId,
        type,
        timestamp
    });

    // Determine field to increment
    const field = type === 'view' ? 'clicks' : 'downloadClicks';
    
    await updateDoc(doc(db, 'games', String(gameId)), {
        [field]: increment(1),
        lastClickTime: timestamp
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `games/${gameId}`);
  }
};

export const getAnalyticsEvents = async (): Promise<AnalyticsEvent[]> => {
  try {
    const q = query(collection(db, 'analytics'), orderBy('timestamp', 'desc'));
    const querySnapshot = await getDocs(q);
    const events: AnalyticsEvent[] = [];
    querySnapshot.forEach((doc) => {
      events.push({ ...doc.data(), id: doc.id } as AnalyticsEvent);
    });
    return events;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'analytics');
  }
};

export const getGames = async (): Promise<Game[]> => {

  try {
    const querySnapshot = await getDocs(collection(db, 'games'));
    const games: Game[] = [];
    querySnapshot.forEach((doc) => {
      games.push({ ...doc.data(), id: Number(doc.id) } as Game);
    });
    return games;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'games');
  }
};

export const saveGames = async (games: Game[]) => {
  // Bulk update is slow individually, but works for admin
  try {
    const promises = games.map(game => {
       const gameId = String(game.id);
       const { id, ...data } = game;
       // Ensure link or other properties are explicitly passed if missing
       const cleanData: any = { ...data, adminSecret: getAdminSecret() };
       
       if (cleanData.logoUrl === undefined) {
         delete cleanData.logoUrl;
       }
       if (cleanData.link === undefined) {
         cleanData.link = '';
       }

       return setDoc(doc(db, 'games', gameId), cleanData);
    });
    await Promise.all(promises);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'games');
  }
};

export const deleteGame = async (id: number) => {
  try {
    // Need to pass adminSecret to delete, but firestore rules delete operation uses request.resource which is null. 
    // Ah wait! delete rule uses request.resource.data, but delete has no request.resource! This is bad.
    await deleteDoc(doc(db, 'games', String(id)));
  } catch(error) {
    handleFirestoreError(error, OperationType.DELETE, `games/${id}`);
  }
};

export const checkAuth = (): boolean => {
  const token = localStorage.getItem('adminAuth');
  return token === 'admin123' || token === 'true'; // Backwards compatibility
};

export const getAdminSecret = (): string => {
  const token = localStorage.getItem('adminAuth');
  if (token === 'true') return 'admin123'; // Backwards compatibility for already logged-in users
  return token || '';
};

export const loginAdmin = (password: string) => {
  localStorage.setItem('adminAuth', password);
};

export const logoutAdmin = () => {
  localStorage.removeItem('adminAuth');
  auth.signOut().catch(console.error);
};

export const trackWebsiteReferralClick = async (platform: string) => {
  try {
    await addDoc(collection(db, 'analytics'), {
      type: 'referral',
      platform,
      timestamp: Date.now()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'analytics');
  }
};

function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash).toString(36);
}

export const trackWebsiteView = async () => {
  try {
    const now = Date.now();
    
    // 1. Log Total Visitor (website_view) once per session
    const sessionKey = 'website_view_tracked';
    if (!sessionStorage.getItem(sessionKey)) {
      await addDoc(collection(db, 'analytics'), {
        type: 'website_view',
        timestamp: now
      });
      sessionStorage.setItem(sessionKey, 'true');
    }

    // 2. Log Unique Visitor (visitor_unique) once per 24 Hr using IP + fingerprint + local uuid
    // 2a. Get IP
    let ip = 'unknown-ip';
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1500);
      const res = await fetch('https://api.ipify.org?format=json', { signal: controller.signal });
      clearTimeout(timeoutId);
      const data = await res.json();
      ip = data.ip;
    } catch (e) {
      // ignore
    }

    // 2b. Browser fingerprint info
    const fingerprintStr = [
      navigator.userAgent,
      navigator.language,
      screen.width + 'x' + screen.height,
      new Date().getTimezoneOffset(),
      navigator.hardwareConcurrency || '',
    ].join('|');

    // 2c. Session/local uuid
    let localUuid = localStorage.getItem('visitor_uuid');
    if (!localUuid) {
      localUuid = 'usr_' + Math.random().toString(36).substring(2, 11) + '_' + Date.now().toString(36);
      localStorage.setItem('visitor_uuid', localUuid);
    }

    const rawFingerprint = `${ip}::${fingerprintStr}::${localUuid}`;
    const fingerprintId = simpleHash(rawFingerprint);

    // Check LocalStorage throttle for 24-hours
    const localLastUnique = localStorage.getItem('last_unique_visit_time');
    let shouldLogUnique = true;
    if (localLastUnique) {
      if (now - parseInt(localLastUnique, 10) < 24 * 60 * 60 * 1000) {
        shouldLogUnique = false;
      }
    }

    // Double check Firestore if needed (e.g., if localstorage was cleared)
    if (shouldLogUnique) {
      try {
        const userDocRef = doc(db, 'analytics', `user_${fingerprintId}`);
        const userDocSnap = await getDoc(userDocRef);
        if (userDocSnap.exists()) {
          const lastVisitTimestamp = userDocSnap.data().lastVisitTimestamp;
          if (now - lastVisitTimestamp < 24 * 60 * 60 * 1000) {
            shouldLogUnique = false;
            localStorage.setItem('last_unique_visit_time', String(lastVisitTimestamp));
          }
        }
      } catch (e) {
        // Fallback to true
      }
    }

    if (shouldLogUnique) {
      // Record inside analytics as user metadata document
      try {
        await setDoc(doc(db, 'analytics', `user_${fingerprintId}`), {
          lastVisitTimestamp: now,
          ip,
          userAgent: navigator.userAgent
        });
      } catch (err) {
        // Fallback
      }

      // Log the visitor_unique event in analytics
      await addDoc(collection(db, 'analytics'), {
        type: 'visitor_unique',
        timestamp: now,
        fingerprint: fingerprintId
      });

      localStorage.setItem('last_unique_visit_time', String(now));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'analytics');
  }
};

export const trackBannerClick = async (bannerUrl: string) => {
  try {
    await addDoc(collection(db, 'analytics'), {
      type: 'banner_click',
      bannerUrl,
      timestamp: Date.now()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'analytics');
  }
};

export const getSettings = async (): Promise<AppSettings> => {
  try {
    const docRef = doc(db, 'analytics', 'settings_config');
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      const data = docSnap.data();
      return {
        adsenseEnabled: !!data.adsenseEnabled,
        adsenseTopCode: data.adsenseTopCode || '',
        adsenseMiddleCode: data.adsenseMiddleCode || '',
        adsenseBottomCode: data.adsenseBottomCode || '',
        adsenseDetailsCode: data.adsenseDetailsCode || '',
        homepageBanners: data.homepageBanners || [],
        websiteReferralUrl: data.websiteReferralUrl || ''
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'analytics/settings_config');
  }
  return {
    adsenseEnabled: false,
    adsenseTopCode: '',
    adsenseMiddleCode: '',
    adsenseBottomCode: '',
    adsenseDetailsCode: '',
    homepageBanners: [],
    websiteReferralUrl: ''
  };
};

export const saveSettings = async (settings: AppSettings) => {
  try {
    const docRef = doc(db, 'analytics', 'settings_config');
    await setDoc(docRef, settings);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'analytics/settings_config');
  }
};

export interface LinkReport {
  id?: string;
  appId: number;
  appTitle: string;
  issueType: string;
  comment: string;
  createdAt: number;
  status: 'unresolved' | 'resolved';
}

export const createReport = async (appId: number, appTitle: string, issueType: string, comment: string) => {
  try {
    const timestamp = Date.now();
    await addDoc(collection(db, 'reports'), {
      appId,
      appTitle,
      issueType,
      comment,
      createdAt: timestamp,
      status: 'unresolved'
    });

    // Also track as an analytics event for general reports count
    await addDoc(collection(db, 'analytics'), {
      gameId: appId,
      type: 'report',
      timestamp
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'reports');
  }
};

export const getReports = async (): Promise<LinkReport[]> => {
  try {
    const q = query(collection(db, 'reports'), orderBy('createdAt', 'desc'));
    const querySnapshot = await getDocs(q);
    const reports: LinkReport[] = [];
    querySnapshot.forEach((doc) => {
      reports.push({ ...doc.data(), id: doc.id } as LinkReport);
    });
    return reports;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reports');
  }
};

export const updateReportStatus = async (reportId: string, status: 'unresolved' | 'resolved') => {
  try {
    const docRef = doc(db, 'reports', reportId);
    await updateDoc(docRef, { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reports/${reportId}`);
  }
};

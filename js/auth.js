/**
 * auth.js
 * Sign-in for personalization (greeting, avatar, "continue where you
 * left off"). Progress itself is still stored locally per-device via
 * MnarahStorage regardless of who is signed in - Firebase Auth here is
 * only used to identify the user, not to gate or sync their data.
 *
 * Google sign-in is now powered by Firebase Authentication instead of
 * raw Google Identity Services. Firebase Auth wraps GIS for you, adds
 * persistent sessions (onAuthStateChanged fires automatically on page
 * load if the user is already signed in), and gives you a ready path
 * to add more providers or Firestore/Realtime Database later.
 *
 * Facebook sign-in has been removed. Guest mode is unchanged - it's a
 * purely local profile, no network call at all.
 *
 * ============================================================
 * SETUP REQUIRED
 * ============================================================
 * 1. Go to https://console.firebase.google.com -> create/open your
 *    project -> Project settings -> General -> "Your apps" -> add a Web
 *    app. Copy the config object it gives you into FIREBASE_CONFIG
 *    below.
 *
 * 2. In the Firebase console: Authentication -> Sign-in method ->
 *    enable "Google" as a sign-in provider.
 *
 * 3. In the Firebase console: Authentication -> Settings ->
 *    "Authorized domains" -> add the domain(s) you'll host this app
 *    on (localhost is included by default for local testing).
 *
 * That's it - you do NOT need to separately configure a Google OAuth
 * client ID; Firebase creates and manages that for you under the
 * hood once Google sign-in is enabled.
 * ============================================================
 */
const MnarahAuth = (() => {
  // Config comes from js/firebase-config.js (window.firebaseConfig).
  const config = window.firebaseConfig || {};

  const isConfigured = (id) => id && !String(id).startsWith('YOUR_');

  let firebaseReady = null;
  let googleProvider = null;
  let authInstance = null;
  let signInPromise = null;
  let authStateUnsubscribe = null;
  let authStateWatchPromise = null;
  let nativeAuthPlugin = null;
  const scriptLoads = new Map();

  function loadScript(src) {
    let url;
    try {
      url = new URL(src, window.location.href);
    } catch {
      return Promise.reject(new Error('Invalid Firebase script URL.'));
    }
    if (url.protocol !== 'https:' || url.hostname !== 'www.gstatic.com' ||
        !url.pathname.startsWith('/firebasejs/13.5.1/') ||
        !/^firebase-(app|auth|firestore)-compat\.js$/.test(url.pathname.split('/').pop())) {
      return Promise.reject(new Error('Refusing an untrusted Firebase script URL.'));
    }
    const scriptUrl = url.href;
    if (scriptLoads.has(scriptUrl)) return scriptLoads.get(scriptUrl);

    const promise = new Promise((resolve, reject) => {
      const existing = [...document.scripts].find((script) => script.src === scriptUrl);
      const script = existing || document.createElement('script');
      const scriptName = url.pathname.split('/').pop();
      const firebaseReadyForScript = scriptName === 'firebase-app-compat.js'
        ? typeof window.firebase?.initializeApp === 'function'
        : scriptName === 'firebase-auth-compat.js'
          ? typeof window.firebase?.auth === 'function'
          : typeof window.firebase?.firestore === 'function';
      if (script.dataset.mnarahLoaded === 'true' || (existing && firebaseReadyForScript)) {
        resolve();
        return;
      }
      const cleanup = () => {
        script.removeEventListener('load', onLoad);
        script.removeEventListener('error', onError);
      };
      const onLoad = () => {
        cleanup();
        script.dataset.mnarahLoaded = 'true';
        resolve();
      };
      const onError = () => {
        cleanup();
        if (!existing) script.remove();
        scriptLoads.delete(scriptUrl);
        reject(new Error(`Failed to load Firebase script: ${scriptUrl}`));
      };
      script.addEventListener('load', onLoad, { once: true });
      script.addEventListener('error', onError, { once: true });
      if (!existing) {
        script.src = scriptUrl;
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      }
    });
    scriptLoads.set(scriptUrl, promise);
    return promise;
  }

  function ensureFirebase() {
    if (firebaseReady) return firebaseReady;


    firebaseReady = loadScript('https://www.gstatic.com/firebasejs/13.5.1/firebase-app-compat.js')
      .then(() => {
        return loadScript('https://www.gstatic.com/firebasejs/13.5.1/firebase-auth-compat.js');
      })
      .then(() => {

        if (!isConfigured(config.apiKey) || !isConfigured(config.projectId)) {
          console.error('Firebase config is not properly configured!');
          throw new Error('Firebase config not configured properly');
        }

        if (!window.firebase.apps.length) {
          window.firebase.initializeApp(config);
        } else {
        }

        authInstance = window.firebase.auth();

        return authInstance.setPersistence(window.firebase.auth.Auth.Persistence.LOCAL);
      })
      .then(() => {
        googleProvider = new window.firebase.auth.GoogleAuthProvider();
        googleProvider.setCustomParameters({ prompt: 'select_account' });
        return window.firebase;
      })
      .catch((error) => {
        console.error('Firebase initialization error:', error);
        firebaseReady = null;
        throw error;
      });

    return firebaseReady;
  }

  function toProfile(firebaseUser) {
    if (!firebaseUser) return null;

    return {
      provider: 'google',
      uid: firebaseUser.uid,
      name: firebaseUser.displayName || firebaseUser.email || 'مستخدم',
      email: firebaseUser.email || '',
      avatar: firebaseUser.photoURL || '',
      loginAt: Date.now(),
      emailVerified: firebaseUser.emailVerified || false,
      metadata: firebaseUser.metadata || {}
    };
  }

  function isNativePlatform() {
    return !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' &&
      window.Capacitor.isNativePlatform());
  }

  function getNativeAuthPlugin() {
    if (!isNativePlatform()) return null;
    if (nativeAuthPlugin) return nativeAuthPlugin;
    if (window.Capacitor.Plugins?.FirebaseAuthentication) {
      nativeAuthPlugin = window.Capacitor.Plugins.FirebaseAuthentication;
    } else if (typeof window.Capacitor.registerPlugin === 'function') {
      nativeAuthPlugin = window.Capacitor.registerPlugin('FirebaseAuthentication');
    }
    return nativeAuthPlugin;
  }

  async function authenticateWithGoogle(firebase) {
    if (!isNativePlatform()) return authInstance.signInWithPopup(googleProvider);

    const nativeAuth = getNativeAuthPlugin();
    if (!nativeAuth || typeof nativeAuth.signInWithGoogle !== 'function') {
      throw new Error('native-auth-plugin-unavailable');
    }

    const nativeResult = await nativeAuth.signInWithGoogle();
    const oauthCredential = nativeResult && nativeResult.credential;
    if (!oauthCredential || (!oauthCredential.idToken && !oauthCredential.accessToken)) {
      throw new Error('native-google-credential-missing');
    }

    // Native Google sign-in authenticates the native Firebase SDK. Exchange
    // its OAuth credential with the Firebase JS SDK too, so Firestore sync and
    // the existing auth-state listener share the same authenticated user.
    const credential = firebase.auth.GoogleAuthProvider.credential(
      oauthCredential.idToken || null,
      oauthCredential.accessToken || null
    );
    return authInstance.signInWithCredential(credential);
  }

  function signInWithGoogle({ onSuccess, onError }) {

    if (signInPromise) {
      console.warn('A Google sign-in popup is already open');
      return signInPromise;
    }

    if (!isConfigured(config.apiKey) || !isConfigured(config.projectId)) {
      console.error('Firebase not configured properly');
      onError('firebase-not-configured');
      return;
    }

    signInPromise = ensureFirebase()
      .then((firebase) => authenticateWithGoogle(firebase))
      .then((result) => {
        const profile = toProfile(result.user);
        MnarahStorage.setUser(profile);
        onSuccess(profile);
      })
      .catch((err) => {
        console.error('Google sign-in error:', err);

        let errorMessage = 'حدث خطأ أثناء تسجيل الدخول';

        if (err.code === 'auth/popup-closed-by-user') {
          errorMessage = 'تم إغلاق نافذة تسجيل الدخول';
        } else if (err.code === 'auth/popup-blocked') {
          errorMessage = 'تم حظر النافذة المنبثقة، يرجى السماح بالنوافذ المنبثقة للموقع';
        } else if (err.code === 'auth/cancelled-popup-request') {
          errorMessage = 'تم إلغاء طلب تسجيل الدخول';
        } else if (err.code === 'auth/unauthorized-domain') {
          errorMessage = 'هذا النطاق غير مصرح به. يرجى إضافته في Firebase Console';
          console.error('Domain not authorized. Add it in Firebase Console -> Authentication -> Settings -> Authorized domains');
        } else if (err.code === 'auth/network-request-failed') {
          errorMessage = 'فشل الاتصال بالشبكة، يرجى التحقق من اتصالك بالإنترنت';
        } else if (err.code === 'auth/too-many-requests') {
          errorMessage = 'تم إرسال العديد من الطلبات، يرجى المحاولة لاحقاً';
        } else if (err.code === 'auth/user-disabled') {
          errorMessage = 'تم تعطيل هذا الحساب';
        } else if (err.code === 'auth/user-not-found') {
          errorMessage = 'لم يتم العثور على المستخدم';
        } else if (err.code === 'auth/wrong-password') {
          errorMessage = 'كلمة المرور غير صحيحة';
        }

        const provider = isNativePlatform() ? 'google-native-error:' : 'google-firebase-error:';
        onError(provider + (err?.code || err?.message || 'unknown'));
      })
      .finally(() => {
        signInPromise = null;
      });

    return signInPromise;
  }

  function watchAuthState({ onSignedIn, onSignedOut }) {

    if (!isConfigured(config.apiKey) || !isConfigured(config.projectId)) {
      console.warn('Firebase not configured, cannot watch auth state');
      return;
    }

    if (authStateUnsubscribe || authStateWatchPromise) {
      console.warn('Auth state listener is already registered');
      return authStateWatchPromise;
    }

    authStateWatchPromise = ensureFirebase()
      .then(() => {
        if (authStateUnsubscribe) return;

        authStateUnsubscribe = authInstance.onAuthStateChanged((firebaseUser) => {
          if (firebaseUser) {
            const profile = toProfile(firebaseUser);
            MnarahStorage.setUser(profile);
            onSignedIn?.(profile);
          } else {
            // FIX: this used to call clearAllData(), which wiped progress,
            // favorites and settings for guests and every signed-out user
            // on each page load. Only drop a stale Google profile.
            const stored = MnarahStorage.getUser();
            if (stored && stored.provider === 'google') MnarahStorage.clearUser();
            onSignedOut?.();
          }
        }, (error) => {
          console.error('Auth state watch error:', error);
        });
      })
      .catch((error) => {
        console.error('Failed to watch auth state:', error);
      })
      .finally(() => {
        authStateWatchPromise = null;
      });

    return authStateWatchPromise;
  }

  function continueAsGuest() {
    const existing = MnarahStorage.getUser();
    const user = (existing && existing.provider === 'guest') ? existing : {
      provider: 'guest',
      name: 'ضيف',
      email: '',
      avatar: '',
      loginAt: Date.now()
    };
    MnarahStorage.setUser(user);
    return user;
  }

  async function signOut() {
    let signOutError = null;
    try {
      const storedProfile = MnarahStorage.getUser();
      const nativeAuth = storedProfile && storedProfile.provider === 'google'
        ? getNativeAuthPlugin()
        : null;
      if (nativeAuth && typeof nativeAuth.signOut === 'function') {
        try {
          await nativeAuth.signOut();
        } catch (error) {
          signOutError = error;
        }
      }

      if (!authInstance && window.firebase?.apps?.length) {
        authInstance = window.firebase.auth();
      }
      if (authInstance) {
        try {
          await authInstance.signOut();
        } catch (error) {
          signOutError = signOutError || error;
        }
      }
    } finally {
      MnarahStorage.clearUser();
    }
    if (signOutError) {
      console.error('Error signing out from Firebase:', signOutError);
      throw signOutError;
    }
  }

  function getCurrentUser() {
    if (!authInstance) return null;
    const user = authInstance.currentUser;
    return user ? toProfile(user) : null;
  }

  return {
    signInWithGoogle,
    watchAuthState,
    continueAsGuest,
    signOut,
    getCurrentUser,
    isConfigured,
    ensureFirebase,
    loadScript,
    firebaseConfig: config
  };
})();


/**
 * Session and Token Management Utilities
 * Enforces daily fresh login: sessions expire when the calendar date changes.
 */

// Storage keys
export const TOKEN_KEY = "auth_token";
export const USER_KEY = "auth_user";
export const LOGIN_DATE_KEY = "auth_login_date";
export const LOGIN_TIME_KEY = "auth_login_time";

/**
 * Returns today's date string in YYYY-MM-DD format based on local client time.
 */
export const getTodayDateString = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

/**
 * Check if the active session was established today.
 * If logged in on a previous day or date is missing, session is considered expired.
 */
export const isSessionValidForToday = () => {
  if (typeof window === "undefined") return false;

  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) return false;

  const loginDate = localStorage.getItem(LOGIN_DATE_KEY);
  const today = getTodayDateString();

  return Boolean(loginDate && loginDate === today);
};

/**
 * Clear all authentication and session metadata from localStorage.
 */
export const removeToken = () => {
  if (typeof window !== "undefined") {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(LOGIN_DATE_KEY);
    localStorage.removeItem(LOGIN_TIME_KEY);
  }
};

/**
 * Get active token if and only if it is valid for today.
 * If the token belongs to a previous day, clears storage and returns null.
 */
export const getToken = () => {
  if (typeof window === "undefined") return null;

  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) return null;

  // Enforce daily fresh login requirement
  if (!isSessionValidForToday()) {
    removeToken();
    return null;
  }

  return token;
};

/**
 * Set token and stamp with today's calendar date and login timestamp.
 * Guarantees a fresh session tracking for today.
 */
export const setToken = (token) => {
  if (typeof window !== "undefined") {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(LOGIN_DATE_KEY, getTodayDateString());
    localStorage.setItem(LOGIN_TIME_KEY, String(Date.now()));
  }
};

/**
 * Retrieve the stored user object if session is valid for today.
 */
export const getStoredUser = () => {
  if (typeof window !== "undefined") {
    // If the token is no longer valid for today, do not return stale user
    if (!getToken()) return null;

    const userStr = localStorage.getItem(USER_KEY);
    if (userStr) {
      try {
        return JSON.parse(userStr);
      } catch {
        return null;
      }
    }
  }
  return null;
};

/**
 * Store the authenticated user profile object.
 */
export const setStoredUser = (user) => {
  if (typeof window !== "undefined") {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }
};

/**
 * Check if current user is authenticated with a valid session for today.
 */
export const isAuthenticated = () => {
  return !!getToken();
};

import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiFetch, setTokens, clearTokens } from "./api";

export interface AuthUser {
  id: string;
  email: string;
  createdAt: string;
}

interface AuthResponse {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
}

export async function register(
  email: string,
  password: string
): Promise<AuthUser> {
  const data = await apiFetch<AuthResponse>("/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, password }),
    skipAuth: true,
  });
  await setTokens(data.accessToken, data.refreshToken);
  await persistUser(data.user);
  return data.user;
}

export async function login(
  email: string,
  password: string
): Promise<AuthUser> {
  const data = await apiFetch<AuthResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
    skipAuth: true,
  });
  await setTokens(data.accessToken, data.refreshToken);
  await persistUser(data.user);
  return data.user;
}

export async function logout(): Promise<void> {
  const refreshToken = await AsyncStorage.getItem("ppl-refresh-token");
  try {
    await apiFetch("/auth/logout", {
      method: "POST",
      body: JSON.stringify({ refreshToken }),
    });
  } catch {
    // clear tokens regardless
  } finally {
    await clearTokens();
  }
}

export async function getMe(): Promise<AuthUser | null> {
  try {
    const data = await apiFetch<{ user: AuthUser }>("/auth/me");
    await persistUser(data.user);
    return data.user;
  } catch {
    return null;
  }
}

async function persistUser(user: AuthUser): Promise<void> {
  await AsyncStorage.setItem("ppl-user", JSON.stringify(user));
}

export async function getStoredUser(): Promise<AuthUser | null> {
  try {
    const raw = await AsyncStorage.getItem("ppl-user");
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export async function hasSession(): Promise<boolean> {
  const token = await AsyncStorage.getItem("ppl-access-token");
  return !!token;
}

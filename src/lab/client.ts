import { useEffect, useState } from "react";
import type { Session, Workspace } from "./types";

const previewKey = "implant-lab-preview-v1";
let previewToken = "";
let starting: Promise<string> | undefined;
function token() { try { return localStorage.getItem(previewKey) || previewToken; } catch { return previewToken; } }
export function activeRoom() { try { return sessionStorage.getItem("implant-lab-room") ?? ""; } catch { return ""; } }
export function switchRoom(id: string) { sessionStorage.setItem("implant-lab-room", id); window.location.assign("/"); }

export class RequestError extends Error {
  constructor(message: string, public status: number, public current?: Workspace) { super(message); }
}
export async function request<T>(path: string, body?: object, view?: string): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body) headers["Content-Type"] = "application/json";
  if (token()) headers["x-lab-preview"] = token();
  if (activeRoom()) headers["x-lab-room"] = activeRoom();
  if (view) headers["x-lab-view"] = view;
  let res: Response;
  try {
    res = await fetch(`/api${path}`, { method: body ? "POST" : "GET", body: body ? JSON.stringify(body) : undefined, headers, signal: AbortSignal.timeout(15_000) });
  } catch { throw new RequestError("연결을 확인하고 다시 시도해 주세요.", 0); }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new RequestError(data?.error ?? "연결을 확인하고 다시 시도해 주세요.", res.status, data?.current);
  return data as T;
}
export async function openSession(view: string) {
  const session = await request<Session | { preview: true }>("/session", undefined, view);
  if (!("preview" in session)) return session;
  starting ??= request<{ token: string }>("/preview", {}).then(r => {
    previewToken = r.token;
    try { localStorage.setItem(previewKey, r.token); } catch { /* use in-memory credential */ }
    return r.token;
  }).finally(() => { starting = undefined; });
  await starting;
  return request<Session>("/session", undefined, view);
}

export function useResource<T>(key: string, load: () => Promise<T>) {
  const [attempt, retry] = useState(0);
  const [result, set] = useState<{ key: string; data?: T; error?: string }>({ key: "" });
  const stamp = `${key}:${attempt}`;
  useEffect(() => {
    let live = true;
    void load().then(data => { if (live) set({ key: stamp, data }); }, err => { if (live) set({ key: stamp, error: (err as Error).message }); });
    return () => { live = false; };
    // The caller names the request identity with key; inline loader functions need not be stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stamp]);
  return { ...(result.key === stamp ? result : {}), retry: () => retry(n => n + 1) };
}

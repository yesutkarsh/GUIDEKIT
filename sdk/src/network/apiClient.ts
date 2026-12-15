/**
 * GuideKit SDK API Client
 */

import {
  ManifestOut,
  SDKChatResponse,
  SDKHealResponse,
  CandidateElement,
} from "../types";

export class GuideKitApiClient {
  private baseUrl: string;
  private apiKey: string;
  private runtimeToken?: string;
  private runtimeTokenExpiresAt = 0;
  private turnstileTokenProvider?: (ticket: string, siteKey?: string) => Promise<string>;

  constructor(
    apiKey: string,
    baseUrl: string = __GUIDEKIT_DEFAULT_API_URL__,
    turnstileTokenProvider?: (ticket: string, siteKey?: string) => Promise<string>,
  ) {
    this.apiKey = apiKey;
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.turnstileTokenProvider = turnstileTokenProvider;
  }

  public setApiKey(apiKey: string) {
    this.apiKey = apiKey;
  }

  public setBaseUrl(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
  }

  private getTokenStorageKey(): string {
    return `guidekit_sdk_token_${this.apiKey}`;
  }

  private async getRuntimeToken(): Promise<string> {
    if (this.runtimeToken && Date.now() < this.runtimeTokenExpiresAt - 30_000) {
      return this.runtimeToken;
    }
    try {
      const cachedRaw = sessionStorage.getItem(this.getTokenStorageKey());
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw) as { token?: string; expiresAt?: number };
        if (cached.token && typeof cached.expiresAt === "number" && Date.now() < cached.expiresAt - 30_000) {
          this.runtimeToken = cached.token;
          this.runtimeTokenExpiresAt = cached.expiresAt;
          return cached.token;
        }
      }
    } catch {
      // Ignore storage read errors.
    }
    const challenge = await fetch(`${this.baseUrl}/sdk/challenge-ticket`, {
      method: "POST",
      headers: { "X-GuideKit-Key": this.apiKey },
    });
    if (!challenge.ok) {
      throw new Error(`Visitor verification could not start (${challenge.status})`);
    }
    const challengeBody = await challenge.json() as {
      ticket: string;
      turnstile_site_key?: string | null;
    };
    let turnstileToken: string;
    if (this.turnstileTokenProvider) {
      turnstileToken = await this.turnstileTokenProvider(
        challengeBody.ticket,
        challengeBody.turnstile_site_key || undefined,
      );
    } else if (location.hostname === "localhost" || location.hostname === "127.0.0.1") {
      turnstileToken = "dev-bypass";
    } else {
      throw new Error("GuideKit visitor verification is not configured");
    }
    const session = await fetch(`${this.baseUrl}/sdk/session`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-GuideKit-Key": this.apiKey,
      },
      body: JSON.stringify({
        ticket: challengeBody.ticket,
        turnstile_token: turnstileToken,
      }),
    });
    if (!session.ok) {
      throw new Error(`Visitor verification failed (${session.status})`);
    }
    const sessionBody = await session.json() as { session_token: string; expires_at: string };
    this.runtimeToken = sessionBody.session_token;
    this.runtimeTokenExpiresAt = Date.parse(sessionBody.expires_at);
    try {
      sessionStorage.setItem(
        this.getTokenStorageKey(),
        JSON.stringify({ token: this.runtimeToken, expiresAt: this.runtimeTokenExpiresAt }),
      );
    } catch {
      // Ignore storage quota errors.
    }
    return this.runtimeToken;
  }

  private async runtimeHeaders(extra: Record<string, string> = {}): Promise<Record<string, string>> {
    try {
      return {
        ...extra,
        Authorization: `Bearer ${await this.getRuntimeToken()}`,
      };
    } catch (err) {
      if (
        typeof location !== "undefined" &&
        (location.hostname === "localhost" || location.hostname === "127.0.0.1")
      ) {
        return {
          ...extra,
          "X-GuideKit-Key": this.apiKey,
        };
      }
      throw err;
    }
  }

  /**
   * Synchronously read cached manifest from localStorage if present
   */
  public getCachedManifest(): ManifestOut | null {
    try {
      const cachedRaw = localStorage.getItem(`guidekit_manifest_data_${this.apiKey}`);
      return cachedRaw ? (JSON.parse(cachedRaw) as ManifestOut) : null;
    } catch {
      return null;
    }
  }

  /**
   * Fetch manifest with ETag caching
   */
  async fetchManifest(): Promise<ManifestOut | null> {
    const etagKey = `guidekit_manifest_etag_${this.apiKey}`;
    const dataKey = `guidekit_manifest_data_${this.apiKey}`;
    const cachedEtag = localStorage.getItem(etagKey);

    try {
      const headers = await this.runtimeHeaders();
      if (cachedEtag) {
        headers["If-None-Match"] = cachedEtag;
      }

      const res = await fetch(`${this.baseUrl}/sdk/manifest`, {
        method: "GET",
        cache: "no-cache",
        headers,
      });

      if (res.status === 304) {
        const cachedRaw = localStorage.getItem(dataKey);
        if (cachedRaw) {
          return JSON.parse(cachedRaw) as ManifestOut;
        }
      }

      if (!res.ok) {
        throw new Error(`Manifest fetch failed with status ${res.status}`);
      }

      const newEtag = res.headers.get("ETag");
      const manifest = (await res.json()) as ManifestOut;

      if (newEtag) {
        localStorage.setItem(etagKey, newEtag);
      }
      localStorage.setItem(dataKey, JSON.stringify(manifest));
      return manifest;
    } catch (err) {
      console.warn("[GuideKit] Manifest fetch error, falling back to cache:", err);
      const cachedRaw = localStorage.getItem(dataKey);
      if (cachedRaw) {
        return JSON.parse(cachedRaw) as ManifestOut;
      }
      return null;
    }
  }

  /**
   * Send chat message to runtime router
   */
  async chat(params: {
    visitorId: string;
    sessionId?: string;
    message: string;
    locale?: string;
    currentPath: string;
    authState: { is_logged_in: boolean; role: string | null };
  }): Promise<SDKChatResponse> {
    const res = await fetch(`${this.baseUrl}/sdk/chat`, {
      method: "POST",
      headers: await this.runtimeHeaders({
        "Content-Type": "application/json",
      }),
      body: JSON.stringify({
        visitor_id: params.visitorId,
        session_id: params.sessionId,
        message: params.message,
        locale: params.locale || "en",
        current_path: params.currentPath,
        auth_state: params.authState,
      }),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Chat API error (${res.status}): ${err}`);
    }

    return (await res.json()) as SDKChatResponse;
  }

  /**
   * Invoke Tier 3 Cloud AI Self-Healing Resolver
   */
  async heal(params: {
    stepId: string;
    pagePath: string;
    domHash?: string;
    locale?: string;
    candidates: CandidateElement[];
  }): Promise<SDKHealResponse> {
    const res = await fetch(`${this.baseUrl}/sdk/heal`, {
      method: "POST",
      headers: await this.runtimeHeaders({
        "Content-Type": "application/json",
      }),
      body: JSON.stringify({
        step_id: params.stepId,
        page_path: params.pagePath,
        dom_hash: params.domHash,
        locale: params.locale || "en",
        candidates: params.candidates,
      }),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Heal API error (${res.status}): ${err}`);
    }

    return (await res.json()) as SDKHealResponse;
  }

  /**
   * Send batched telemetry events
   */
  async sendEvents(batch: {
    sessionId?: string;
    tourEvents: any[];
    resolutionLogs: any[];
  }): Promise<void> {
    if (batch.tourEvents.length === 0 && batch.resolutionLogs.length === 0) return;

    try {
      await fetch(`${this.baseUrl}/sdk/events`, {
        method: "POST",
        headers: await this.runtimeHeaders({
          "Content-Type": "application/json",
        }),
        body: JSON.stringify({
          session_id: batch.sessionId,
          tour_events: batch.tourEvents,
          resolution_logs: batch.resolutionLogs,
        }),
      });
    } catch (err) {
      console.warn("[GuideKit] Failed to flush telemetry batch:", err);
    }
  }
}


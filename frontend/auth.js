/* Cognito Hosted UI authorization-code flow with PKCE. */
(function () {
  const config = window.APP_CONFIG || {};
  const domain = (config.cognitoDomain || "").replace(/\/$/, "");
  const clientId = config.cognitoClientId || "";
  const redirectUri = `${window.location.origin}/`;
  const sessionKey = "ai-job-portal-cognito-session";
  const verifierKey = "ai-job-portal-pkce-verifier";
  const stateKey = "ai-job-portal-oauth-state";

  const api = {
    isConfigured: Boolean(
      domain.startsWith("https://") &&
      clientId &&
      !domain.includes("REPLACE_WITH") &&
      !clientId.includes("REPLACE_WITH")
    ),
    error: "",
    ready: Promise.resolve(),
    login,
    logout,
    getIdentity,
    getAccessToken
  };

  window.PortalAuth = api;
  api.ready = finishLoginIfRedirected();

  async function login() {
    if (!api.isConfigured) throw new Error("Set the Cognito values in frontend/config.js first.");
    if (!window.crypto || !window.crypto.subtle) throw new Error("Sign-in requires a modern browser with HTTPS enabled.");

    const verifier = randomString(64);
    const state = randomString(32);
    const challenge = base64Url(new Uint8Array(await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
    sessionStorage.setItem(verifierKey, verifier);
    sessionStorage.setItem(stateKey, state);

    const authorizeUrl = new URL(`${domain}/oauth2/authorize`);
    authorizeUrl.search = new URLSearchParams({
      client_id: clientId,
      response_type: "code",
      scope: "openid email profile",
      redirect_uri: redirectUri,
      code_challenge: challenge,
      code_challenge_method: "S256",
      state
    }).toString();
    window.location.assign(authorizeUrl.toString());
  }

  function logout() {
    sessionStorage.removeItem(sessionKey);
    sessionStorage.removeItem(verifierKey);
    sessionStorage.removeItem(stateKey);
    if (!api.isConfigured) {
      window.location.assign("/");
      return;
    }
    const logoutUrl = new URL(`${domain}/logout`);
    logoutUrl.search = new URLSearchParams({ client_id: clientId, logout_uri: redirectUri }).toString();
    window.location.assign(logoutUrl.toString());
  }

  function getIdentity() {
    const session = readSession();
    if (!session || !session.idToken) return null;
    const claims = decodeJwtPayload(session.idToken);
    if (!claims) return null;
    const groups = claims["cognito:groups"] || [];
    return {
      sub: claims.sub,
      email: claims.email,
      name: claims.name || claims.email,
      groups: Array.isArray(groups) ? groups : [groups]
    };
  }

  async function getAccessToken() {
    const session = readSession();
    if (!session) return null;
    if (session.expiresAt > Date.now() + 30000) return session.accessToken;
    if (!session.refreshToken || !api.isConfigured) {
      sessionStorage.removeItem(sessionKey);
      return null;
    }

    let response;
    try {
      response = await fetch(`${domain}/oauth2/token`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "refresh_token",
          client_id: clientId,
          refresh_token: session.refreshToken
        })
      });
    } catch (_) {
      sessionStorage.removeItem(sessionKey);
      api.error = "Your sign-in session could not be refreshed. Please sign in again.";
      return null;
    }
    const tokens = await response.json().catch(() => ({}));
    if (!response.ok || !tokens.access_token) {
      sessionStorage.removeItem(sessionKey);
      api.error = "Your sign-in session expired. Please sign in again.";
      return null;
    }
    writeSession(tokens, session.refreshToken);
    return tokens.access_token;
  }

  async function finishLoginIfRedirected() {
    const url = new URL(window.location.href);
    const code = url.searchParams.get("code");
    const returnedState = url.searchParams.get("state");
    const providerError = url.searchParams.get("error_description") || url.searchParams.get("error");
    if (!code && !providerError) return;

    window.history.replaceState({}, document.title, `${url.origin}${url.pathname}${url.hash}`);
    if (providerError) {
      api.error = `Cognito sign-in failed: ${providerError}`;
      return;
    }

    const expectedState = sessionStorage.getItem(stateKey);
    const verifier = sessionStorage.getItem(verifierKey);
    sessionStorage.removeItem(stateKey);
    sessionStorage.removeItem(verifierKey);
    if (!expectedState || returnedState !== expectedState || !verifier) {
      api.error = "Sign-in could not be verified. Please try signing in again.";
      return;
    }

    try {
      const response = await fetch(`${domain}/oauth2/token`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          client_id: clientId,
          code,
          redirect_uri: redirectUri,
          code_verifier: verifier
        })
      });
      const tokens = await response.json().catch(() => ({}));
      if (!response.ok || !tokens.access_token || !tokens.id_token) {
        throw new Error(tokens.error_description || tokens.error || "Cognito did not return valid tokens.");
      }
      writeSession(tokens, tokens.refresh_token);
    } catch (error) {
      api.error = `Sign-in could not be completed: ${error.message}`;
    }
  }

  function readSession() {
    try {
      const session = JSON.parse(sessionStorage.getItem(sessionKey) || "null");
      return session && (session.accessToken || session.refreshToken) ? session : null;
    } catch (_) {
      return null;
    }
  }

  function writeSession(tokens, priorRefreshToken) {
    api.error = "";
    sessionStorage.setItem(sessionKey, JSON.stringify({
      accessToken: tokens.access_token,
      idToken: tokens.id_token || (readSession() && readSession().idToken),
      refreshToken: tokens.refresh_token || priorRefreshToken || (readSession() && readSession().refreshToken),
      expiresAt: Date.now() + Number(tokens.expires_in || 3600) * 1000
    }));
  }

  function decodeJwtPayload(token) {
    try {
      const encoded = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
      const padded = encoded.padEnd(Math.ceil(encoded.length / 4) * 4, "=");
      return JSON.parse(atob(padded));
    } catch (_) {
      return null;
    }
  }

  function randomString(length) {
    const bytes = new Uint8Array(length);
    window.crypto.getRandomValues(bytes);
    return base64Url(bytes);
  }

  function base64Url(bytes) {
    let binary = "";
    bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
})();

// The server owns the session. The browser sends its HttpOnly cookie on same-origin requests.
export async function isSignedIn() {
  const response = await fetch("/session", { cache: "no-store" });
  return response.ok && (await response.json()).ok === true;
}

export async function signIn(password: string) {
  const response = await fetch("/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
  if (!response.ok) throw new Error((await response.json()).error);
  if (!(await isSignedIn())) throw new Error("Allow cookies to stay signed in.");
}

export async function signOut() {
  const response = await fetch("/session", { method: "DELETE" });
  if (!response.ok) throw new Error("Sign out failed.");
  try { localStorage.removeItem("awaero_pin"); } catch { /* storage unavailable */ }
}

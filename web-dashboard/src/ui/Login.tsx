import { useEffect, useState, type FormEvent } from "react";
import { signIn } from "../lib/session";
import "./Login.css";

export default function Login({ onSignIn }: { onSignIn: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [hasPassword, setHasPassword] = useState(false);
  const [mac, setMac] = useState<string | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    async function check() {
      try {
        const response = await fetch("/health", { cache: "no-store", signal: controller.signal });
        const health = response.ok && await response.json();
        setMac(health.ok ? health.lan_ip || window.location.hostname : "");
      } catch {
        if (!controller.signal.aborted) setMac("");
      }
    }
    void check();
    const offline = () => setMac("");
    window.addEventListener("offline", offline);
    window.addEventListener("online", check);
    return () => {
      controller.abort();
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", check);
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await signIn(String(new FormData(event.currentTarget).get("password")));
      onSignIn();
    } catch (e) {
      setError(e instanceof Error && !(e instanceof TypeError) ? e.message : "Could not reach the Mac.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="dashboard-login">
      <svg className="login-mark" viewBox="0 0 462 410" fill="currentColor" aria-hidden="true">
        <path d="M0 410L253 0H335Q364 0 364 31V185H350V84C350 74 338 71 333 80L130 410Z" />
        <path transform="translate(254 214)" d="M104 0C108 52 151 96 208 98C151 100 108 144 104 196C100 144 57 100 0 98C57 96 100 52 104 0Z" />
      </svg>
      <h1>Sign in to Awaero</h1>
      <p className="login-host" data-connected={Boolean(mac)} role="status">
        {mac === null ? "Looking for your Mac…" : mac || "Could not reach the Mac"}
      </p>
      <form onSubmit={submit}>
        <input name="password" type="password" aria-label="Server password" placeholder="Server password"
          autoComplete="current-password" required onChange={(event) => setHasPassword(Boolean(event.target.value))} />
        {error && <span role="alert">{error}</span>}
        <button className="pill" type="submit" disabled={busy || !hasPassword}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
      <p className="login-note">
        On your Mac, open <code>~/.awaero/password.txt</code> in Finder.
        This browser stays signed in for 90 days.
      </p>
    </main>
  );
}

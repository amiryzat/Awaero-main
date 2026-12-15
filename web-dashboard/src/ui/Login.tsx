import { useState, type FormEvent } from "react";
import { signIn } from "../lib/session";
import TechText from "./TechText";

export default function Login({ onSignIn }: { onSignIn: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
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
    <main
      style={{
        minHeight: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: "0 24px",
        maxWidth: 520,
        margin: "0 auto",
      }}
    >
      {/* The logo: React Bits TechText. Hover a letter to reveal its dashed
          outline. The canvas has no text, so the wrapper carries the name. */}
      <div
        role="img"
        aria-label="Awaero"
        style={{
          // TechText insets its text by 5% of its own width; pull it left by that
          // so the wordmark lines up with the headline below.
          width: "calc(100% + 20px)", marginLeft: -20,
          height: 120, position: "relative", color: "var(--navy)", marginBottom: 12,
        }}
      >
        <TechText
          text="AWAERO"
          fontWeight={700}
          fontSize={96}
          letterSpacing={0.02}
          align="left"
          reveal="letter"
          reach={150}
          dashLength={4}
          dashGap={2}
          specks={15}
          accentColor="#8fc63f"
          intro="none"
        />
      </div>
      <h1 style={{ fontSize: "clamp(44px, 9vw, 66px)", lineHeight: 0.95, marginBottom: 20 }}>
        Sign in
      </h1>
      <form onSubmit={submit} style={{ display: "grid", gap: 14 }}>
        <label htmlFor="password">Server password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required
          style={{ font: "inherit", padding: 16, background: "white", border: "1px solid #aaa" }} />
        {error && <span role="alert" style={{ color: "#b91c1c" }}>{error}</span>}
        <button className="pill" type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
      <p className="muted" style={{ fontSize: 14, lineHeight: 1.5, marginTop: 18 }}>
        On your Mac, open <code>~/.awaero/password.txt</code> in Finder. This browser stays signed in for 90 days.
      </p>
      <a href="/presentation.html#overview" className="accent-link" style={{ marginTop: 16 }}>Back to presentation</a>
    </main>
  );
}

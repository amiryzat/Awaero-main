import { useState, type FormEvent } from "react";
import { signIn } from "../lib/session";
import TechText from "./TechText";

const controlHeight = "clamp(44px, 6svh, 52px)";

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
        padding: "24px clamp(16px, 4vw, 32px)",
        maxWidth: "clamp(400px, 38vw, 528px)",
        margin: "0 auto",
      }}
    >
      {/* The logo: React Bits TechText. Hover a letter to reveal its dashed
          outline. The canvas has no text, so the wrapper carries the name. */}
      <div
        role="img"
        aria-label="Awaero"
        style={{
          width: "clamp(246px, 31vw, 360px)",
          maxWidth: "100%",
          height: "clamp(66px, 10svh, 94px)",
          alignSelf: "center",
          position: "relative",
          color: "var(--navy)",
          marginBottom: "clamp(14px, 2.5svh, 24px)",
        }}
      >
        <TechText
          text="AWAERO"
          fontWeight={700}
          fontSize={68}
          letterSpacing={0.02}
          align="center"
          reveal="letter"
          reach={150}
          dashLength={4}
          dashGap={2}
          specks={15}
          accentColor="#8fc63f"
          intro="none"
        />
      </div>
      <form onSubmit={submit} style={{ display: "grid", gap: "clamp(10px, 1.5svh, 14px)" }}>
        <label htmlFor="password" style={{ fontSize: "clamp(14px, 1.2vw, 16px)" }}>Server password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required
          style={{ font: "inherit", minHeight: controlHeight, padding: "10px 12px", background: "white", border: "1px solid #aaa" }} />
        {error && <span role="alert" style={{ color: "#b91c1c" }}>{error}</span>}
        <button className="pill" type="submit" disabled={busy} style={{ minHeight: controlHeight }}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <p className="muted" style={{ fontSize: "clamp(13px, 1.1vw, 14px)", lineHeight: 1.5, margin: "14px 0 0" }}>
        On your Mac, open <code>~/.awaero/password.txt</code> in Finder.
      </p>
    </main>
  );
}

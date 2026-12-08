import { signIn } from "../lib/session";
import TechText from "./TechText";

// The cosmetic demo gate (PRD 7.0) needs only a click during the viva.
export default function Login({ onSignIn }: { onSignIn: () => void }) {
  function submit() {
    signIn();
    onSignIn();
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
        Feel comfort
        <br />
        and in control
      </h1>
      <p className="muted" style={{ fontSize: 16, lineHeight: 1.5, marginBottom: 28 }}>
        Vision-based smart power management, running entirely on your own device.
      </p>

      <button className="pill" type="button" onClick={submit}>
        Open dashboard
      </button>

      <p className="muted" style={{ fontSize: 12, marginTop: 20 }}>
        Local demo access. No account is created or sent anywhere.
      </p>
      <a href="/presentation.html#overview" className="accent-link" style={{ marginTop: 16 }}>Back to presentation</a>
    </main>
  );
}

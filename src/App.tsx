import { Dashboard } from "./screens/Dashboard";
import { useEffect, useState } from "react";
import { StoreProvider, useStore } from "./store";
import { BottomNav, MobileTopBar, NavRail } from "./components/Nav";
import { Button, Toasts, cx } from "./components/ui";
import { Landing } from "./screens/Landing";
import { Upcoming } from "./screens/Upcoming";
import { AllServices } from "./screens/AllServices";
import { ServiceDetail } from "./screens/ServiceDetail";
import { ServiceSheet } from "./screens/ServiceSheet";
import { ReminderScreen } from "./screens/ReminderScreen";
import { EmailReviewScreen } from "./screens/EmailReview";
import { SettingsScreen } from "./screens/Settings";
import { SignIn } from "./screens/SignIn";
import { Onboarding } from "./screens/Onboarding";
import { ComponentStates } from "./screens/ComponentStates";
import { AskCue } from "./screens/AskCue";
import { Walkthrough } from "./walkthrough/Walkthrough";

/** Routes that open as full screens on mobile (Back control, no bottom bar). */
const FULL_SCREEN = new Set(["detail", "reminder", "review"]);

function Shell() {
  const { phase, route, cue, authError, signOut } = useStore();
  if (phase === "loading") return <main role="status" className="grid min-h-dvh place-items-center bg-canvas">Loading RenewCue…</main>;
  if (phase === "failed") return <main className="grid min-h-dvh place-content-center gap-4 bg-canvas">
    <p role="alert">{authError || "We couldn’t load your account."}</p>
    <Button variant="primary" onClick={() => location.reload()}>Retry</Button>
    <Button onClick={signOut}>Sign out</Button>
  </main>;
  if (phase === "recovery") return <SignIn key="recovery" />;
  if (phase === "landing") return <Landing />;
  if (phase === "signin") return <SignIn />;
  if (phase === "onboarding") return <Onboarding />;

  const full = FULL_SCREEN.has(route.name);
  return (
    <div className={cx("min-h-dvh bg-canvas text-ink", route.name === "dashboard" && "rc-home")}>
      <NavRail />
      {!full && <MobileTopBar />}
      <main
        className={cx("lg:pb-20 lg:pl-[216px]", full ? "pb-10" : "pb-28", cue && "lg:pr-[440px]")}
      >
        <div
          key={route.name + ("id" in route ? route.id : "")}
          className={cx(
            "rc-rise mx-auto w-full px-4 sm:px-8 lg:w-[calc(100%-80px)] lg:px-0",
            // The dashboard uses a wider grid; other screens keep a reading column.
            ["dashboard", "calendar", "reminders", "upcoming"].includes(route.name)
              ? "max-w-[1120px]"
              : "max-w-[760px]",
          )}
        >
          {["dashboard", "calendar", "reminders"].includes(route.name) && <Dashboard />}
          {route.name === "upcoming" && <Upcoming />}
          {route.name === "services" && <AllServices initialFilter={route.filter} />}
          {route.name === "detail" && <ServiceDetail id={route.id} from={route.from} />}
          {route.name === "reminder" && <ReminderScreen id={route.id} />}
          {route.name === "review" && <EmailReviewScreen id={route.id} />}
          {route.name === "settings" && <SettingsScreen section={route.section} />}
          {route.name === "components" && <ComponentStates />}
        </div>
      </main>
      {!full && <BottomNav />}
      {cue && <AskCue key={cue} />}
      <ServiceSheet />
      <Toasts />
    </div>
  );
}

export default function App() {
  // The earlier five-step walkthrough stays available at #walkthrough.
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const on = () => setHash(window.location.hash);
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  if (hash === "#walkthrough") return <Walkthrough />;
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  );
}

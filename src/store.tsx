import { readSubscriptions, writeSubscription, removeSubscription } from "./lib/services/subscriptions";
import { useEffect } from "react";
import { getSupabase } from "./lib/supabase";
import { completeProfile, loadAccount } from "./lib/services/account";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { DESIGN_NOTES_REVIEW, NEW_SETTINGS, SAMPLE_SERVICES, SAMPLE_SETTINGS } from "./lib/data";
import { TODAY, TIMEZONES, setAccountClock } from "./lib/dates";
import type { DateVal, EmailReview, Language, LeadDays, Service, Settings } from "./lib/types";

export type Route =
  | { name: "dashboard" | "calendar" | "reminders" }
  | { name: "upcoming" }
  | { name: "services"; filter?: "active" | "paused" | "cancelled" }
  | { name: "detail"; id: string; from?: "upcoming" | "services" | "settings" }
  | { name: "reminder"; id: string }
  | { name: "review"; id: string }
  | { name: "settings"; section?: string }
  | { name: "components" };

export type Sheet =
  | { kind: "add"; tab: "manual" | "import"; prefillName?: string }
  | { kind: "edit"; id: string }
  | null;
export type Phase = "loading" | "failed" | "recovery" | "landing" | "signin" | "onboarding" | "app";
export type Toast = { id: number; text: string; tone: "success" | "neutral" };

type State = {
  phase: Phase;
  route: Route;
  sheet: Sheet;
  /** Service the Ask Cue panel is about */
  cue: string | null;
  services: Service[];
  reviews: EmailReview[];
  settings: Settings;
};

const demoState = (): State => ({
  phase: "app",
  route: { name: "dashboard" },
  sheet: null,
  cue: null,
  services: structuredClone(SAMPLE_SERVICES),
  reviews: [structuredClone(DESIGN_NOTES_REVIEW)],
  settings: structuredClone(SAMPLE_SETTINGS),
});

let seq = 100;
const hid = () => `h${++seq}`;
export const event = (text: string) => ({ id: hid(), at: TODAY, text });

const LIST_ROUTES = new Set(["dashboard", "upcoming", "services"]);

function emptyState(phase: Phase): State {
  return { phase, route: { name: "dashboard" }, services: [], reviews: [], cue: null,
    sheet: null, settings: structuredClone(NEW_SETTINGS) };
}

const callbackParams = new URLSearchParams(window.location.hash.slice(1));
const expiredLink = callbackParams.has("error") || new URLSearchParams(location.search).has("error");

function useStoreValue() {
  const [state, setState] = useState<State>(() => emptyState("loading"));
  const [authError, setAuthError] = useState(expiredLink ? "This email link is invalid or expired. Request another link." : "");
  const owner = useRef<string | null>(null);
  const version = useRef(0);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastSeq = useRef(0);
  const scrolls = useRef<Record<string, number>>({});
  const stateRef = useRef(state);
  stateRef.current = state;

  const toast = useCallback((text: string, tone: Toast["tone"] = "success") => {
    const id = ++toastSeq.current;
    setToasts((t) => [...t.slice(-2), { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  const navigate = useCallback((route: Route) => {
    const cur = stateRef.current.route;
    // Remember list scroll so returning restores it.
    if (LIST_ROUTES.has(cur.name)) scrolls.current[cur.name] = window.scrollY;
    setState((s) => ({ ...s, route, sheet: null }));
    const y = LIST_ROUTES.has(route.name) ? (scrolls.current[route.name] ?? 0) : 0;
    requestAnimationFrame(() => window.scrollTo({ top: y }));
  }, []);

  const openSheet = useCallback((sheet: Sheet) => setState((s) => ({ ...s, sheet })), []);
  const closeSheet = useCallback(() => setState((s) => ({ ...s, sheet: null })), []);
  const openCue = useCallback((id: string) => setState((s) => ({ ...s, cue: id })), []);
  const closeCue = useCallback(() => setState((s) => ({ ...s, cue: null })), []);

  const writing = useRef(false);
  useEffect(()=>{
    const refresh=async()=>{
      const user=owner.current
      const request=version.current
      if(!user)return
      try{const services=await readSubscriptions(user);if(version.current===request)setState(s=>({...s,services}))}
      catch{toast('Saved changes could not be refreshed. Reload to view them.','neutral')}
    }
    window.addEventListener('cuevoice-saved',refresh)
    return ()=>window.removeEventListener('cuevoice-saved',refresh)
  },[])
  const upsertService = useCallback(async (service: Service, remove = false, expected?: Service) => {
    const current = stateRef.current;
    const user = owner.current;
    const request = version.current;
    if (writing.current || current.phase !== "app" || (!user && !current.settings.demoProfile)) return;
    const existing = current.services.some(x => x.id === service.id);
    writing.current = true;
    try {
      let saved = service;
      if (user) {
        if (remove) await removeSubscription(user, service.id);
        else saved = await writeSubscription(user, service, existing, expected);
      }
      if (version.current !== request) return;
      setState(s => ({
        ...s,
        services: remove ? s.services.filter(x => x.id !== service.id)
          : existing ? s.services.map(x => x.id === service.id ? saved : x)
          : [...s.services, saved],
      }));
      return saved.id;
    } catch {
      if (version.current === request) toast("Could not confirm the change. Refresh to check your subscriptions.", "neutral");
    } finally {
      writing.current = false;
    }
  }, [toast]);

  const updateService = useCallback((id: string, patch: Partial<Service>, historyText?: string) => {
    const previous = stateRef.current.services.find(s => s.id === id);
    if (previous) return upsertService({
      ...previous, ...patch,
      history: historyText ? [event(historyText), ...previous.history] : previous.history,
    });
  }, [upsertService]);

  const saveReminder = useCallback(
    (
      id: string,
      r: { leadDays: LeadDays; language: Language; sendTime: string; scope: "service" | "default" },
      text: string,
    ) => {
      setState((s) => ({
        ...s,
        settings:
          r.scope === "default"
            ? { ...s.settings, defaultLead: r.leadDays, language: r.language }
            : s.settings,
        services: s.services.map((x) =>
          x.id === id
            ? {
                ...x,
                whatsapp: true,
                sendTime: r.sendTime,
                leadDays: r.scope === "service" ? r.leadDays : null,
                language: r.scope === "service" ? r.language : null,
                history: [event(text), ...x.history],
              }
            : x,
        ),
      }));
    },
    [],
  );

  const addReview = useCallback(
    (review: EmailReview) => setState((s) => ({ ...s, reviews: [...s.reviews, review] })),
    [],
  );

  const confirmReview = useCallback(
    async (id: string, chosen: { nextCharge: string; cutoff: string | null }) => {
      const newId = "svc-" + Date.now().toString(36);
      const s = stateRef.current;
        const r = s.reviews.find((x) => x.id === id);
        if (!r) return;
        const tz = s.settings.timezone;
        const dv = (date: string): DateVal => ({ date, time: null, tz });
        const svc: Service = {
          id: newId,
          name: r.name,
          plan: r.plan,
          amount: r.amount,
          currency: r.currency,
          frequency: r.frequency,
          trialEnd: null,
          nextCharge: dv(chosen.nextCharge),
          cutoff: chosen.cutoff ? dv(chosen.cutoff) : null,
          status: "active",
          providerUrl: r.sender.includes("@") ? `${r.sender.split("@")[1]}/account` : "",
          source: {
            kind: "email",
            sender: r.sender,
            received: r.received,
            label: `${r.name} billing email`,
          },
          leadDays: null,
          language: null,
          sendTime: "09:00",
          whatsapp: false,
          history: [
            event(
              chosen.cutoff
                ? "Details confirmed by you"
                : "Next billing date confirmed by you · cancellation cutoff left unknown",
            ),
            {
              id: hid(),
              at: r.received,
              text: `Imported from ${r.sender} · raw email discarded after parsing`,
            },
          ],
        };
      const saved = await upsertService(svc);
      if (saved) setState(current => ({ ...current, reviews: current.reviews.filter(x => x.id !== id) }));
      return saved;
    },
    [],
  );

  const dismissReview = useCallback(
    (id: string) => setState((s) => ({ ...s, reviews: s.reviews.filter((x) => x.id !== id) })),
    [],
  );

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
  }, []);

  /** Turning WhatsApp off clears every confirmed WhatsApp reminder; email and in-app stay as they are. */
  const turnOffWhatsApp = useCallback((removeNumber = false) => {
    setState((s) => ({
      ...s,
      settings: {
        ...s.settings,
        channels: { ...s.settings.channels, whatsapp: false },
        phone: removeNumber ? null : s.settings.phone,
      },
      services: s.services.map((x) =>
        x.whatsapp
          ? {
              ...x,
              whatsapp: false,
              history: [event("WhatsApp reminder cleared (WhatsApp turned off)"), ...x.history],
            }
          : x,
      ),
    }));
  }, []);

  useEffect(() => {
    const auth = getSupabase().auth;
    let timer: number | undefined;
    const { data } = auth.onAuthStateChange((event, session) => {
      const id = session?.user.id;
      if (id && owner.current === id && event !== "PASSWORD_RECOVERY") return;
      const request = ++version.current;
      clearTimeout(timer);
      owner.current = id ?? null;
      scrolls.current = {};
      setToasts([]);
      setAuthError(expiredLink && event === "INITIAL_SESSION" ? "This email link is invalid or expired. Request another link." : "");
      if (!id) {
        sessionStorage.removeItem("renewcue-recovery");
        if(event==='INITIAL_SESSION' && !expiredLink){
          setAccountClock()
          setState(demoState())
          return
        }
        setState(emptyState(expiredLink && event === "INITIAL_SESSION" ? "signin" : "landing"));
        return;
      }
      if (event === "PASSWORD_RECOVERY" || callbackParams.get("type") === "recovery") {
        sessionStorage.setItem("renewcue-recovery", id);
        callbackParams.delete("type");
      }
      if (sessionStorage.getItem("renewcue-recovery") === id) {
        setState(emptyState("recovery"));
        return;
      }
      setState(emptyState("loading"));
      // Supabase holds the auth lock while dispatching the event.
      timer = window.setTimeout(async () => {
        try {
          const { user, profile, preferences } = await loadAccount();
          if (request !== version.current || user.id !== id) return;
          const next = emptyState(profile?.onboarding_completed ? "app" : "onboarding");
          const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
          next.settings.email = user.email ?? "";
          next.settings.name = profile?.full_name ?? "";
          next.settings.timezone = profile?.timezone ?? (TIMEZONES[detected] ? detected : "Asia/Kolkata");
          if (preferences) {
            next.settings.language = preferences.language === "hinglish" ? "hinglish" : "english";
            const days = preferences.lead_days;
            next.settings.defaultLead = days === 3 || days === 7 ? days : 1;
            next.settings.channels = { email: preferences.email_enabled, inApp: preferences.in_app_enabled, whatsapp: false };
          }
          if (import.meta.env.VITE_WHATSAPP_READY === 'true') {
            const {data:consent}=await getSupabase().from('phone_verifications').select('phone_e164,verified_at,consented_at').eq('user_id',id).maybeSingle()
            if (consent?.verified_at) {
              next.settings.phone={country:'',number:consent.phone_e164,verified:true}
              next.settings.channels.whatsapp=!!(preferences?.whatsapp_enabled && consent.consented_at)
            }
          }
          if (profile?.onboarding_completed) next.services = await readSubscriptions(id);
          if (request !== version.current) return;
          setAccountClock(next.settings.timezone);
          setState(next);
        } catch {
          if (request === version.current) setState(emptyState("failed"));
        }
      }, 0);
    });
    return () => {
      version.current++;
      owner.current = null;
      clearTimeout(timer);
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (state.phase !== "app" || state.settings.demoProfile) return;
    const refresh = () => {
      if (!owner.current) return;
      setAccountClock(state.settings.timezone);
      setState(previous => ({ ...previous }));
    };
    refresh();
    const timer = window.setInterval(refresh, 60000);
    return () => window.clearInterval(timer);
  }, [state.phase, state.settings.demoProfile, state.settings.timezone]);

  const goLanding = useCallback(() => {
    if (!owner.current) setState(emptyState("landing"));
    window.scrollTo({ top: 0 });
  }, []);
  const signOut = useCallback(async () => {
    if (!owner.current) return goLanding();
    setState(emptyState("loading"));
    try {
      const { error } = await getSupabase().auth.signOut({ scope: "local" });
      if (error) throw error;
    } catch {
      setAuthError("Sign out failed. Check your connection and retry.");
      setState(emptyState("failed"));
    }
  }, [goLanding]);
  const passwordOrigin = useRef<"onboarding" | "app">("onboarding");
  const choosePassword = useCallback(() => {
    if (owner.current && ["onboarding", "app"].includes(stateRef.current.phase)) {
      passwordOrigin.current = stateRef.current.phase === "app" ? "app" : "onboarding";
      setState(s => ({ ...s, phase: "recovery" }));
    }
  }, []);
  const cancelPassword = useCallback(() => {
    if (!stateRef.current.settings.email) return signOut();
    setState(s => ({ ...s, phase: passwordOrigin.current }));
  }, [signOut]);
  const startDemo = useCallback(() => {
    if (owner.current) return;
    scrolls.current = {};
    setAccountClock();
    setState(demoState());
    window.scrollTo({ top: 0 });
  }, []);
  const goSignIn = useCallback(() => {
    if (!owner.current) setState(emptyState("signin"));
    window.scrollTo({ top: 0 });
  }, []);
  const finishOnboarding = useCallback(async (name: string, timezone: string) => {
    const id = owner.current;
    const request = version.current;
    if (!id || !TIMEZONES[timezone] || !name.trim() || name.length > 120) throw new Error("Invalid profile");
    await completeProfile(id, name.trim(), timezone);
    if (version.current !== request) return;
    setAccountClock(timezone);
    setState(s => ({
      ...s, phase: "app", settings: { ...s.settings, name, timezone },
    }));
  }, []);

  const resetSample = useCallback(() => {
    startDemo();
    toast("Demo data restored", "neutral");
  }, [startDemo, toast]);

  const deleteAccount = useCallback(async () => {
    if (owner.current) {
      const client = getSupabase()
      const target = owner.current
      const {data,error} = await client.auth.getUser()
      if (error || data.user?.id !== target || owner.current !== target) return toast("Sign in again to confirm your account.", "neutral")
      const result = await client.functions.invoke('delete-account',{body:{confirm:'DELETE MY ACCOUNT',target}})
      if(result.error) return toast("Deletion could not be confirmed. Check your account before retrying.", "neutral")
      if(owner.current !== target) return
      owner.current = null
      version.current++
      await client.auth.signOut({scope:'local'})
    }
    setState({
      ...demoState(),
      phase: "landing",
      services: [],
      reviews: [],
      settings: { ...NEW_SETTINGS },
    });
    window.scrollTo({ top: 0 });
  }, [toast]);

  return useMemo(
    () => ({
      ...state,
      toasts,
      toast,
      navigate,
      openSheet,
      closeSheet,
      openCue,
      closeCue,
      upsertService,
      updateService,
      saveReminder,
      addReview,
      confirmReview,
      dismissReview,
      updateSettings,
      turnOffWhatsApp,
      startDemo,
      goLanding,
      goSignIn,
      authError,
      choosePassword,
      cancelPassword,
      finishOnboarding,
      resetSample,
      deleteAccount,
      signOut,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, toasts, authError],
  );
}

type Store = ReturnType<typeof useStoreValue>;
const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const value = useStoreValue();
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStore outside provider");
  return v;
}

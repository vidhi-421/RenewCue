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
import { TODAY } from "./lib/dates";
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
export type Phase = "landing" | "signin" | "onboarding" | "app";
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

function useStoreValue() {
  const [state, setState] = useState<State>(() => ({ ...demoState(), phase: "landing" }));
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

  const upsertService = useCallback((svc: Service) => {
    setState((s) => {
      const exists = s.services.some((x) => x.id === svc.id);
      return {
        ...s,
        services: exists
          ? s.services.map((x) => (x.id === svc.id ? svc : x))
          : [...s.services, svc],
      };
    });
  }, []);

  const updateService = useCallback((id: string, patch: Partial<Service>, historyText?: string) => {
    setState((s) => ({
      ...s,
      services: s.services.map((x) =>
        x.id === id
          ? {
              ...x,
              ...patch,
              history: historyText ? [event(historyText), ...x.history] : x.history,
            }
          : x,
      ),
    }));
  }, []);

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
    (id: string, chosen: { nextCharge: string; cutoff: string | null }) => {
      const newId = "svc-" + Date.now().toString(36);
      setState((s) => {
        const r = s.reviews.find((x) => x.id === id);
        if (!r) return s;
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
        return {
          ...s,
          services: [...s.services, svc],
          reviews: s.reviews.filter((x) => x.id !== id),
        };
      });
      return newId;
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

  const startDemo = useCallback(() => {
    scrolls.current = {};
    setState(demoState());
    window.scrollTo({ top: 0 });
  }, []);
  const goLanding = useCallback(() => {
    setState((s) => ({ ...s, phase: "landing", cue: null, sheet: null }));
    window.scrollTo({ top: 0 });
  }, []);
  const goSignIn = useCallback(() => {
    setState((s) => ({ ...s, phase: "signin", cue: null, sheet: null }));
    window.scrollTo({ top: 0 });
  }, []);

  const signIn = useCallback((email: string) => {
    setState((s) => ({ ...s, phase: "onboarding", settings: { ...s.settings, email } }));
  }, []);

  /** After name + timezone: Riya's email loads her data; any other email is a new, empty account. */
  const finishOnboarding = useCallback((name: string, timezone: string) => {
    scrolls.current = {};
    setState((s) => {
      const isRiya = s.settings.email.toLowerCase() === SAMPLE_SETTINGS.email;
      const base = isRiya
        ? demoState()
        : { ...demoState(), services: [], reviews: [], settings: { ...NEW_SETTINGS } };
      return {
        ...base,
        phase: "app",
        sheet: isRiya ? null : { kind: "add", tab: "manual" },
        settings: { ...base.settings, email: s.settings.email, name, timezone, demoProfile: false },
      };
    });
  }, []);

  const resetSample = useCallback(() => {
    startDemo();
    toast("Demo data restored", "neutral");
  }, [startDemo, toast]);

  const deleteAccount = useCallback(() => {
    setState({
      ...demoState(),
      phase: "landing",
      services: [],
      reviews: [],
      settings: { ...NEW_SETTINGS },
    });
    window.scrollTo({ top: 0 });
  }, []);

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
      signIn,
      finishOnboarding,
      resetSample,
      deleteAccount,
      signOut: goLanding,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, toasts],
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

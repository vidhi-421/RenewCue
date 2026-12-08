import { useStore, type Route } from "../store";
import {
  IconBell,
  IconClock,
  IconLogout,
  IconMail,
  IconArrowLeft,
  IconCalendar,
  IconGrid,
  IconList,
  IconRefresh,
  IconSettings,
} from "./icons";
import { cx } from "./ui";
import { LogoButton, Wordmark } from "./brand";

export { Wordmark };

const ITEMS = [
  { key: "dashboard", label: "Dashboard", Icon: IconGrid },
  { key: "upcoming", label: "Upcoming", Icon: IconClock },
  { key: "services", label: "Subscriptions", Icon: IconList },
  { key: "settings", label: "Settings", Icon: IconSettings },
] as const;

function activeKey(r: Route) {
  if (r.name === "detail" || r.name === "review" || r.name === "reminder") return "upcoming";
  if (r.name === "components") return "components";
  return r.name;
}

export function NavItem({
  label,
  Icon,
  selected,
  onClick,
  badge,
}: {
  label: string;
  Icon: typeof IconCalendar;
  selected: boolean;
  onClick: () => void;
  badge?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={selected ? "page" : undefined}
      className={cx(
        "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 font-heading text-[14px] font-semibold transition-colors",
        selected ? "bg-lavender-strong text-primary-press" : "text-muted hover:bg-lavender/50 hover:text-ink",
      )}
    >
      <Icon />
      <span className="flex-1 text-left">{label}</span>
      {!!badge && (
        <span
          className="text-caption font-semibold tabular-nums text-primary"
          aria-label={`${badge} to review`}
        >
          {badge}
        </span>
      )}
    </button>
  );
}

export function NavRail() {
  const { route, navigate, signOut, reviews } = useStore();
  const active = activeKey(route);
  return (
    <nav
      aria-label="Main"
      className="fixed inset-y-0 left-0 z-20 hidden w-[216px] flex-col border-r border-line bg-white px-3 py-5 lg:flex"
    >
      <div className="px-1.5">
        <LogoButton className="lg:ml-0" onClick={() => navigate({ name: "dashboard" })} />
      </div>
      <div className="mt-6 flex flex-col gap-0.5">
        {ITEMS.slice(0, 3)
          .sort((a, b) => Number(a.key === "upcoming") - Number(b.key === "upcoming"))
          .map(({ key, label, Icon }) => (
            <NavItem
              key={key}
              label={label}
              Icon={Icon}
              selected={active === key}
              badge={key === "services" ? reviews.length : undefined}
              onClick={() => navigate({ name: key } as Route)}
            />
          ))}

        <NavItem
          label="Reminders"
          Icon={IconBell}
          selected={active === "reminders"}
          onClick={() => navigate({ name: "reminders" })}
        />
        <NavItem
          label="Calendar"
          Icon={IconCalendar}
          selected={active === "calendar"}
          onClick={() => navigate({ name: "calendar" })}
        />
        <NavItem
          label="Connected Emails"
          Icon={IconMail}
          selected={route.name === "settings" && route.section === "mailbox"}
          onClick={() => navigate({ name: "settings", section: "mailbox" })}
        />
      </div>
      <div className="mt-auto border-t border-line pt-3">
        <NavItem
          label="Settings"
          Icon={IconSettings}
          selected={route.name === "settings" && route.section !== "mailbox"}
          onClick={() => navigate({ name: "settings" })}
        />
        <NavItem label="Logout" Icon={IconLogout} selected={false} onClick={signOut} />
      </div>
    </nav>
  );
}

export function PrototypeLinks({
  onFirst,
  onComponents,
  onReset,
  componentsActive,
}: {
  onFirst: () => void;
  onComponents: () => void;
  onReset: () => void;
  componentsActive?: boolean;
}) {
  const link =
    "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-support text-muted hover:bg-lavender/50 hover:text-ink";
  return (
    <div className="flex flex-col">
      <button type="button" className={link} onClick={onFirst}>
        <IconArrowLeft size={18} /> Landing page
      </button>
      <button
        type="button"
        className={cx(link, componentsActive && "bg-lavender-strong text-primary-press")}
        aria-current={componentsActive ? "page" : undefined}
        onClick={onComponents}
      >
        <IconGrid size={18} /> Component states
      </button>
      <button type="button" className={link} onClick={onReset}>
        <IconRefresh size={18} /> Reset demo data
      </button>
    </div>
  );
}

export function BottomNav() {
  const { route, navigate, reviews } = useStore();
  const active = activeKey(route);
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-line bg-canvas/95 pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {ITEMS.map(({ key, label, Icon }) => {
        const sel = active === key;
        return (
          <button
            key={key}
            type="button"
            aria-current={sel ? "page" : undefined}
            onClick={() => navigate({ name: key } as Route)}
            className={cx(
              "relative flex min-h-16 flex-col items-center justify-center gap-1 font-heading text-caption font-semibold",
              sel ? "text-primary" : "text-muted",
            )}
          >
            <span
              className={cx(
                "flex h-7 w-14 items-center justify-center rounded-full",
                sel && "bg-lavender-strong",
              )}
            >
              <Icon size={20} />
            </span>
            {label}
            {key === "services" && reviews.length > 0 && (
              <span
                className="absolute right-[calc(50%-24px)] top-2 size-2 rounded-full bg-primary"
                aria-label={`${reviews.length} to review`}
              />
            )}
          </button>
        );
      })}
    </nav>
  );
}

export function MobileTopBar() {
  const { navigate } = useStore();
  return (
    <div className="sticky top-0 z-10 flex h-14 items-center border-b border-line bg-canvas/95 px-4 backdrop-blur-none lg:hidden">
      <LogoButton onClick={() => navigate({ name: "dashboard" })} />
    </div>
  );
}

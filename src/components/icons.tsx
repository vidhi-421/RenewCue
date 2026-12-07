import type { SVGProps } from 'react'

type P = SVGProps<SVGSVGElement> & { size?: number }

function base({ size = 20, ...rest }: P, children: React.ReactNode) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  )
}

export const IconCalendar = (p: P) =>
  base(p, <><rect x="3.5" y="5" width="17" height="15.5" rx="2" /><path d="M3.5 9.5h17M8 3v4M16 3v4" /></>)
export const IconList = (p: P) => base(p, <path d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" />)
export const IconSettings = (p: P) =>
  base(p, <><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></>)
export const IconPlus = (p: P) => base(p, <path d="M12 5v14M5 12h14" />)
export const IconSearch = (p: P) => base(p, <><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></>)
export const IconChevronRight = (p: P) => base(p, <path d="m9.5 6 6 6-6 6" />)
export const IconChevronDown = (p: P) => base(p, <path d="m6 9.5 6 6 6-6" />)
export const IconArrowRight = (p: P) => base(p, <path d="M5 12h14M13 6l6 6-6 6" />)
export const IconMic = (p: P) => base(p, <><rect x="9" y="3.5" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5" /></>)
export const IconSend = (p: P) => base(p, <path d="M4.5 12 20 4.5 13.5 20l-2.2-6.3z" />)
export const IconArrowLeft = (p: P) => base(p, <path d="M19 12H5M11 6l-6 6 6 6" />)
export const IconBell = (p: P) =>
  base(p, <path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0" />)
export const IconBellOff = (p: P) =>
  base(p, <path d="M8.5 5.6A6 6 0 0 1 18 11v4M6 11v5.5l-1.5 2H17M10 20.5a2 2 0 0 0 4 0M3.5 3.5l17 17" />)
export const IconMessage = (p: P) =>
  base(p, <path d="M20 11.5a8 8 0 0 1-11.8 7.1L4 20l1.4-4.1A8 8 0 1 1 20 11.5Z" />)
export const IconMail = (p: P) => base(p, <><rect x="3.5" y="5.5" width="17" height="13" rx="2" /><path d="m4 7 8 6 8-6" /></>)
export const IconUpload = (p: P) => base(p, <path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M4.5 15v3.5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V15" />)
export const IconExternal = (p: P) => base(p, <path d="M14 4.5h5.5V10M19.5 4.5 11 13M17 14v4.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h4.5" />)
export const IconPause = (p: P) => base(p, <path d="M9 6v12M15 6v12" />)
export const IconPlay = (p: P) => base(p, <path d="M8 5.5v13l10.5-6.5z" />)
export const IconPencil = (p: P) => base(p, <path d="M4.5 19.5 5.3 16 15.8 5.5a1.8 1.8 0 0 1 2.6 0l.1.1a1.8 1.8 0 0 1 0 2.6L8 18.7zM13.5 7.8l2.7 2.7" />)
export const IconCheck = (p: P) => base(p, <path d="m5 12.5 4.5 4.5L19 7.5" />)
export const IconX = (p: P) => base(p, <path d="M6 6l12 12M18 6 6 18" />)
export const IconAlert = (p: P) => base(p, <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5v5.5M12 16.2h.01" /></>)
export const IconInfo = (p: P) => base(p, <><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5.5M12 7.8h.01" /></>)
export const IconClock = (p: P) => base(p, <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>)
export const IconFile = (p: P) => base(p, <path d="M13.5 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9zM13.5 3.5V9H19" />)
export const IconShield = (p: P) => base(p, <path d="M12 3.5 5 6v5.5c0 4.3 3 7.6 7 9 4-1.4 7-4.7 7-9V6z" />)
export const IconTrash = (p: P) => base(p, <path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12a1.5 1.5 0 0 0 1.5 1.5h6.4a1.5 1.5 0 0 0 1.5-1.5l.8-12" />)
export const IconInbox = (p: P) => base(p, <path d="M3.5 13.5 6 5.5h12l2.5 8v5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2zM3.5 13.5h5l1 2.5h5l1-2.5h5" />)
export const IconPhone = (p: P) => base(p, <><rect x="7" y="3" width="10" height="18" rx="2" /><path d="M11 17.5h2" /></>)
export const IconGrid = (p: P) => base(p, <><rect x="4" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" /></>)
export const IconRefresh = (p: P) => base(p, <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4h-4" />)
export const IconSpark = (p: P) => base(p, <path d="M12 4v4M12 16v4M4 12h4M16 12h4M6.3 6.3l2.5 2.5M15.2 15.2l2.5 2.5M6.3 17.7l2.5-2.5M15.2 8.8l2.5-2.5" />)
export const IconLogout = (p: P) => base(p, <path d="M14 4.5h3.5a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H14M10 16l-4-4 4-4M6 12h9" />)

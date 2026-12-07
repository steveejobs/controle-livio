const NAV_ICON_PATHS: Readonly<Record<string, string>> = {
  portal: 'M3 10.5L12 3l9 7.5M5 9.5V20h14V9.5M9.5 20v-6h5v6',
  dashboard: 'M4 4h7v7H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 13h7v7H4z',
  clients:
    'M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M20 20v-1.5a3.5 3.5 0 0 0-2.5-3.35M15.5 4.2a3.5 3.5 0 0 1 0 6.6',
  matters: 'M12 4v16M7 20h10M5 8h14M6 8l-2 5h4zM18 8l-2 5h4z',
  legal: 'M4 5h4v14H4zM10 5h4v9h-4zM16 5h4v11h-4z',
  collection: 'M3 7h18v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7zm0 4h18M15 15h3',
  documents: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h4',
  tasks:
    'M9 11l2.5 2.5L16 9M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z',
  calendar: 'M4 6h16v14H4zM8 3v4M16 3v4M4 10h16M8 14h3v3H8z',
  notifications: 'M6 10a6 6 0 1 1 12 0c0 4 1.5 5.5 2 6H4c.5-.5 2-2 2-6M10 20a2 2 0 0 0 4 0',
  contracts: 'M6 3h9l4 4v14H6zM15 3v4h4M9 11h6M9 15h4M13.5 18.5l2-2 2 2',
  finance:
    'M12 3v18M16 7.5c0-1.7-1.8-3-4-3s-4 1.3-4 3 1.5 2.6 4 3.2 4 1.5 4 3.3-1.8 3-4 3-4-1.3-4-3',
  reports: 'M4 20h16M7 16v-5M12 16V7M17 16v-8',
  admin: 'M12 3l7 3v5c0 4.6-2.9 8.4-7 10-4.1-1.6-7-5.4-7-10V6zM9.5 12l1.8 1.8 3.4-3.6',
  pipelines: 'M4 7h5v4H4zM15 4h5v4h-5zM15 16h5v4h-5zM9 9h3v-3h3M12 9v9h3',
  audit: 'M12 7v5l3 2M12 21a9 9 0 1 0-9-9 9 9 0 0 0 9 9z',
  tour: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.5 8.5l-2 5-5 2 2-5 5-2z',
};

export function NavIcon({ id }: { id: string }) {
  const path = NAV_ICON_PATHS[id] ?? NAV_ICON_PATHS.dashboard;
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );
}

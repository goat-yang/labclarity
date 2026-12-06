const paths: Record<string, string> = {
  screen: "M3 4h18v13H3zM8 21h8m-4-4v4M6 13l4-4 4 2 4-4",
  home: "M3 10 12 3l9 7v10H3z M9 20v-7h6v7",
  network: "M8 5h8M6 8v8m12-8v8M8 19h8M9 6l6 12M15 6 9 18",
  flask: "M9 3h6m-5 0v7L4 20h16l-6-10V3M7 15h10",
  book: "M12 5C8 2 4 3 3 4v16c3-2 6-2 9 0 3-2 6-2 9 0V4c-3-2-6-2-9 1v15",
  clock: "M12 8v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0",
  help: "M9 8a3 3 0 1 1 5 3c-2 1-2 2-2 3m0 3h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0",
  plus: "M12 5v14M5 12h14",
  chevron: "m9 5 7 7-7 7",
  check: "m5 12 4 4L19 6",
  close: "m6 6 12 12M6 18 18 6",
  search: "M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0",
  shield: "M12 3 4 6v7c0 4 8 8 8 8s8-4 8-8V6z m-4 9 3 3 5-6",
  download: "M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5",
  copy: "M9 9h12v12H9zM15 9V3H3v12h6",
  play: "m8 4 12 8-12 8z",
  spark: "m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3z",
  file: "M5 3h9l5 5v13H5zM14 3v6h5M8 13h8m-8 4h6",
  warning: "m12 3 10 18H2zM12 9v5m0 3h.01",
  undo: "M8 4 3 9l5 5M3 9h10a7 7 0 0 1 0 14",
  trash: "M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
  menu: "M4 6h16M4 12h16M4 18h16",
};
export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name] || paths.network} />
    </svg>
  );
}

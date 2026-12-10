const paths = {
  overview: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  box: "m12 3 9 5-9 5-9-5 9-5Z M3 8v9l9 5 9-5V8 M12 13v9 M7.5 5.5l9 5",
  category: "M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 17h6 M17 14v6",
  truck: "M3 5h11v12H3z M14 9h4l3 4v4h-7 M6 17a2 2 0 1 0 0 .1 M17 17a2 2 0 1 0 0 .1",
  people: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M20 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75",
  purchase: "M3 3h2l2 13h12l2-9H6 M9 21h.01 M18 21h.01 M11 3v7 M8 7l3 3 3-3",
  bill: "M6 3h12v18l-3-2-3 2-3-2-3 2V3Z M9 7h6 M9 11h6 M9 15h3",
  arrow: "M5 12h14 M13 6l6 6-6 6", plus: "M12 5v14 M5 12h14",
  search: "M21 21l-5-5 M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16",
  menu: "M4 6h16 M4 12h16 M4 18h16", close: "m6 6 12 12 M6 18 18 6",
  logout: "M9 4H4v16h5 M9 12h12 M16 7l5 5-5 5", chevron: "m9 5 7 7-7 7",
  check: "m5 12 4 4L19 6", alert: "m12 3 10 18H2L12 3Z M12 9v5 M12 17h.01",
  wallet: "M20 8V5H5a2 2 0 0 1 0-4h13v4 M3 3v16a2 2 0 0 0 2 2h15V8H5 M16 12h5v5h-5z",
};
export default function Icon({ name, size = 20, ...props }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}><path d={paths[name] || paths.box} /></svg>;
}

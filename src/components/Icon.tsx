/** One line-icon family for the whole site: 24-unit grid, round caps, drawn in the text colour. */
const PATHS = {
  home: 'M4 10.8 12 4l8 6.8V19a1.5 1.5 0 0 1-1.5 1.5H15v-5.2H9v5.2H5.5A1.5 1.5 0 0 1 4 19z',
  library: 'M5 4.5h3.5v15H5zM8.5 4.5H12v15H8.5zM14 5.6l3.3-.9 3.7 14.3-3.3.9z',
  wrong: 'M6.5 3.5h11A1.5 1.5 0 0 1 19 5v15.5l-7-4-7 4V5a1.5 1.5 0 0 1 1.5-1.5zM9.8 7.8l4.4 4.4M14.2 7.8l-4.4 4.4',
  chart: 'M4 20h16M6.5 20v-6M12 20V5M17.5 20V10',
  settings: 'M4 7h9M18 7h2M4 17h2M11 17h9M15.5 4.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM8.5 14.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  clock: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7.5V12l3 2',
  calendar: 'M5.5 5h13A2.5 2.5 0 0 1 21 7.5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-11A2.5 2.5 0 0 1 5.5 5zM7.5 3v4m9-4v4M3 10h18M7.5 14h.1m4.4 0h.1m4.4 0h.1m-9.1 3h.1m4.4 0h.1',
  plus: 'M12 4.5v15M4.5 12h15',
  star: 'm12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z',
  bulb: 'M9 17.5h6M10 20.5h4M8.8 14.8A6 6 0 1 1 15.2 14.8c-.5.4-.8.9-.8 1.5v1.2H9.6v-1.2c0-.6-.3-1.1-.8-1.5z',
  pencil: 'm4.5 19.5.9-3.9L16 5a1.8 1.8 0 0 1 2.5 0l.5.5a1.8 1.8 0 0 1 0 2.5L8.4 18.6zM14 7l3 3',
  layers: 'm12 4 8.5 4.3L12 12.6 3.5 8.3zM3.5 12.3 12 16.6l8.5-4.3M3.5 16.2 12 20.5l8.5-4.3',
  shuffle: 'M4 7h3.2c1.5 0 2.8.7 3.7 1.9l2.7 4.2A4.5 4.5 0 0 0 17.3 15H20M4 17h3.2c1.2 0 2.3-.5 3.1-1.3M13.6 8.6A4.5 4.5 0 0 1 17 7h3M17.5 4.5 20 7l-2.5 2.5M17.5 12.5 20 15l-2.5 2.5',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.3 15.3 20 20',
  camera: 'M4.5 8h3l1.6-2.4A1.5 1.5 0 0 1 10.3 5h3.4a1.5 1.5 0 0 1 1.2.6L16.5 8h3A1.5 1.5 0 0 1 21 9.5V18a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18V9.5A1.5 1.5 0 0 1 4.5 8zM12 10.5a3.3 3.3 0 1 0 0 6.6 3.3 3.3 0 0 0 0-6.6z',
  close: 'M7 7l10 10M17 7 7 17',
  right: 'm9.5 5.5 6.5 6.5-6.5 6.5',
  trend: 'm3.5 17 5.7-5.7 3.8 3.8L20.5 7.5M14.5 7.5h6v6',
  up: 'M12 19.5v-15M5.5 11 12 4.5l6.5 6.5',
  left: 'M14.5 5.5 8 12l6.5 6.5',
  check: 'm5 12.8 4.6 4.6L19 7.6',
  choice: 'M11 6.5h9M11 12h9M11 17.5h9M3.8 6.4l1.5 1.6 2.9-3.2M6 10.4a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2zM6 15.9a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2z',
  play: 'M8 5.4v13.2L18.6 12z',
  pause: 'M8.5 5.5v13M15.5 5.5v13',
  step: 'M6 5.8v12.4L14.4 12zM18 5.5v13',
  restart: 'M4.8 12a7.4 7.4 0 1 0 2.5-5.5M4.6 4.2v4h4',
  copy: 'M9.5 8.5h8A1.5 1.5 0 0 1 19 10v9a1.5 1.5 0 0 1-1.5 1.5h-8A1.5 1.5 0 0 1 8 19v-9a1.5 1.5 0 0 1 1.5-1.5zM5 15.5V5A1.5 1.5 0 0 1 6.5 3.5h8',
  lock: 'M7 10.5h10a1.5 1.5 0 0 1 1.5 1.5v6.5A1.5 1.5 0 0 1 17 20H7a1.5 1.5 0 0 1-1.5-1.5V12A1.5 1.5 0 0 1 7 10.5zM8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5',
  flag: 'M6 20.5V4.5M6 5.2c4-2.4 7.5 2.2 12 0v8.4c-4.5 2.2-8-2.4-12 0',
  eye: 'M3 12s3.2-6 9-6 9 6 9 6-3.2 6-9 6-9-6-9-6zM12 9.3a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 0 0 0-5.4z',
  lab: 'M9.2 3.5h5.6M10 3.5v5.7L4.9 18a1.7 1.7 0 0 0 1.5 2.5h11.2a1.7 1.7 0 0 0 1.5-2.5L14 9.2V3.5M7.3 14.5h9.4',
} as const

export type IconName = keyof typeof PATHS

export default function Icon({ name, size, fill }: { name: IconName; /** default: follows the text size */ size?: number; fill?: boolean }) {
  return (
    <svg className={`icon${fill ? ' filled' : ''}`} viewBox="0 0 24 24" style={size ? { width: size, height: size } : undefined} aria-hidden focusable="false">
      <path d={PATHS[name]} />
    </svg>
  )
}

export function Chev() {
  return (
    <span className="chev" aria-hidden>
      <Icon name="right" />
    </span>
  )
}

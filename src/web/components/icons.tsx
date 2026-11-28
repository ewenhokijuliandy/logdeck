const SPRITE_SYMBOLS: readonly string[] = [
  'mark',
  'search',
  'chevron',
  'x',
  'plus',
  'terminal',
  'download',
  'moon',
  'sun',
  'trash',
  'calendar',
  'sort',
  'globe',
  'wrap',
  'autoscroll',
  'copy',
  'isolate',
  'list',
  'settings',
  'help',
  'bookmark',
  'file',
  'retry',
  'check',
  'save',
  'pencil',
  'pause',
  'play',
  'more',
  'diff',
  'prettify',
  'merge',
  'caret',
]

export function Sprite() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }}
      aria-hidden="true"
    >
      <symbol id="i-mark" viewBox="0 0 20 20">
        <path
          d="M5.5 3.5v13"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M10 5.5h5.5M10 10h5.5M10 14.5h3"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          opacity=".55"
          fill="none"
        />
      </symbol>
      <symbol id="i-search" viewBox="0 0 16 16">
        <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.5" fill="none" />
        <path
          d="m10.5 10.5 3 3"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          fill="none"
        />
      </symbol>
      <symbol id="i-chevron" viewBox="0 0 16 16">
        <path
          d="m5 6 3 3 3-3"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </symbol>
      <symbol id="i-x" viewBox="0 0 16 16">
        <path
          d="m4.5 4.5 7 7m0-7-7 7"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          fill="none"
        />
      </symbol>
      <symbol id="i-plus" viewBox="0 0 16 16">
        <path
          d="M8 3.5v9M3.5 8h9"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          fill="none"
        />
      </symbol>
      <symbol id="i-terminal" viewBox="0 0 16 16">
        <path
          d="m3.5 5 3 3-3 3M8.5 11h4"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </symbol>
      <symbol id="i-download" viewBox="0 0 16 16">
        <path
          d="M8 3v6m0 0 2.5-2.5M8 9 5.5 6.5M3.5 11.5v1h9v-1"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </symbol>
      <symbol id="i-moon" viewBox="0 0 16 16">
        <path
          d="M12.8 9.6A5 5 0 0 1 6.4 3.2a5 5 0 1 0 6.4 6.4Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
          fill="none"
        />
      </symbol>
      <symbol id="i-sun" viewBox="0 0 16 16">
        <circle cx="8" cy="8" r="2.6" stroke="currentColor" strokeWidth="1.5" fill="none" />
        <path
          d="M8 2.2v1.2M8 12.6v1.2M2.2 8h1.2M12.6 8h1.2M3.9 3.9l.9.9M11.2 11.2l.9.9M12.1 3.9l-.9.9M4.8 11.2l-.9.9"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          fill="none"
        />
      </symbol>
      <symbol id="i-trash" viewBox="0 0 16 16">
        <path
          d="M3.5 5h9M6 5V3.5h4V5M5 5l.5 8h5L11 5M7 7.5v3M9 7.5v3"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </symbol>
      <symbol id="i-calendar" viewBox="0 0 16 16">
        <rect
          x="2.5"
          y="3.5"
          width="11"
          height="10"
          rx="1.5"
          stroke="currentColor"
          strokeWidth="1.5"
          fill="none"
        />
        <path
          d="M2.5 6.5h11M5.5 2.5v2M10.5 2.5v2"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          fill="none"
        />
      </symbol>
      <symbol id="i-sort" viewBox="0 0 16 16">
        <path
          d="M4 4v8M4 12l-2-2M4 12l2-2M12 12V4M12 4l-2 2M12 4l2 2"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </symbol>
      <symbol id="i-globe" viewBox="0 0 16 16">
        <circle cx="8" cy="8" r="5.3" stroke="currentColor" strokeWidth="1.5" fill="none" />
        <path
          d="M2.7 8h10.6M8 2.7c1.6 1.5 2.4 3.3 2.4 5.3s-.8 3.8-2.4 5.3C6.4 11.8 5.6 10 5.6 8s.8-3.8 2.4-5.3Z"
          stroke="currentColor"
          strokeWidth="1.5"
          fill="none"
        />
      </symbol>
      <symbol id="i-wrap" viewBox="0 0 16 16">
        <path
          d="M3 4.5h10M3 8h7a2.5 2.5 0 0 1 0 5H7M8.5 11 6.5 13l2 2M3 11.5h2"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </symbol>
      <symbol id="i-autoscroll" viewBox="0 0 16 16">
        <path
          d="M8 3v7m0 0 2.5-2.5M8 10 5.5 7.5M3.5 13h9"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </symbol>
      <symbol id="i-copy" viewBox="0 0 16 16">
        <rect
          x="5.5"
          y="5.5"
          width="7"
          height="7"
          rx="1"
          stroke="currentColor"
          strokeWidth="1.5"
          fill="none"
        />
        <path
          d="M10.5 5.5v-1a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h1"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          fill="none"
        />
      </symbol>
      <symbol id="i-isolate" viewBox="0 0 16 16">
        <circle cx="8" cy="8" r="4.5" stroke="currentColor" strokeWidth="1.5" fill="none" />
        <path
          d="M8 1.5v3M8 11.5v3M1.5 8h3M11.5 8h3"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          fill="none"
        />
      </symbol>
      <symbol id="i-list" viewBox="0 0 16 16">
        <path
          d="M5 4.5h8M5 8h8M5 11.5h8M2.5 4.5h.01M2.5 8h.01M2.5 11.5h.01"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          fill="none"
        />
      </symbol>
      <symbol id="i-settings" viewBox="0 0 16 16">
        <path
          d="M2.5 4.5h2.2M8.3 4.5h5.2M2.5 8h5.2M11.7 8h1.8M2.5 11.5h2.2M8.3 11.5h5.2"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="6.2" cy="4.5" r="1.4" stroke="currentColor" strokeWidth="1.5" fill="none" />
        <circle cx="9.5" cy="8" r="1.4" stroke="currentColor" strokeWidth="1.5" fill="none" />
        <circle cx="6.2" cy="11.5" r="1.4" stroke="currentColor" strokeWidth="1.5" fill="none" />
      </symbol>
      <symbol id="i-help" viewBox="0 0 16 16">
        <circle cx="8" cy="8" r="5.3" stroke="currentColor" strokeWidth="1.5" fill="none" />
        <path
          d="M6.4 6.1a1.7 1.7 0 1 1 2.3 1.6c-.5.2-.7.6-.7 1.1v.3M8 11.4h.01"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          fill="none"
        />
      </symbol>
      <symbol id="i-bookmark" viewBox="0 0 16 16">
        <path
          d="M4.5 2.8h7v10.4L8 10.6l-3.5 2.6V2.8Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
          fill="none"
        />
      </symbol>
      <symbol id="i-file" viewBox="0 0 16 16">
        <path
          d="M4.5 2.5h4.2L11.5 5v8.5h-7V2.5Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
          fill="none"
        />
        <path
          d="M8.5 2.7V5.3h2.7"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
          fill="none"
        />
      </symbol>
      <symbol id="i-retry" viewBox="0 0 16 16">
        <path
          d="M12.5 8a4.5 4.5 0 1 1-1.6-3.4M12.8 2.8v2.6h-2.6"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </symbol>
      <symbol id="i-check" viewBox="0 0 16 16">
        <path
          d="m3.5 8.5 3 3 6-7"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </symbol>
      <symbol id="i-save" viewBox="0 0 16 16">
        <path
          d="M3 3.5h8.2L13 5.3v7.2H3V3.5Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
          fill="none"
        />
        <path
          d="M5.5 3.5v3.2h5V3.5M5.5 12.5v-3.2h5v3.2"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
          fill="none"
        />
      </symbol>
      <symbol id="i-pencil" viewBox="0 0 16 16">
        <path
          d="M3 13h2.4L13 5.4 10.6 3 3 10.6V13Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
          fill="none"
        />
        <path
          d="m9.6 4 2.4 2.4"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          fill="none"
        />
      </symbol>
      <symbol id="i-pause" viewBox="0 0 16 16">
        <path
          d="M6 3.5v9M10 3.5v9"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          fill="none"
        />
      </symbol>
      <symbol id="i-play" viewBox="0 0 16 16">
        <path
          d="M5.5 3.5 12 8l-6.5 4.5v-9Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
          fill="none"
        />
      </symbol>
      <symbol id="i-more" viewBox="0 0 16 16">
        <circle cx="3.2" cy="8" r="1" fill="currentColor" />
        <circle cx="8" cy="8" r="1" fill="currentColor" />
        <circle cx="12.8" cy="8" r="1" fill="currentColor" />
      </symbol>
      <symbol id="i-merge" viewBox="0 0 16 16">
        <path
          d="M3 3v3.2c0 1.6 1.3 2.9 2.9 2.9h4.2c1.6 0 2.9 1.3 2.9 2.9V13"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <path
          d="M13 3v3.2c0 1.6-1.3 2.9-2.9 2.9H5.9C4.3 9.1 3 10.4 3 12V13"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          opacity=".55"
        />
      </symbol>
      <symbol id="i-caret" viewBox="0 0 10 6">
        <path
          d="m1 1 4 4 4-4"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </symbol>
      <symbol id="i-diff" viewBox="0 0 16 16">
        <rect
          x="2.5"
          y="3"
          width="5"
          height="10"
          rx="1"
          stroke="currentColor"
          strokeWidth="1.5"
          fill="none"
        />
        <rect
          x="8.5"
          y="3"
          width="5"
          height="10"
          rx="1"
          stroke="currentColor"
          strokeWidth="1.5"
          fill="none"
        />
        <path
          d="M4.3 6.2h1.4M4.3 8.4h1.4M11 6.2h1.4M11 8.4h1.4"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinecap="round"
          fill="none"
        />
      </symbol>
      <symbol id="i-prettify" viewBox="0 0 16 16">
        <path
          d="M6.2 2.2c-1.7 0-1.7 2.3-1.7 3.2 0 1.1-.4 1.5-1.5 1.8 1.1.3 1.5.7 1.5 1.8 0 .9 0 4.8 1.7 4.8M9.8 2.2c1.7 0 1.7 2.3 1.7 3.2 0 1.1.4 1.5 1.5 1.8-1.1.3-1.5.7-1.5 1.8 0 .9 0 4.8-1.7 4.8"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </symbol>
    </svg>
  )
}

export function Icon({ name }: { name: (typeof SPRITE_SYMBOLS)[number] }) {
  return (
    <svg aria-hidden="true">
      <use href={`#i-${name}`} />
    </svg>
  )
}

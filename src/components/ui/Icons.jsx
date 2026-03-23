/**
 * Inline SVG icon set – zero external dependency.
 * All icons share the same base <svg> wrapper.
 */

function Icon({ d, size = 20, className = '', style = {} }) {
  return (
    <svg
      width={size} height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
    >
      {Array.isArray(d)
        ? d.map((path, i) => <path key={i} d={path} />)
        : <path d={d} />}
    </svg>
  )
}

export const Sparkles     = p => <Icon {...p} d="M12 3l1.88 5.76H20l-4.94 3.59 1.88 5.76L12 14.52l-4.94 3.59 1.88-5.76L4 8.76h6.12z" />
export const Send         = p => <Icon {...p} d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
export const Plus         = p => <Icon {...p} d="M12 5v14M5 12h14" />
export const Rocket       = p => <Icon {...p} d={["M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z","M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z","M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0","M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"]} />
export const Target       = p => <Icon {...p} d="M12 12m-10 0a10 10 0 1 0 20 0a10 10 0 1 0-20 0M12 12m-6 0a6 6 0 1 0 12 0a6 6 0 1 0-12 0M12 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0" />
export const TrendingUp   = p => <Icon {...p} d="M23 6l-9.5 9.5-5-5L1 18M17 6h6v6" />
export const Zap          = p => <Icon {...p} d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
export const BookOpen     = p => <Icon {...p} d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2zM22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
export const FileText     = p => <Icon {...p} d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8" />
export const BarChart     = p => <Icon {...p} d="M12 20V10M18 20V4M6 20v-4" />
export const Copy         = p => <Icon {...p} d="M20 9H11a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2zM5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
export const Check        = p => <Icon {...p} d="M20 6L9 17l-5-5" />
export const X            = p => <Icon {...p} d="M18 6L6 18M6 6l12 12" />
export const ArrowRight   = p => <Icon {...p} d="M5 12h14M12 5l7 7-7 7" />
export const ArrowLeft    = p => <Icon {...p} d="M19 12H5M12 19l-7-7 7-7" />
export const RefreshCw    = p => <Icon {...p} d="M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
export const Loader       = p => <Icon {...p} d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
export const MessageSquare= p => <Icon {...p} d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
export const Award        = p => <Icon {...p} d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
export const Eye          = p => <Icon {...p} d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />
export const Lightbulb    = p => <Icon {...p} d="M9 18h6M10 22h4M12 2a7 7 0 0 1 7 7c0 2.38-1.19 4.47-3 5.74V17a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1v-2.26C6.19 13.47 5 11.38 5 9a7 7 0 0 1 7-7z" />
export const Save         = p => <Icon {...p} d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2zM17 21v-8H7v8M7 3v5h8" />
export const Trash        = p => <Icon {...p} d="M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
export const DollarSign   = p => <Icon {...p} d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
export const Palette      = p => <Icon {...p} d="M12 2a10 10 0 0 0-10 10c0 5.52 4.48 10 10 10a2.5 2.5 0 0 0 2.5-2.5c0-.6-.24-1.18-.63-1.59-.38-.42-.6-.97-.6-1.56a2.5 2.5 0 0 1 2.5-2.5h1.5c3.04 0 5.5-2.46 5.5-5.5A8.5 8.5 0 0 0 12 2z" />

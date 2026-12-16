/** Small Parcelo delivery van, facing right, with speed lines behind it. */
export function DeliveryTruck({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 66 32" aria-hidden="true" className={className}>
      <g strokeLinecap="round" strokeWidth="2.4" className="stroke-brand-600">
        <path d="M2 10h9M0 16h11M4 22h7" />
      </g>
      <rect x="15" y="3" width="31" height="21" rx="3" className="fill-navy-900" />
      <rect x="15" y="15" width="31" height="3" className="fill-brand-600" />
      <path d="M46 9h9l7 8v7H46z" className="fill-navy-700" />
      <path d="M49 11.5h4.8l4.6 5.5H49z" className="fill-white/85" />
      <g className="fill-navy-950">
        <circle cx="23" cy="25.5" r="4.5" />
        <circle cx="53" cy="25.5" r="4.5" />
      </g>
      <g className="fill-white">
        <circle cx="23" cy="25.5" r="1.7" />
        <circle cx="53" cy="25.5" r="1.7" />
      </g>
    </svg>
  );
}

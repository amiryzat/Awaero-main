// The Awaero mark as vector paths: no background, and it takes the text colour.
export default function Logo({ width, className }: { width?: number; className?: string }) {
  return (
    <svg className={className} width={width} viewBox="0 0 462 410" fill="currentColor" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path d="M0 410L253 0H335Q364 0 364 31V185H350V84C350 74 338 71 333 80L130 410Z" />
      <path transform="translate(254 214)" d="M104 0C108 52 151 96 208 98C151 100 108 144 104 196C100 144 57 100 0 98C57 96 100 52 104 0Z" />
    </svg>
  );
}

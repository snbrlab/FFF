// 멤버마다 고정된 색 (members 배열 순서). 누가 고쳤는지 한눈에.
export const colorOf = (name: string, members: string[]) => `var(--color-m${Math.max(0, members.indexOf(name)) % 6})`;
export const unitOf = (name: string, members: string[]) => 301 + Math.max(0, members.indexOf(name)); // 301호부터
export function Who({ name, members, className = "", unit = false }: { name: string; members: string[]; className?: string; unit?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1 font-semibold ${className}`}>
      <i className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: colorOf(name, members) }} />{unit && <span className="text-ink/45">{unitOf(name, members)}호</span>}{name}
    </span>
  );
}

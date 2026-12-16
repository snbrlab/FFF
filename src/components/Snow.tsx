// 내리는 눈 (크리스마스 철): 감싼 칸 안에서만, 누르는 데 방해 안 되게(pointer-events none). 모션 줄이기면 그 자리에 멈춘 눈
const FLAKES = Array.from({ length: 28 }, (_, i) => ({ x: (i * 37) % 100, d: 7 + (i % 5) * 1.6, delay: -((i * 1.9) % 12), s: 2 + (i % 3) * 1.2, o: 0.55 + (i % 4) * 0.1 }));
export default function Snow({ count = 28, className = "", big = 1 }: { count?: number; className?: string; big?: number }) {
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {FLAKES.slice(0, count).map((f, i) => (
        <span key={i} className="snowflake absolute rounded-full bg-white" style={{ left: `${f.x}%`, top: `${(i * 23) % 100}%`, width: f.s * big, height: f.s * big, opacity: f.o,
          animationDuration: `${f.d}s, ${2.5 + (i % 3)}s`, animationDelay: `${f.delay}s, ${-(i % 4)}s`, boxShadow: "0 0 0 .5px rgba(106,127,156,.35), 0 0 3px rgba(106,127,156,.25)" }} />))}
    </div>);
}

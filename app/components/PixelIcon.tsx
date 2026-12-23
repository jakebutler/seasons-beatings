/** Seven-pixel glyphs, drawn as crisp rectangles in the current colour. */
const GLYPHS = {
  check: ["......#", ".....##", "#...##.", "##.##..", ".###...", "..#....", "......."],
  cross: ["#.....#", "##...##", ".##.##.", "..###..", ".##.##.", "##...##", "#.....#"],
  play: ["##.....", "####...", "######.", "#######", "######.", "####...", "##....."],
  dots: [".......", ".......", ".......", "#..#..#", ".......", ".......", "......."],
  stop: [".......", ".#####.", ".#####.", ".#####.", ".#####.", ".#####.", "......."],
  skip: [".......", "#...#..", "##..##.", "#######", "##..##.", "#...#..", "......."],
  sound: ["...#..#", "..##.#.", "####..#", "####..#", "####..#", "..##.#.", "...#..#"],
  mute: ["...#...", "..##...", "####.#.", "#######", "####.#.", "..##...", "...#..."],
} as const;

export type PixelGlyph = keyof typeof GLYPHS;

export function PixelIcon({ name, className }: { name: PixelGlyph; className?: string }) {
  const rects: { x: number; y: number; w: number }[] = [];
  GLYPHS[name].forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      if (row[x] !== "#") {
        x++;
        continue;
      }
      const start = x;
      while (row[x] === "#") x++;
      rects.push({ x: start, y, w: x - start });
    }
  });
  return (
    <svg className={className} viewBox="0 0 7 7" shapeRendering="crispEdges" fill="currentColor" aria-hidden>
      {rects.map((r) => (
        <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={r.w} height={1} />
      ))}
    </svg>
  );
}

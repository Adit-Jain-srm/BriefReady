/** The desk light, distant contour lines and moving ink trails share one plane. */
const paths = Array.from({ length: 46 }, (_, i) => {
  const v = i / 45;
  return [
    "M -120 " + (615 + i * 8),
    "C 220 " +
      (420 + i * 22) +
      " 320 " +
      (1300 - i * 5) +
      " 690 " +
      (640 + i * 6),
    "S " + (850 + i * 16) + " " + (40 + i * 15) + " 1170 " + (300 + i * 8),
    "S " +
      (1350 - 100 * v) +
      " " +
      (-180 + i * 19) +
      " 1670 " +
      (-110 + i * 13),
  ].join(" ");
});

export function TraceField() {
  return (
    <div className="trace-field" aria-hidden="true">
      <div className="trace-light" />
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        fill="none"
        className="trace-lines"
      >
        <defs>
          <linearGradient id="field-stroke" x1="0" x2="1" y1="0" y2="0">
            <stop stopColor="#d7ff92" stopOpacity=".18" />
            <stop offset=".24" stopColor="#a9ef95" stopOpacity=".035" />
            <stop offset=".62" stopColor="#b8ed8b" stopOpacity=".34" />
            <stop offset="1" stopColor="#a6da94" stopOpacity=".19" />
          </linearGradient>
        </defs>
        <g stroke="url(#field-stroke)" strokeWidth=".8">
          {paths.map((d, i) => (
            <path d={d} key={i} />
          ))}
        </g>
        {[3, 12, 24, 35, 41].map((i) => (
          <path
            key={i}
            d={paths[i]}
            className="trace-signal"
            pathLength="1000"
            style={{ animationDelay: "-" + i * 0.67 + "s" }}
          />
        ))}
      </svg>
      <div className="trace-grain" />
    </div>
  );
}

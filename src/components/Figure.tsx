import { useEffect, useId, useRef, useState } from "react";
import mermaid from "mermaid";
import DOMPurify from "dompurify";
import type { Diagram } from "../content/types";
mermaid.initialize({
  startOnLoad: false,
  htmlLabels: false,
  securityLevel: "strict",
  theme: "neutral",
  fontFamily: "sans-serif",
  maxTextSize: 50000,
  suppressErrorRendering: true,
  secure: [
    "securityLevel",
    "startOnLoad",
    "maxTextSize",
    "theme",
    "fontFamily",
  ],
  flowchart: { htmlLabels: false },
});
// Rewrite CSS selectors, marker references and element IDs together.
function scopeSvg(svg: string, suffix: string) {
  const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  if (!ids.length) return svg;
  const pattern = ids
    .sort((a, b) => b.length - a.length)
    .map((id) => id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|");
  return svg.replace(new RegExp(pattern, "g"), (id) => `${id}-${suffix}`);
}
let serial = 0;
export default function Figure({
  diagram: d,
  explanations = {},
  showCaption = true,
}: {
  diagram: Diagram;
  explanations?: Record<string, string>;
  showCaption?: boolean;
}) {
  const ref = useRef<HTMLElement>(null),
    dialog = useRef<HTMLDialogElement>(null),
    trigger = useRef<HTMLButtonElement>(null);
  const [near, setNear] = useState(false),
    [svg, setSvg] = useState(""),
    [error, setError] = useState(""),
    [zoom, setZoom] = useState(1),
    [expanded, setExpanded] = useState(false),
    [detail, setDetail] = useState("");
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(
    null,
  );
  const uid = useId().replace(/:/g, "");
  useEffect(() => {
    const o = new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting)) {
          setNear(true);
          o.disconnect();
        }
      },
      { rootMargin: "200px" },
    );
    if (ref.current) o.observe(ref.current);
    return () => o.disconnect();
  }, []);
  useEffect(() => {
    if (!near) return;
    let active = true;
    const run = async () => {
      try {
        if (
          /%%\s*\{|^\s*---|\bclick\s|https?:|javascript:|<\s*(?:script|iframe|img)/im.test(
            d.source,
          )
        )
          throw Error("图包含不允许的外部配置、资源或交互");
        const result = await mermaid.render(
          `figure-${uid}-${++serial}`,
          d.source,
        );
        if (active)
          setSvg(
            DOMPurify.sanitize(result.svg, {
              USE_PROFILES: { svg: true, svgFilters: true },
              FORBID_TAGS: ["foreignObject", "image", "a"],
            }),
          );
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "图解解析失败");
      }
    };
    run();
    return () => {
      active = false;
    };
  }, [near, d.source, uid]);
  useEffect(() => {
    if (expanded && !dialog.current?.open) dialog.current?.showModal();
  }, [expanded]);
  const close = () => {
    dialog.current?.close();
    setExpanded(false);
    setOffset({ x: 0, y: 0 });
    trigger.current?.focus();
  };
  const art = (suffix: string) => (
    <div
      className="art"
      onClick={(e) => {
        const node = (e.target as Element).closest(".node");
        if (node) {
          const key = Object.keys(explanations).find((k) =>
            node.id.includes(`flowchart-${k}-`),
          );
          if (key) setDetail(explanations[key]);
        }
      }}
    >
      <div
        role="img"
        aria-label={d.title}
        style={{
          transform: `translate(${expanded ? offset.x : 0}px,${expanded ? offset.y : 0}px) scale(${zoom})`,
          transformOrigin: "center",
        }}
        dangerouslySetInnerHTML={{
          __html: scopeSvg(svg, suffix),
        }}
      />
    </div>
  );
  const controls = (
    <div className="figure-tools">
      <button
        onClick={() => setZoom((z) => Math.max(0.4, z - 0.2))}
        aria-label={`缩小 ${d.title}`}
      >
        −
      </button>
      <output>{Math.round(zoom * 100)}%</output>
      <button
        onClick={() => setZoom((z) => Math.min(3, z + 0.2))}
        aria-label={`放大 ${d.title}`}
      >
        ＋
      </button>
      <button
        onClick={() => {
          setZoom(1);
          setOffset({ x: 0, y: 0 });
        }}
      >
        复位
      </button>
    </div>
  );
  return (
    <figure ref={ref} id={`figure-${d.localId}`} className="figure">
      <figcaption>
        <strong>{d.title}</strong>
        <span>MERMAID</span>
      </figcaption>
      {error ? (
        <div role="alert">
          图解无法显示：{error}
          <details>
            <summary>查看源码</summary>
            <pre>{d.source}</pre>
          </details>
        </div>
      ) : svg ? (
        art("inline")
      ) : (
        <div className="placeholder">图解将在接近阅读位置时加载…</div>
      )}
      <div className="figure-bottom">
        {controls}
        <button ref={trigger} onClick={() => setExpanded(true)}>
          展开阅读 ↗
        </button>
      </div>
      {showCaption && <p className="caption">{d.caption}</p>}
      {Object.keys(explanations).length > 0 && (
        <div className="explanations">
          <span>节点解释：</span>
          {Object.keys(explanations).map((k) => (
            <button key={k} onClick={() => setDetail(explanations[k])}>
              {k}
            </button>
          ))}
          {detail && <p role="status">{detail}</p>}
        </div>
      )}
      {expanded && (
        <dialog
          ref={dialog}
          onCancel={(e) => {
            e.preventDefault();
            close();
          }}
          aria-label={d.title}
        >
          <div className="modal-head">
            <h2>{d.title}</h2>
            <button onClick={close} autoFocus>
              关闭 ×
            </button>
          </div>
          <div
            className="pan"
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              drag.current = {
                x: e.clientX,
                y: e.clientY,
                ox: offset.x,
                oy: offset.y,
              };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (drag.current)
                setOffset({
                  x: drag.current.ox + e.clientX - drag.current.x,
                  y: drag.current.oy + e.clientY - drag.current.y,
                });
            }}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
          >
            {svg ? art("modal") : <p>{error || "正在加载图解"}</p>}
          </div>
          {controls}
          <p>{d.caption}</p>
          {Object.entries(explanations).map(([k, v]) => (
            <p key={k}>
              <b>{k}</b> · {v}
            </p>
          ))}
        </dialog>
      )}
    </figure>
  );
}

import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import db from "virtual:content";
import Figure from "./components/Figure";
import type { Note } from "./content/types";
import "./styles/main.css";
const title = (id: string) => db.notes.find((n) => n.id === id)?.title || id;
const href = (id: string, path?: string, figure?: string) =>
  `#/note/${encodeURIComponent(id)}${path || figure ? "?" + new URLSearchParams({ ...(path ? { path } : {}), ...(figure ? { figure } : {}) }) : ""}`;
function App() {
  const [hash, setHash] = useState(location.hash || "#/"),
    [q, setQ] = useState(""),
    [subject, setSubject] = useState(""),
    [drawer, setDrawer] = useState(false),
    [limit, setLimit] = useState(12);
  useEffect(() => {
    const f = () => {
      setHash(location.hash || "#/");
      setDrawer(false);
    };
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);
  const [route, query = ""] = hash.slice(1).split("?"),
    params = new URLSearchParams(query);
  const note = db.notes.find(
    (n) => route === `/note/${encodeURIComponent(n.id)}`,
  );
  const wantedPath = params.get("path"),
    context = db.paths.find(
      (p) => p.id === wantedPath && note && p.steps.includes(note.id),
    );
  const subjectFilter =
    route === "/diagrams" ? params.get("subject") || subject : subject;
  useEffect(() => {
    const f = params.get("figure");
    if (note) {
      try {
        localStorage.setItem(
          "zhiye:last",
          href(note.id, context?.id, f || undefined),
        );
      } catch {}
      if (f) {
        let tries = 0;
        const t = setInterval(() => {
          const el = document.getElementById(`figure-${f}`);
          if (el) {
            el.scrollIntoView({ block: "start" });
            clearInterval(t);
          } else if (++tries > 20) clearInterval(t);
        }, 100);
        return () => clearInterval(t);
      }
    }
  }, [hash]);
  const matches = (n: Note) =>
    [n.title, ...(n.aliases || []), n.body, ...n.diagrams.map((f) => f.title)]
      .join(" ")
      .toLowerCase()
      .includes(q.toLowerCase());
  const results = db.notes
    .filter(
      (n) =>
        (!subjectFilter || n.subjects.includes(subjectFilter)) && matches(n),
    )
    .sort(
      (a, b) =>
        Number(b.title.includes(q) || b.aliases?.includes(q)) -
        Number(a.title.includes(q) || a.aliases?.includes(q)),
    );
  function linked(body: string) {
    return body.replace(
      /(```[\s\S]*?```|`[^`]*`)|(\[\[([a-z][a-z0-9-]*)(?:#([a-z][a-z0-9-]*))?(?:\|([^\]]+))?\]\])/g,
      (full, code, _link, id, fig, label) =>
        code ||
        `[${label || title(id)}](${href(id, context?.steps.includes(id) ? context.id : undefined, fig)})`,
    );
  }
  function reader(n: Note) {
    return (
      <Markdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        urlTransform={(url) =>
          /^(?:#|https?:\/\/|mailto:)/.test(url) || n.assets[url] ? url : ""
        }
        components={{
          h3: ({ children }) =>
            String(children).startsWith("图 · ") ? null : <h3>{children}</h3>,
          pre: ({ children }) => <>{children}</>,
          code: ({ className, children, node }) => {
            if (className === "language-mermaid") {
              const f = n.diagrams.find(
                (f) => f.sourceLine === node?.position?.start.line,
              );
              return f ? (
                <Figure
                  key={f.id}
                  diagram={f}
                  showCaption={false}
                  explanations={n.explanations?.[f.localId]}
                />
              ) : null;
            }
            return <code className={className}>{children}</code>;
          },
          img: ({ src, alt }) =>
            n.assets[src || ""] ? (
              <img
                src={n.assets[src || ""]}
                alt={alt || "笔记配图"}
                loading="lazy"
              />
            ) : (
              <span>配图不可用</span>
            ),
          a: ({ href, children }) => (
            <a
              href={href}
              rel="noreferrer"
              target={href?.startsWith("http") ? "_blank" : undefined}
            >
              {children}
            </a>
          ),
        }}
      >
        {linked(n.body)}
      </Markdown>
    );
  }
  const filters = (
    <div className="filters">
      <label className="search">
        ⌕{" "}
        <input
          aria-label="搜索笔记"
          placeholder="搜索标题、别名、正文或图名"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setLimit(12);
          }}
        />
        {q && (
          <button onClick={() => setQ("")} aria-label="清除搜索">
            ×
          </button>
        )}
      </label>
      <select
        aria-label="学科筛选"
        value={subjectFilter}
        onChange={(e) => {
          setSubject(e.target.value);
          setLimit(12);
          if (route === "/diagrams")
            location.hash = `/diagrams${e.target.value ? "?subject=" + e.target.value : ""}`;
        }}
      >
        <option value="">全部学科</option>
        {db.subjects.map((s) => (
          <option key={s.id} value={s.id}>
            {s.title}
          </option>
        ))}
      </select>
    </div>
  );
  const navigation = (
    <>
      <h2>学习目录</h2>
      {db.subjects.map((s) => (
        <section key={s.id}>
          <h3>{s.title}</h3>
          {db.paths
            .filter((p) => p.subject === s.id)
            .map((p) => (
              <div className="toc-path" key={p.id}>
                <b>{p.title}</b>
                <small>
                  {p.done.length} / {p.steps.length} 已完成
                </small>
                {p.steps.map((id, i) => (
                  <a
                    aria-current={
                      note?.id === id && context?.id === p.id
                        ? "page"
                        : undefined
                    }
                    key={id}
                    href={href(id, p.id)}
                  >
                    <span>
                      {p.done.includes(id)
                        ? "✓"
                        : String(i + 1).padStart(2, "0")}
                    </span>
                    {title(id)}
                  </a>
                ))}
              </div>
            ))}
        </section>
      ))}
    </>
  );
  return (
    <>
      <header>
        <a className="brand" href="#/">
          <span className="brand-icon">知</span>
          <b>知页</b>
          <small>让知识彼此连接</small>
        </a>
        <nav aria-label="主导航">
          <a aria-current={route === "/" ? "page" : undefined} href="#/">
            学习入口
          </a>
          <a
            aria-current={route === "/diagrams" ? "page" : undefined}
            href="#/diagrams"
          >
            图解索引
          </a>
        </nav>
        <span className="local">● 本地笔记</span>
      </header>
      {note ? (
        <div className="reading-layout">
          <aside className={`sidebar ${drawer ? "open" : ""}`}>
            {navigation}
          </aside>
          <main className="note-main">
            <button
              className="drawer-button"
              onClick={() => setDrawer(!drawer)}
              aria-expanded={drawer}
            >
              {drawer ? "关闭目录" : "☰ 学习目录"}
            </button>
            {wantedPath && !context && (
              <p role="status" className="notice">
                路线无效或不包含本篇，已切换为独立阅读。
              </p>
            )}
            {params.get("figure") &&
              !note.diagrams.some(
                (f) => f.localId === params.get("figure"),
              ) && <p role="status">图解定位不存在，请从本页目录选择。</p>}
            <div className="breadcrumb">
              <a href="#/">学习入口</a> / {context?.title || "独立阅读"}
            </div>
            <div className="eyebrow">
              {note.subjects
                .map((id) => db.subjects.find((s) => s.id === id)?.title)
                .join(" · ")}
            </div>
            <h1>{note.title}</h1>
            <div className="note-meta">
              {note.tags?.map((t) => (
                <span key={t}># {t}</span>
              ))}
              <span>Markdown · 本地只读</span>
            </div>
            <article>{reader(note)}</article>
            {context && (
              <nav className="pagination" aria-label="路线前后篇">
                {(() => {
                  const i = context.steps.indexOf(note.id);
                  return (
                    <>
                      {i > 0 ? (
                        <a href={href(context.steps[i - 1], context.id)}>
                          ← {title(context.steps[i - 1])}
                        </a>
                      ) : (
                        <span>路线起点</span>
                      )}
                      {i < context.steps.length - 1 ? (
                        <a href={href(context.steps[i + 1], context.id)}>
                          {title(context.steps[i + 1])} →
                        </a>
                      ) : (
                        <a href="#/">返回学习入口 →</a>
                      )}
                    </>
                  );
                })()}
              </nav>
            )}
          </main>
          <aside className="margin">
            <p className="eyebrow">本页图解</p>
            {note.diagrams.map((f) => (
              <a key={f.id} href={href(note.id, context?.id, f.localId)}>
                {f.title}
              </a>
            ))}
            <p className="eyebrow">反向链接</p>
            {note.backlinks.length ? (
              note.backlinks.map((id) => (
                <a
                  key={id}
                  href={href(
                    id,
                    context?.steps.includes(id) ? context.id : undefined,
                  )}
                >
                  {title(id)} ↗
                </a>
              ))
            ) : (
              <small>暂无引用</small>
            )}
          </aside>
        </div>
      ) : route === "/" || route === "/diagrams" ? (
        <main className="overview">
          <div className="eyebrow">ZHIYE / YOUR KNOWLEDGE, CONNECTED</div>
          <h1>
            {route === "/diagrams"
              ? "从一张图，回到一个想法。"
              : "把零散的理解，连成自己的知识。"}
          </h1>
          <p className="intro">
            {route === "/diagrams"
              ? "图解来自原始笔记。沿着关系阅读，再回到问题本身。"
              : "沿着一条路线继续探索，也让不同学科的知识在这里相遇。"}
          </p>
          {filters}
          {route === "/diagrams" ? (
            <>
              <div className="section-title">
                <h2>图解索引</h2>
                <span>
                  {
                    db.diagrams.filter(
                      (f) =>
                        (!subjectFilter ||
                          f.subjects.includes(subjectFilter)) &&
                        [f.title, title(f.note), f.source]
                          .join(" ")
                          .includes(q),
                    ).length
                  }{" "}
                  张图
                </span>
              </div>
              <div className="diagram-grid">
                {db.diagrams
                  .filter(
                    (f) =>
                      (!subjectFilter || f.subjects.includes(subjectFilter)) &&
                      [f.title, title(f.note), f.source].join(" ").includes(q),
                  )
                  .slice(0, limit)
                  .map((f) => (
                    <section key={f.id}>
                      <a
                        className="diagram-link"
                        href={href(f.note, undefined, f.localId)}
                      >
                        {f.title} ↗
                      </a>
                      <small>
                        来自 {title(f.note)} ·{" "}
                        {f.subjects
                          .map(
                            (id) => db.subjects.find((s) => s.id === id)?.title,
                          )
                          .join(" / ")}
                      </small>
                      <Figure diagram={f} />
                    </section>
                  ))}
              </div>
              {limit < db.diagrams.length && (
                <button onClick={() => setLimit((v) => v + 12)}>
                  加载更多图解
                </button>
              )}
            </>
          ) : q ? (
            <>
              <h2>搜索结果 · {results.length}</h2>
              {results.map((n) => (
                <a className="result" key={n.id} href={href(n.id)}>
                  <b>{n.title}</b>
                  <span>
                    {n.subjects.join(" · ")} / {n.id}
                  </span>
                  <p>{n.body.slice(0, 130)}</p>
                </a>
              ))}
              {!results.length && (
                <p>
                  没有找到笔记。
                  <button
                    onClick={() => {
                      setQ("");
                      setSubject("");
                    }}
                  >
                    清除条件
                  </button>
                </p>
              )}
            </>
          ) : (
            <>
              {db.subjects
                .filter((s) => !subject || s.id === subject)
                .map((s, i) => (
                  <section className="subject-section" key={s.id}>
                    <div className="section-title">
                      <h2>
                        <span className="number">0{i + 1}</span>
                        {s.title}
                      </h2>
                      <span>
                        {
                          db.notes.filter((n) => n.subjects.includes(s.id))
                            .length
                        }{" "}
                        篇笔记 ·{" "}
                        {
                          db.diagrams.filter((f) => f.subjects.includes(s.id))
                            .length
                        }{" "}
                        张图解
                      </span>
                    </div>
                    {db.paths.filter((p) => p.subject === s.id).length ? (
                      db.paths
                        .filter((p) => p.subject === s.id)
                        .map((p) => (
                          <div className="path-row" key={p.id}>
                            <div>
                              <div className="path-label">学习路线</div>
                              <h3>{p.title}</h3>
                              <p className="next-question">
                                下次的问题 ·{" "}
                                {p.next_question || "记录一个想继续探索的问题"}
                              </p>
                              <div className="steps">
                                {p.steps.map((id) => (
                                  <a key={id} href={href(id, p.id)}>
                                    {p.done.includes(id) ? "✓" : "○"}{" "}
                                    {title(id)}
                                  </a>
                                ))}
                              </div>
                            </div>
                            <div className="progress">
                              <span>
                                <b>{p.done.length}</b> / {p.steps.length} 已完成
                              </span>
                              <progress
                                value={p.done.length}
                                max={p.steps.length || 1}
                              />
                              <a
                                className="primary"
                                href={
                                  p.current
                                    ? href(p.current, p.id)
                                    : p.steps.length
                                      ? href(p.steps[0], p.id)
                                      : "#/"
                                }
                              >
                                {p.current ? "继续学习" : "回顾路线"} →
                              </a>
                              {p.current && (
                                <small>当前 · {title(p.current)}</small>
                              )}
                            </div>
                          </div>
                        ))
                    ) : (
                      <p>
                        这个学科还没有路线。在 content/paths/{s.id}/ 创建
                        Markdown 路线即可开始。
                      </p>
                    )}
                  </section>
                ))}
              <section className="all-notes">
                <h2>全部笔记</h2>
                {results.map((n) => (
                  <a key={n.id} href={href(n.id)}>
                    {n.title} ↗
                  </a>
                ))}
              </section>
            </>
          )}
          <footer>
            知页 · 知识属于笔记，进度属于路线。
            <span>原始内容保存在 content/</span>
          </footer>
        </main>
      ) : (
        <main className="overview">
          <h1>这一页还没有记录</h1>
          <a href="#/">返回学习入口</a>
        </main>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

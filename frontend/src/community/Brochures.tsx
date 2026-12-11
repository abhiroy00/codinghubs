import { useSeo } from "../seo/useSeo";
import { pageSeo, LOGO_URL } from "../seo/site";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { takeInitial } from "../content-pages/api";
import { HubPlan, PageFrame } from "../content-pages/shared";
import { COURSE_CATALOG, type CourseDefinition } from "../learning/catalog";
import { useCustomCourses } from "../learning/customCourses";
import thumbnails from "../learning/course-thumbnails.json";
import "./public.css";
import "../content-pages/blog.css";
import { AnimatedCard, Reveal } from '../components/ui'

type Brochure = {
  id: number;
  course_id: number;
  course_slug: string;
  course_name: string;
  title: string;
  description: string;
  size: number;
  download_url: string;
  view_url: string;
  cover_url: string;
  cover_small_url: string;
  updated_at: string;
};
const size = (bytes: number) =>
  bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.ceil(bytes / 1024)} KB`;
/** Admin titles sometimes say "Ai"; show the acronym correctly (mirrored in backend newsletter/ssr.py). */
const fixAcronyms = (text: string) => text.replace(/\bAi\b/g, "AI");

function BrochureReadMore({ content }: { content: string }) {
  if (!content.trim()) return null;
  return (
    <details className="brochure-read-more">
      <summary>Read more</summary>
      <p>{content}</p>
    </details>
  );
}

function BrochureCard({ course, brochure }: { course?: CourseDefinition; brochure?: Brochure }) {
  const image = brochure?.cover_url || (course && ((thumbnails as Record<string, string>)[course.slug] || `/assets/courses/track-${course.track}.webp`));
  const title = fixAcronyms(course?.name || brochure?.title || brochure?.course_name || "Course");
  const category = course?.category || brochure?.course_name || "Course";
  const description = brochure?.description || course?.introduction || course?.summary || "";

  return (
    <AnimatedCard bare className={`brochure-card${image ? " brochure-card--cover" : ""}`}>
      <div className={`brochure-card-main${image ? "" : " brochure-card-main--no-cover"}`}>
        {image && (
          <div className="brochure-cover">
            <img
              src={image}
              srcSet={brochure?.cover_small_url ? `${brochure.cover_small_url} 480w, ${brochure.cover_url} 960w` : undefined}
              sizes="(max-width: 380px) 92px, (max-width: 700px) 110px, 140px"
              alt=""
              width={960}
              height={720}
              loading="lazy"
              decoding="async"
            />
          </div>
        )}
        <div className="brochure-copy">
          <p className="brochure-course keep-type-size">{category}</p>
          <h2 className="keep-type-size">{title}</h2>
          <BrochureReadMore content={description} />
        </div>
      </div>
      {brochure ? (
        <p className="brochure-meta keep-type-size">
          <span className="brochure-tag">PDF</span>
          <span>{size(brochure.size)}</span>
          <span>Updated {new Date(brochure.updated_at).toLocaleDateString("en-IN")}</span>
        </p>
      ) : (
        <p className="brochure-meta keep-type-size"><span className="brochure-tag brochure-tag-muted">Coming soon</span><span>Brochure not published yet</span></p>
      )}
      <div className="brochure-actions">
        {brochure ? <>
          <a className="brochure-btn brochure-download" href={brochure.download_url} download="" aria-label={`Download ${title} brochure`}>Download</a>
          <a className="brochure-btn brochure-view" href={brochure.view_url} target="_blank" rel="noopener" aria-label={`View ${title} brochure (opens in a new tab)`}>View</a>
        </> : course ? (
          <Link className="brochure-btn brochure-view" to={`/courses/${course.slug}/`}>View course</Link>
        ) : null}
      </div>
    </AnimatedCard>
  );
}

export function Brochures() {
  useSeo(
    pageSeo({
      path: "/brochures/",
      title: "Course PDF Brochures | Coding Hubs School of AI",
      description:
        "Download published Coding Hubs course PDF brochures for free, with course descriptions and file sizes. No signup is required to download a brochure.",
      image: LOGO_URL,
      indexable: true,
    }),
  );
  // The server page embeds the published list (#__CONTENT__): render it straight away, with no loading state and no
  // second request. Client-side navigation has no embedded list and fetches it.
  const [data, setData] = useState<Brochure[] | null>(() => {
    const initial = takeInitial() as unknown;
    return Array.isArray(initial) ? (initial as Brochure[]) : null;
  });
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [clientReady, setClientReady] = useState(false);
  const customCourses = useCustomCourses();
  const [embedded] = useState(() => data !== null);
  useEffect(() => {
    document.title = "Course PDF Brochures | Coding Hubs";
    if (embedded && retry === 0) return;
    let active = true;
    setError("");
    api
      .get<Brochure[] | { results: Brochure[] }>("/courses/brochures/")
      .then((r) => {
        if (active) setData(Array.isArray(r.data) ? r.data : r.data.results);
      })
      .catch(() => {
        if (active) setError("Could not load published brochures.");
      });
    return () => {
      active = false;
    };
  }, [retry, embedded]);
  useEffect(() => setClientReady(true), []);

  const brochureBySlug = new Map((data ?? []).map((brochure) => [brochure.course_slug, brochure]));
  const courses = [...COURSE_CATALOG, ...customCourses].filter((course, index, all) =>
    all.findIndex((candidate) => candidate.slug === course.slug) === index,
  );
  const courseSlugs = new Set(courses.map((course) => course.slug));
  const brochureOnly = (data ?? []).filter((brochure) => !courseSlugs.has(brochure.course_slug));
  const courseCount = courses.length + brochureOnly.length;
  return (
    <PageFrame wide insight className="brochures-page">
      <header className="hub-head">
        <p className="ins-kicker">Explore · Course PDFs</p>
        <h1>
          Course <span>Brochures</span>
        </h1>
        <p className="hub-lead">
          Download published course PDFs to read at your own pace. No signup
          required.
        </p>
      </header>
      <div className="hub-layout brochure-layout">
      <section className="hub-main community" aria-label="Brochures">
        {error ? (
          <p role="alert">
            {error}{" "}
            <button
              className="community-button"
              onClick={() => setRetry((x) => x + 1)}
            >
              Retry
            </button>
          </p>
        ) : !data ? (
          <p role="status">Loading brochures…</p>
        ) : data.length === 0 && (!clientReady || courseCount === 0) ? (
          <p className="brochure-empty">
            No course brochures are published yet.{" "}
            <Link to="/courses/">Explore our course outlines</Link> or contact
            us for details.
          </p>
        ) : (
          <>
            <p className="brochure-count" aria-live="polite">
              Showing {clientReady ? courseCount : data.length} {clientReady ? "courses" : "published brochures"}
              {clientReady && <> · {data.length} brochures available</>}
            </p>
            {!clientReady ? (
              // Keep the first client render aligned with the server-rendered brochure list.
              <Reveal stagger className="brochure-grid">
                {data.map((b) => (
                  <BrochureCard brochure={b} key={b.id} />
                ))}
              </Reveal>
            ) : (
              <Reveal stagger className="brochure-grid">
                {courses.map((course) => {
                  const brochure = brochureBySlug.get(course.slug);
                  return <BrochureCard course={course} brochure={brochure} key={course.slug} />;
                })}
                {brochureOnly.map((brochure) => <BrochureCard brochure={brochure} key={`brochure-${brochure.id}`} />)}
              </Reveal>
            )}
          </>
        )}
      </section>
      <HubPlan current="/brochures/" />
      </div>
    </PageFrame>
  );
}

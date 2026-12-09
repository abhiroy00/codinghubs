import { Link } from 'react-router-dom'

// Match the existing batch workspace's development/production Django admin locations.
const djangoAdmin = import.meta.env.DEV ? 'http://127.0.0.1:8000/admin/' : '/admin/'

export function MobileWorkspace() {
  return <div>
    <h1 className="ad-h1">Mobile workspace</h1>
    <p className="ad-muted">Manage the shared content and support used by the student app.</p>
    <p className="ad-note">Home features an available class video. Promotional banner records are not currently shown there.</p>

    <div className="ad-grid2">
      <section className="ad-panel" aria-labelledby="mobile-banners-title">
        <h2 id="mobile-banners-title">Banner library</h2>
        <p>Use a licensed photograph, a short headline and useful photo description. Choose its in-app destination, set the display order and publish only after review.</p>
        <a className="ad-btn" style={{ minHeight: 48 }} href={`${djangoAdmin}learning/learningbanner/`}>Manage banner records ↗</a>
      </section>
      <section className="ad-panel" aria-labelledby="mobile-doubts-title">
        <h2 id="mobile-doubts-title">Learner doubts</h2>
        <p>Read lesson-linked questions and save a reviewed reply. Replies retain their reviewer and revision history.</p>
        <a className="ad-btn" style={{ minHeight: 48 }} href={`${djangoAdmin}learning/lessondoubt/`}>Review learner doubts ↗</a>
      </section>
    </div>

    <section className="ad-panel" aria-labelledby="mobile-learning-title">
      <h2 id="mobile-learning-title">Courses and assessments</h2>
      <p>Continue using the existing learning tools to publish ordered course videos and review submitted work.</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        <Link className="ad-btn" style={{ minHeight: 48 }} to="/video-series">Video series</Link>
        <Link className="ad-btn" style={{ minHeight: 48 }} to="/learning-reviews">Assignment reviews</Link>
      </div>
    </section>
    <p className="ad-muted">Banner and doubt links open Django admin. It enforces the account’s model permissions and may require a separate staff sign-in.</p>
  </div>
}

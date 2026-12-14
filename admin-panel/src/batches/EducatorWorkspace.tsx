import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AssignmentReviewEditor, AssignmentReviewQueue } from '../learning/AssignmentReviews'
import { DoubtReviewQueue } from '../learning/DoubtReviews'
import { Announcements } from '../learning/Announcements'
import { BatchDirectory, BatchTimetable, SessionRoster } from './BatchWorkspace'

const batchRoot = '/educator/batches'

export function EducatorWorkspace({ name, onLogout, staff }: { name: string; onLogout: () => void; staff: boolean }) {
  const location = useLocation()
  return <div className="bw-educator">
    <header className="bw-educator-header">
      <strong>Educator workspace · {name}</strong>
      <nav aria-label="Educator sections">
        <NavLink to={batchRoot}>Batches</NavLink>
        <NavLink to="/educator/reviews">Assignment reviews</NavLink>
        <NavLink to="/educator/doubts">Doubt discussions</NavLink>
        <NavLink to="/educator/announcements">Announcements</NavLink>
        {staff && <NavLink to="/">Admin panel</NavLink>}
      </nav>
      <button className="ad-btn" onClick={onLogout}>Sign out</button>
    </header>
    <main>
      <Routes>
        <Route path="educator/batches" element={<BatchDirectory root={batchRoot} />} />
        <Route path="educator/batches/:batchId" element={<BatchTimetable root={batchRoot} />} />
        <Route path="educator/batches/:batchId/sessions/:sessionId" element={<SessionRoster root={batchRoot} />} />
        <Route path="educator/reviews" element={<AssignmentReviewQueue educator />} />
        <Route path="educator/reviews/:id" element={<AssignmentReviewEditor educator key={location.pathname} />} />
        <Route path="educator/doubts" element={<DoubtReviewQueue />} />
        <Route path="educator/announcements" element={<Announcements />} />
        <Route path="*" element={<Navigate replace to={batchRoot} />} />
      </Routes>
    </main>
  </div>
}

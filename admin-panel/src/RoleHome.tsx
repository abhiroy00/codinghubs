import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { ChangePassword } from './content/ChangePassword'
import { OrganizationDetail, OrganizationList } from './organizations'
import { ROLE_LABELS, type Role } from './people'

// What each role can do once its module ships, so the home page states the plan instead of showing inactive links.
const ROLE_TOOLS: Partial<Record<Role, string>> = {
  mentor: 'Project reviews, human mock interviews and doubt threads will appear here as those modules are released.',
  placement_officer: 'Companies, job applications, interview rounds and placement reports will appear here as the placement module is released.',
  organization_admin: 'Manage your organization\'s learners and import them from a CSV file. Progress and attendance reports will be added in a later release.',
}

function Home({ roles, onLogout }: { roles: Role[]; onLogout: () => void }) {
  return <>
    <section className="ad-role-panel">
      <h2>Your tools</h2>
      {roles.map((role) => ROLE_TOOLS[role] && <p key={role}><strong>{ROLE_LABELS[role]}:</strong> {ROLE_TOOLS[role]}</p>)}
      {roles.includes('organization_admin') && <p><Link className="ad-btn ad-btn-primary" to="/organizations">Open my organizations</Link></p>}
    </section>
    <section>
      <ChangePassword onDone={onLogout} />
    </section>
  </>
}

export function RoleHome({ name, email, roles, onLogout }: { name: string; email: string; roles: Role[]; onLogout: () => void }) {
  const location = useLocation()
  const organizations = roles.includes('organization_admin')
  return <div className="ad-shell ad-role-home">
    <header className="ad-role-home-head">
      <div>
        <p className="ad-muted">Coding Hub workspace</p>
        <h1 className="ad-h1">{name}</h1>
        <p>{email && <>{email} · </>}{roles.map((role) => ROLE_LABELS[role]).join(', ')}</p>
      </div>
      <button type="button" className="ad-btn" onClick={onLogout}>Sign out</button>
    </header>
    {organizations && <nav className="ad-role-nav" aria-label="Workspace sections">
      <NavLink to="/" end>Home</NavLink>
      <NavLink to="/organizations">My organizations</NavLink>
    </nav>}
    <Routes>
      <Route index element={<Home roles={roles} onLogout={onLogout} />} />
      {organizations && <Route path="organizations" element={<OrganizationList canCreate={false} root="/organizations" />} />}
      {organizations && <Route path="organizations/:id" element={<OrganizationDetail key={location.pathname} platform={false} root="/organizations" />} />}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  </div>
}

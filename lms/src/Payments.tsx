import { useState } from 'react'
import { Link } from 'react-router-dom'
import { RequestStatus, usePortalData } from './portal-data'
import { Badge, EmptyState, PageHeader, PortalIcon, StatChips } from './portal-visuals'

type Order = {
  id: number; course_name: string; amount_paise: number; status: 'created' | 'paid' | 'failed'
  order_reference: string; payment_reference: string; created_at: string; access_active: boolean
}
type Orders = { results: Order[]; next: string | null; previous: string | null }
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
const statuses = {
  created: { label: 'Awaiting payment confirmation', tone: 'warning' },
  paid: { label: 'Paid', tone: 'success' },
  failed: { label: 'Payment failed', tone: 'danger' },
} as const

export function Payments() {
  const [page, setPage] = useState(1)
  const orders = usePortalData<Orders>(`/payments/orders/me/?page=${page}`)

  const paid = orders.data?.results.filter(order => order.status === 'paid') ?? []
  return <div className="lp-page">
    <PageHeader title="Payments" actions={<button className="lp-button lp-secondary" disabled={orders.loading}
      onClick={orders.retry}>Refresh payments</button>}>Your course orders, payment references and access status.</PageHeader>
    {paid.length > 0 && <StatChips items={[
      { icon: 'check', label: 'Paid orders', value: paid.length },
      { icon: 'card', label: 'Total paid', value: money.format(paid.reduce((sum, order) => sum + order.amount_paise, 0) / 100) },
    ]} />}
    <RequestStatus {...orders} />
    {orders.data && <>
      {orders.data.results.length === 0 && <EmptyState icon="card" title="No course orders yet"
        action={<Link className="lp-button" to="/lms/courses/">Explore programs <PortalIcon name="arrow" /></Link>}>
        When you enroll in a paid course, the order and its receipt details appear here.
      </EmptyState>}
      <ul className="lp-item-rows lp-orders">{orders.data.results.map(order => <li key={order.id}>
        <span className="lp-row-icon"><PortalIcon name="card" /></span>
        <span>
          <strong>{order.course_name}</strong>
          Placed {new Date(order.created_at).toLocaleDateString('en-IN', { dateStyle: 'medium' })} · Order {order.order_reference}
          {order.payment_reference && <small>Payment reference {order.payment_reference}</small>}
          {order.access_active ? <Link to="/lms/my-learning">Open My Learning</Link> : <small>Course access is unavailable.</small>}
        </span>
        <span className="lp-order-side"><strong>{money.format(order.amount_paise / 100)}</strong><Badge tone={statuses[order.status].tone}>{statuses[order.status].label}</Badge></span>
      </li>)}</ul>
      {(orders.data.previous || orders.data.next) && <nav className="lp-pager" aria-label="Payment history pages">
        <button className="lp-button lp-secondary" disabled={!orders.data.previous} onClick={() => setPage(page - 1)}>Previous</button>
        <span>Page {page}</span>
        <button className="lp-button lp-secondary" disabled={!orders.data.next} onClick={() => setPage(page + 1)}>Next</button>
      </nav>}
    </>}
  </div>
}

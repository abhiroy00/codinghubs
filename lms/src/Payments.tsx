import { useState } from 'react'
import { Link } from 'react-router-dom'
import { RequestStatus, usePortalData } from './portal-data'

type Order = {
  id: number; course_name: string; amount_paise: number; status: 'created' | 'paid' | 'failed'
  order_reference: string; payment_reference: string; created_at: string; access_active: boolean
}
type Orders = { results: Order[]; next: string | null; previous: string | null }
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
const statuses = { created: 'Awaiting payment confirmation', paid: 'Paid', failed: 'Payment failed' }

export function Payments() {
  const [page, setPage] = useState(1)
  const orders = usePortalData<Orders>(`/payments/orders/me/?page=${page}`)

  return <div className="lp-page">
    <div className="lp-heading"><h1>Payments</h1><button className="lp-button lp-secondary" disabled={orders.loading}
      onClick={orders.retry}>Refresh payments</button></div>
    <RequestStatus {...orders} />
    {orders.data && <>
      {orders.data.results.length === 0 && <p>No course orders yet.</p>}
      <div className="lp-grid">{orders.data.results.map(order => <article className="lp-panel" key={order.id}>
        <h2>{order.course_name}</h2>
        <p>{money.format(order.amount_paise / 100)} · {statuses[order.status]}</p>
        <p>Order placed {new Date(order.created_at).toLocaleDateString('en-IN')}</p>
        <p>Order reference {order.order_reference}</p>
        {order.payment_reference && <p>Payment reference {order.payment_reference}</p>}
        {order.access_active ? <Link to="/lms/my-learning">Open My Learning</Link> : <p>Course access is unavailable.</p>}
      </article>)}</div>
      {(orders.data.previous || orders.data.next) && <nav className="lp-actions" aria-label="Payment history pages">
        <button className="lp-button lp-secondary" disabled={!orders.data.previous} onClick={() => setPage(page - 1)}>Previous</button>
        <span>Page {page}</span>
        <button className="lp-button lp-secondary" disabled={!orders.data.next} onClick={() => setPage(page + 1)}>Next</button>
      </nav>}
    </>}
  </div>
}

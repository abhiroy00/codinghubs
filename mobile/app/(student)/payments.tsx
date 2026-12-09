import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Text, View } from 'react-native'
import { api, type Page } from '../../src/api'
import { Reveal } from '../../src/reveal'
import { Button, Screen, Status, styles } from '../../src/ui'

type Order = {
  id: number; course_name: string; amount_paise: number; status: 'created' | 'paid' | 'failed'
  order_reference: string; payment_reference: string; created_at: string; access_active: boolean
}
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
const statuses = { created: 'Awaiting payment confirmation', paid: 'Paid', failed: 'Payment failed' }

export default function PaymentsScreen() {
  const [page, setPage] = useState(1)
  const orders = useQuery({ queryKey: ['payments', page], queryFn: () => api<Page<Order>>(`/payments/orders/me/?page=${page}`) })

  return <Screen>
    <Reveal>
      <View>
        <Text style={styles.sectionHeading} accessibilityRole="header">Payments</Text>
        <Text style={styles.sectionSubtitle}>Your course orders and receipts</Text>
      </View>
    </Reveal>
    <Button label="Refresh payments" secondary disabled={orders.isFetching} onPress={() => void orders.refetch()} />
    <Status pending={orders.isPending} error={orders.error} retry={() => void orders.refetch()} />
    {orders.data?.count === 0 && <Text style={styles.muted}>No course orders yet.</Text>}
    {orders.data?.results.map((order, index) => <Reveal key={order.id} delay={60 + Math.min(index, 6) * 50}>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.heading}>{order.course_name}</Text>
        <Text style={styles.text}>{money.format(order.amount_paise / 100)} · {statuses[order.status]}</Text>
        <Text style={styles.muted}>Order placed {new Date(order.created_at).toLocaleDateString('en-IN')}</Text>
        <Text selectable style={styles.text}>Order reference {order.order_reference}</Text>
        {order.payment_reference ? <Text selectable style={styles.text}>Payment reference {order.payment_reference}</Text> : null}
        <Text style={styles.muted}>{order.access_active ? 'Course access active' : 'Course access unavailable'}</Text>
      </View>
    </Reveal>)}
    {(page > 1 || orders.data?.next) && <View style={styles.row}>
      <Button label="Previous" secondary disabled={page === 1} onPress={() => setPage(page - 1)} />
      <Button label="Next" secondary disabled={!orders.data?.next} onPress={() => setPage(page + 1)} />
    </View>}
  </Screen>
}

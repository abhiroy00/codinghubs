import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Text, View } from 'react-native'
import { api, type Page } from '../../src/api'
import { Reveal } from '../../src/reveal'
import { Badge, Button, Screen, StatPill, Status, styles, type BadgeTone } from '../../src/ui'

type Order = {
  id: number; course_name: string; amount_paise: number; status: 'created' | 'paid' | 'failed'
  order_reference: string; payment_reference: string; created_at: string; access_active: boolean
}
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
const statuses: Record<Order['status'], { label: string; tone: BadgeTone }> = {
  created: { label: 'Awaiting payment confirmation', tone: 'warning' },
  paid: { label: 'Paid', tone: 'success' },
  failed: { label: 'Payment failed', tone: 'danger' },
}

export default function PaymentsScreen() {
  const router = useRouter()
  const [page, setPage] = useState(1)
  const orders = useQuery({ queryKey: ['payments', page], queryFn: () => api<Page<Order>>(`/payments/orders/me/?page=${page}`) })
  const paid = orders.data?.results.filter(order => order.status === 'paid') ?? []

  return <Screen>
    <Reveal>
      <View>
        <Text style={styles.sectionHeading} accessibilityRole="header">Payments</Text>
        <Text style={styles.sectionSubtitle}>Your course orders and receipts</Text>
      </View>
    </Reveal>
    {paid.length > 0 && <Reveal delay={40}>
      <View style={styles.statRow}>
        <StatPill number={paid.length} label="Paid orders" />
        <StatPill number={paid.reduce((sum, order) => sum + order.amount_paise, 0) / 100} label="Total paid (₹)" />
      </View>
    </Reveal>}
    <Button label="Refresh payments" secondary disabled={orders.isFetching} onPress={() => void orders.refetch()} />
    <Status pending={orders.isPending} error={orders.error} retry={() => void orders.refetch()} />
    {orders.data?.count === 0 && <View style={styles.card}>
      <Text style={styles.muted}>No course orders yet. When you enroll in a paid course, the order and its receipt details appear here.</Text>
      <Button label="Explore programs" secondary onPress={() => router.push('/catalog')} />
    </View>}
    {orders.data?.results.map((order, index) => <Reveal key={order.id} delay={60 + Math.min(index, 6) * 50}>
      <View style={styles.card}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <Text accessibilityRole="header" style={[styles.heading, { flex: 1 }]}>{order.course_name}</Text>
          <Badge tone={statuses[order.status].tone}>{statuses[order.status].label}</Badge>
        </View>
        <Text style={styles.text}>{money.format(order.amount_paise / 100)}</Text>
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

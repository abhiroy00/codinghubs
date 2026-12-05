import { expect, test } from '@playwright/test'

test('checkout waits for confirmation before showing paid course access', async ({ page }) => {
  const user = { id: 42, username: 'student', email: 'student@example.com', first_name: 'Asha', last_name: '', phone: '' }
  await page.addInitScript(profile => {
    localStorage.setItem('ch_access', 'test-access')
    localStorage.setItem('ch_persistent_session', '1')
    localStorage.setItem('ch_user', JSON.stringify(profile))
    window.Razorpay = class {
      constructor(private options: ConstructorParameters<typeof window.Razorpay>[0]) {}
      open() {
        this.options.handler({razorpay_order_id: 'order_fixture', razorpay_payment_id: 'pay_fixture', razorpay_signature: 'fixture'})
      }
    }
  }, user)
  await page.route('**/api/auth/session/', route => route.fulfill({ json: { user, access: 'test-access', persistent: true } }))
  await page.route('**/api/auth/me/', route => route.fulfill({ json: user }))
  await page.route('**/api/courses/fixture-course/', route => route.fulfill({ json: { id: 3, name: 'Python Basics', duration_display: '4 weeks' } }))
  await page.route('**/api/payments/create-order/', route => route.fulfill({ status: 201,
    json: { order_id: 'order_fixture', amount: 10000, currency: 'INR', key: 'test', course_name: 'Python Basics' } }))
  await page.route('**/api/payments/verify/', route => route.fulfill({ status: 202, json: { status: 'created' } }))
  let paid = false
  await page.route('**/api/payments/orders/me/?page=1', route => route.fulfill({ json: { next: null, previous: null, results: [{
    id: 1, course_name: 'Python Basics', amount_paise: 10000, status: paid ? 'paid' : 'created',
    order_reference: 'order_fixture', payment_reference: paid ? 'pay_fixture' : '',
    created_at: '2026-11-14T12:00:00Z', access_active: paid,
  }] } }))

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/enroll/fixture-course')
  await page.getByRole('button', { name: 'Enroll now' }).click()
  await expect(page.getByText(/Payment confirmation is pending/)).toBeVisible()
  await expect(page.getByText(/Payment successful/)).toHaveCount(0)
  await page.getByRole('link', { name: 'Check payment status' }).click()
  await expect(page.getByText(/Awaiting payment confirmation/)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Open My Learning' })).toHaveCount(0)
  paid = true
  await page.getByRole('button', { name: 'Refresh payments' }).click()
  await expect(page.getByText('Payment reference pay_fixture')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Open My Learning' })).toBeVisible()
})

# Coding Hub Learn payments and business operations

Course checkout uses the existing Razorpay web flow. The browser shows success after the server confirms capture. An unresolved browser verification links the learner to **Payments** for a status refresh. Staff should reconcile the order in Razorpay before advising a learner to retry an unresolved payment.

The web LMS and native app show the signed-in learner's course orders, amounts, status, gateway references and current course access. The history is read-only. Payment references let learners and staff match a charge. Tax invoices and native purchasing are outside this flow. Existing public program pricing, manual grants and enrollment workflows still apply.

Browser verification and the signed webhook share the order confirmation transaction. Capture requires matching order, amount, currency and payment state. A late failure or invalid browser signature cannot downgrade an already paid order. Repeated successful notifications reuse the existing enrollment and preserve its revocation state.

Staff can find an order in Django admin by payment or order reference, student, or course. For a refund, confirm it in the existing Razorpay dashboard and use the authorized enrollment revoke workflow when course access should end. Record the provider reference in the operational record. The course payment history reflects capture and current access independently. Refund activity is tracked in Razorpay and is not imported into the LMS history.

In staging with existing test-mode credentials, verify an authorized payment remains pending until capture, close checkout before the callback to test webhook recovery, and replay the capture webhook to confirm one enrollment. Check paid access and the revoked-access outcome in both clients. No live transaction or additional service is required for these checks.

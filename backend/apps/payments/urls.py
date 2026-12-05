from django.urls import path

from .views import CreateOrderView, MyOrdersView, RazorpayWebhookView, VerifyPaymentView

urlpatterns = [
    path('orders/me/', MyOrdersView.as_view(), name='payments-my-orders'),
    path('create-order/', CreateOrderView.as_view(), name='payments-create-order'),
    path('verify/', VerifyPaymentView.as_view(), name='payments-verify'),
    path('webhook/', RazorpayWebhookView.as_view(), name='payments-webhook'),
]

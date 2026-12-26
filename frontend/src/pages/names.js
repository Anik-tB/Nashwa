import { useApp } from '../store'

export const useStatusNames = () => {
  const { t } = useApp()
  return {
    placed: t('Received', 'পাওয়া গেছে'), confirmed: t('Confirmed', 'নিশ্চিত'), packed: t('Packed', 'প্যাক হয়েছে'), shipped: t('On its way', 'পথে আছে'),
    delivered: t('Delivered', 'পৌঁছেছে'), cancelled: t('Cancelled', 'বাতিল'), paid: t('Payment arrived', 'টাকা পাওয়া গেছে'), refund_due: t('Money goes back', 'টাকা ফেরত যাবে'),
  }
}
export const usePaymentNames = () => {
  const { t } = useApp()
  return {
    unpaid: t('not paid yet', 'এখনো দেওয়া হয়নি'), submitted: t('we check your transfer', 'আমরা আপনার লেনদেন যাচাই করছি'), paid: t('paid', 'দাম দেওয়া হয়েছে'),
    refund_due: t('will be paid back', 'টাকা ফেরত দেওয়া হবে'), refunded: t('paid back', 'টাকা ফেরত দেওয়া হয়েছে'),
  }
}

export const useMethods = () => {
  const { t } = useApp()
  return {
    cod: t('Cash on delivery', 'ক্যাশ অন ডেলিভারি'), bkash: 'bKash', nagad: 'Nagad', card: t('Card or mobile banking (SSLCommerz)', 'কার্ড বা মোবাইল ব্যাংকিং (SSLCommerz)'),
  }
}

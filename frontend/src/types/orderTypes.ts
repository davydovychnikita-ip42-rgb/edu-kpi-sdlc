export type OrderType = {
  id: string,
  buyer_id: string,
  status: string,
  total_amount: string,
  delivery_address: string,
  ttn_number: string,
  created_at: string,
  paymentStatus: string,
  paymentUrl: string,
  items: OrderItemType[],
}
export type OrderItemType = {
  id: string,
  productId: string,
  title: string,
  sellerId: string,
  priceAtMoment: number,
  quantity: number,
}
export type PaymentResult = {
  mode: string,
  delayMs: number,
  webhookUrl: string,
  signature: string,
  payload: {
    orderId: string,
    externalTransactionId: string,
    status: string,
    amount: number,
    timestamp: string,
  },
  webhookResponse: {
    httpStatus: number,
    reponseData: {},
  },
}
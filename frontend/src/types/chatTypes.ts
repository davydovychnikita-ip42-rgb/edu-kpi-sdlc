export type DialogType = {
  peerId: string,
  peerName: string,
  peerIsStorefrontActive: boolean,
  peerShopName: string,
  lastMessage: {
    id: string,
    senderId: string,
    orderId: string,
    messageText: string,
    sentAt: string,
  },
}
export type MessageType = {
  id: string,
  senderId: string,
  receiverId: string,
  orderId: string,
  messageText: string,
  sentAt: string,
  senderName: string,
}
export type SentMessageType = {
  receiverId: string,
  orderId?: string,
  messageText: string,
}
export type ProfileType = {
  id: string,
  email: string,
  fullName: string,
  phone: string,
  role: string,
  isStorefrontActive: boolean,
  canSell: boolean,
  canBuy: boolean,
  createdAt: string,
  storefront: StorefrontType,
}

export type StorefrontType = {
  id: string,
  shopName: string,
  description: string,
  rating: number,
}
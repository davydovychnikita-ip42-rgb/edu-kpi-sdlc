export type ProductType = {
  id: string,
  owner_id: string,
  category_id: string,
  title: string,
  description: string,
  material: string,
  price: number,
  stock_quantity: number,
  status: string, // create ProductStatus type
  created_at: string,
  category_name: string,
  category_slug: string,
  seller_name: string,
  shop_name: string,
}

export type UserType = {
  id: string,
  email: string,
  full_name: string,
  phone: string,
  role: string,
  is_storefront_active: boolean,
  can_sell: boolean,
  can_buy: boolean,
  created_at: string,
  is_banned: boolean,
}
export type UserGetMeType = {
  id: string,
  email: string,
  fullName: string,
  role: string,
  isStorefrontActive: boolean,
  canSell: boolean,
  canBuy: boolean,
}
export type CredentialsRegister = {
  email: string,
  password: string,
  fullName: string,
  phone: string,
}
export type CredentialsLogin = {
  email: string,
  password: string,
}

export type PaginationType = {
  totalItems: number,
  totalPages: number,
  currentPage: number,
  limit: number,
  hasNextPage: boolean,
  hasPrevPage: boolean,
}

export type RequestStatus = 'idle' | 'loading' | 'suceeded' | 'failed';
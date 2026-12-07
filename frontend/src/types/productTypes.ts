export type CreateProductType = {
  title: string,
  description: string,
  material: string,
  categoryId: string,
  price: number,
  stockQuantity: number,
}
export type EditProductType = {
  title: string,
  description: string,
  material: string,
  categoryId: string,
  price: number,
  stockQuantity: number,
  status?: string,
}
export type ProductInfoType = {
  id: string,
  owner_id: string,
  category_id: string,
  title: string,
  description: string,
  material: string,
  price: number,
  stock_quantity: number,
  status: string,
  created_at: string,
  category_name: string,
  category_slug: string,
  seller_name: string,
  shop_name: string,
  shop_rating: string, // string in swagger, wow, why ???
}

export type CategoryType = {
  id: string,
  name: string,
  slug: string,
}
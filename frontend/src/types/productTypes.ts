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

export type CategoryType = {
  id: string,
  name: string,
  slug: string,
}
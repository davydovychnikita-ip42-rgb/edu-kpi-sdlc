import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { ProductType } from "../../types/types";

interface storefrontSliceState {
  products: ProductType[],
}

const initialState: storefrontSliceState = {
  products: [
    {
      id: '23',
      title: 'My product',
      description: 'Manually loaded product',
      ownerId: 'ownerid',
      price: 255,
      status: 'created',
      stockQuantity: 5,
      createdAt: Date.now(),
    }
  ],
} 

const storefrontSlice = createSlice({
  name: 'storefront',
  initialState,
  reducers: {
    createProduct: (state, action: PayloadAction<{ title: string, description: string, price: number, quantity: number, ownerId: string }>) => {
      const { title, description, price, quantity, ownerId } = action.payload;
      const newProduct: ProductType = {
        id: state.products.length < 1 ? 'abc' : state.products[state.products.length - 1].id + 'd',
        ownerId,
        createdAt: Date.now(),
        status: 'created',
        title,
        description,
        price,
        stockQuantity: quantity,
      }
      state.products = [...state.products, newProduct];
    },
    editProduct: (state, action: PayloadAction<{ productId: string, title: string, description: string, price: number, quantity: number }>) => {
      const existingProductIndex = state.products.findIndex((product) => product.id === action.payload.productId);
      if (existingProductIndex === -1) {
        return;
      }
      state.products[existingProductIndex].title = action.payload.title;
      state.products[existingProductIndex].description = action.payload.description;
      state.products[existingProductIndex].price = action.payload.price;
      state.products[existingProductIndex].stockQuantity = action.payload.quantity;
    },
    deleteProduct: (state, action: PayloadAction<{ productId: string }>) => {
      state.products = state.products.filter((product) => product.id !== action.payload.productId);
    },
  }
});

export const { createProduct, editProduct, deleteProduct } = storefrontSlice.actions;
export default storefrontSlice.reducer;
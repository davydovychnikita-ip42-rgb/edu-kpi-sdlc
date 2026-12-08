import { createAsyncThunk, createSlice, isAnyOf } from "@reduxjs/toolkit";
import type { CartItem } from "../../types/cartTypes";
import { http } from "../../app/api/http";

interface CartState {
  cartId: string,
  items: CartItem[],
  totalQuantity: number,
  totalAmount: number,
}

export const getCart = createAsyncThunk('cart/get', () => {
  return http<{ status: string, data: { cartId: string, items: CartItem[], totalQuantity: number, totalAmount: number } }>('/cart');
});
export const clearCart = createAsyncThunk('cart/clear', () => {
  return http<{ status: string, data: { cartId: string, items: CartItem[], totalQuantity: number, totalAmount: number } }>('/cart', {
    method: 'DELETE',
  });
});
export const addProductToCart = createAsyncThunk('cart/add', (item: { productId: string, quantity: number }) => {
  return http<{ status: string, data: { cartId: string, items: CartItem[], totalQuantity: number, totalAmount: number } }>('/cart/items', {
    method: 'POST',
    body: JSON.stringify(item),
  });
});
export const setProductQuantityInCart = createAsyncThunk('cart/setQuantity', (data: { productId: string, quantity: number }) => {
  return http<{ status: string, data: { cartId: string, items: CartItem[], totalQuantity: number, totalAmount: number } }>(`/cart/items/${data.productId}`, {
    method: 'PATCH',
    body: JSON.stringify({ quantity: data.quantity }),
  });
});
export const removeProductFromCart = createAsyncThunk('cart/remove', (productId: string) => {
  return http<{ status: string, data: { cartId: string, items: CartItem[], totalQuantity: number, totalAmount: number } }>(`/cart/items/${productId}`, {
    method: 'DELETE',
  });
});

const initialState: CartState = {
  cartId: '',
  items: [],
  totalQuantity: 0,
  totalAmount: 0,
}

const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    
  },
  extraReducers: (builder) => {
    builder
      // .addCase(getCart.fulfilled, (state, action) => {
      //   state.cartId = action.payload.data.cartId;
      //   state.items = action.payload.data.items;
      //   state.totalAmount = action.payload.data.totalAmount;
      //   state.totalQuantity = action.payload.data.totalQuantity;
      // })
      .addMatcher(
        isAnyOf(
          getCart.fulfilled,
          clearCart.fulfilled,
          addProductToCart.fulfilled,
          setProductQuantityInCart.fulfilled,
          removeProductFromCart.fulfilled
        ), (state, action) => {
          state.cartId = action.payload.data.cartId;
          state.items = action.payload.data.items;
          state.totalAmount = action.payload.data.totalAmount;
          state.totalQuantity = action.payload.data.totalQuantity;
        }
      )
  },
});

export default cartSlice.reducer;
import { createAsyncThunk, createSlice, isAnyOf, type PayloadAction } from "@reduxjs/toolkit";
import type { PaginationType, ProductType, RequestStatus } from "../../types/types";
import { http } from "../../app/api/http";
import type { CreateProductType, EditProductType } from "../../types/productTypes";

interface storefrontSliceState {
  products: ProductType[],
  pagination: PaginationType,
  status: RequestStatus,
  error: string | null,
}

export const getOwnProducts = createAsyncThunk('storefront/getOwnProducts', (page: number | undefined = 1) => {
  return http<{ data: ProductType[], pagination: PaginationType }>(`/products/my?page=${page}`);
})
export const createProduct = createAsyncThunk('storefront/createProduct', (product: CreateProductType) => {
  return http<ProductType>('/products', {
    method: 'POST',
    body: JSON.stringify(product),
  });
});
export const editProduct = createAsyncThunk('storefront/editProduct', (data: { id: string, product: EditProductType }) => {
  return http<ProductType>(`/products/${data.id}`, {
    method: 'PATCH',
    body: JSON.stringify(data.product),
  });
});
export const deleteProduct = createAsyncThunk('storefront/deleteProduct', (id: string) => {
  return http<{ message: string, product: ProductType }>(`/products/${id}`, {
    method: 'DELETE',
  });
});

const initialState: storefrontSliceState = {
  products: [],
  pagination: {
    currentPage: 0,
    totalPages: 0,
    totalItems: 0,
    limit: 0,
    hasNextPage: false,
    hasPrevPage: false,
  },
  status: 'idle',
  error: null,
} 

const storefrontSlice = createSlice({
  name: 'storefront',
  initialState,
  reducers: {
    deleteProduct: (state, action: PayloadAction<{ productId: string }>) => {
      state.products = state.products.filter((product) => product.id !== action.payload.productId);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(getOwnProducts.fulfilled, (state, action) => {
        state.products = action.payload.data;
        state.pagination = action.payload.pagination;
      })
      .addCase(createProduct.fulfilled, (state, action) => {
        state.products = [...state.products, action.payload];
      })
      .addCase(editProduct.fulfilled, (state, action) => {
        const index = state.products.findIndex((product) => product.id === action.payload.id);
        if (index === -1) {
          return;
        }
        state.products[index] = action.payload;
      })
      .addCase(deleteProduct.fulfilled, (state, action) => {
        state.products = state.products.filter((product) => product.id !== action.payload.product.id);
      })

      .addMatcher(
        isAnyOf(
          getOwnProducts.fulfilled, createProduct.fulfilled, editProduct.fulfilled, deleteProduct.fulfilled,
        ), (state) => {
          state.status = 'suceeded';
        }
      )
      .addMatcher(
        isAnyOf(
          getOwnProducts.pending, createProduct.pending, editProduct.pending, deleteProduct.pending,
        ), (state) => {
          state.status = 'loading';
          state.error = null;
        },
      )
      .addMatcher(
        isAnyOf(
          getOwnProducts.rejected, createProduct.rejected, editProduct.rejected, deleteProduct.rejected,
        ), (state, action) => {
          state.status = 'failed';
          state.error = action.error.message ?? 'Request failed';
        }
      )
  }
});

export default storefrontSlice.reducer;
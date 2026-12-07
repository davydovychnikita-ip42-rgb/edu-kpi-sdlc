import { createAsyncThunk, createSlice, isAnyOf } from "@reduxjs/toolkit";
import type { PaginationType, ProductType } from "../../types/types";
import { http } from "../../app/api/http";
import type { CategoryType } from "../../types/productTypes";

interface CatalogState {
  products: ProductType[],
  pagination: PaginationType,
  categories: CategoryType[],
  status: 'idle' | 'loading' | 'succeeded' | 'failed',
  error: string | null,
}

export const getProducts = createAsyncThunk(
  'catalog/products',
  () => {
    return http<{data: ProductType[], pagination: PaginationType}>(`/products`);
  },
);
export const getCategories = createAsyncThunk(
  'catalog/products/categories',
  () => {
    return http<CategoryType[]>('/products/categories');
  },
);

const initialState: CatalogState = {
  products: [],
  pagination: {
    totalItems: 0,
    totalPages: 0,
    currentPage: 0,
    limit: 0,
    hasNextPage: false,
    hasPrevPage: false,
  },
  categories: [],
  status: 'idle',
  error: null,
}

const catalogSlice = createSlice({
  name: 'catalog',
  initialState,
  reducers: {

  },
  extraReducers: (builder) => {
    builder
      .addCase(getProducts.fulfilled, (state, action) => {
        state.products = action.payload.data;
        state.status = 'succeeded';
      })
      .addCase(getCategories.fulfilled, (state, action) => {
        state.categories = action.payload;
        state.status = 'succeeded';
      })

      .addMatcher(
        isAnyOf(
          getProducts.pending, getCategories.pending,
        ),
        (state) => {
          state.status = 'loading';
          state.error = null;
        },
      )

      .addMatcher(
        isAnyOf(
          getProducts.rejected, getCategories.rejected,
        ),
        (state, action) => {
          state.status = 'failed';
          state.error = action.error.message ?? 'Request failed';
        },
      )
  },
});

export default catalogSlice.reducer;
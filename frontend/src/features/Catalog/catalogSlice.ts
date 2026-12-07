import { createAsyncThunk, createSlice, isAnyOf } from "@reduxjs/toolkit";
import type { PaginationType, ProductType } from "../../types/types";
import { http } from "../../app/api/http";

interface CatalogState {
  products: ProductType[],
  pagination: PaginationType,
  status: 'idle' | 'loading' | 'succeeded' | 'failed',
  error: string | null,
}

export const getProducts = createAsyncThunk(
  'catalog/products',
  () => {
    return http<{data: ProductType[], pagination: PaginationType}>(`/products`);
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

      })

      .addMatcher(
        isAnyOf(
          getProducts.pending,
        ),
        (state) => {
          state.status = 'loading';
          state.error = null;
        },
      )

      .addMatcher(
        isAnyOf(
          getProducts.rejected,
        ),
        (state, action) => {
          state.status = 'failed';
          state.error = action.error.message ?? 'Request failed';
        },
      )
  },
});

export default catalogSlice.reducer;
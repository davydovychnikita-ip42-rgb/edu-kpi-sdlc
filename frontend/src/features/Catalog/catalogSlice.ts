import { createAsyncThunk, createSlice, isAnyOf } from "@reduxjs/toolkit";
import type { PaginationType, ProductType } from "../../types/types";
import { http } from "../../app/api/http";
import type { ProductInfoType, CategoryType } from "../../types/productTypes";

interface CatalogState {
  products: ProductType[],
  pagination: PaginationType,
  categories: CategoryType[],
  productInfo: ProductInfoType | null,
  status: 'idle' | 'loading' | 'succeeded' | 'failed',
  error: string | null,
}

export const getProducts = createAsyncThunk(
  'catalog/products',
  (data: { page?: number, search?: string } = { page: 1 }) => {
    return http<{data: ProductType[], pagination: PaginationType}>(`/products?page=${data.page}${data.search !== undefined && `&q=${data.search}`}`);
  },
);
export const getCategories = createAsyncThunk(
  'catalog/products/categories',
  () => {
    return http<CategoryType[]>('/products/categories');
  },
);
export const getProductInfo = createAsyncThunk(
  'catalog/product/:id',
  (productId: string) => {
    return http<ProductInfoType>(`/products/${productId}`)
  },
);

const initialState: CatalogState = {
  products: [],
  pagination: {
    totalItems: 0,
    totalPages: 0,
    currentPage: 1,
    limit: 12,
    hasNextPage: false,
    hasPrevPage: false,
  },
  categories: [],
  productInfo: null,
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
        state.pagination = action.payload.pagination;
      })
      .addCase(getCategories.fulfilled, (state, action) => {
        state.categories = action.payload;
      })
      .addCase(getProductInfo.fulfilled, (state, action) => {
        state.productInfo = action.payload;
      })

      .addMatcher(
        isAnyOf(
          getProducts.fulfilled, getCategories.fulfilled, getProductInfo.fulfilled,
        ),
        (state) => {
          state.status = 'succeeded';
        }
      )
      .addMatcher(
        isAnyOf(
          getProducts.pending, getCategories.pending, getProductInfo.pending,
        ),
        (state) => {
          state.status = 'loading';
          state.error = null;
        },
      )

      .addMatcher(
        isAnyOf(
          getProducts.rejected, getCategories.rejected, getProductInfo.rejected,
        ),
        (state, action) => {
          state.status = 'failed';
          state.error = action.error.message ?? 'Request failed';
        },
      )
  },
});

export default catalogSlice.reducer;
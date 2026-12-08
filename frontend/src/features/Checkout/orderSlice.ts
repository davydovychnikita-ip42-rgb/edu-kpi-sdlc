import { createAsyncThunk, createSlice, isAnyOf } from "@reduxjs/toolkit";
import type { PaymentResult, OrderType } from "../../types/orderTypes";
import { http } from "../../app/api/http";
import type { RequestStatus } from "../../types/types";
import { ParseErrorMessage } from "../../utils/utils";

interface OrderState {
  currentOrder: OrderType | null,
  paymentStatus: string,
  ordersHistory: OrderType[],
  status: RequestStatus,
  error: string | null,
}

export const checkout = createAsyncThunk('orders/checkout', (deliveryAddress: string) => {
  return http<OrderType>('/orders/checkout', {
    method: 'POST',
    body: JSON.stringify({ deliveryAddress }),
  });
});
export const getOrder = createAsyncThunk('orders/get', (id: string) => {
  return http<OrderType>(`/orders/${id}`);
});
export const getOrdersHistory = createAsyncThunk('orders/history', () => {
  return http<OrderType[]>('/orders');
});
export const payForOrder = createAsyncThunk('orders/pay', (data: { orderId: string }) => {
  return http<{ status: string, data: PaymentResult }>('/payments/mock/simulate', {
    method: 'POST',
    body: JSON.stringify(data),
  });
});

const initialState: OrderState = {
  currentOrder: null,
  paymentStatus: '',
  ordersHistory: [],
  status: 'idle',
  error: null,
}

const orderSlice = createSlice({
  name: 'order',
  initialState,
  reducers: {
    setInitialOrder: (state) => {
      state.status = 'idle';
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(getOrdersHistory.fulfilled, (state, action) => {
        state.ordersHistory = action.payload;
      })
      .addCase(getOrder.fulfilled, (state, action) => {
        state.currentOrder = action.payload;
      })
      .addCase(payForOrder.fulfilled, (state, action) => {
        state.paymentStatus = action.payload.data.payload.status;
      })

      .addMatcher(
        isAnyOf(
          checkout.fulfilled, payForOrder.fulfilled, getOrdersHistory.fulfilled, getOrder.fulfilled,
        ), (state) => {
          state.status = 'suceeded';
        },
      )
      .addMatcher(
        isAnyOf(
          checkout.pending, payForOrder.pending, getOrdersHistory.pending, getOrder.pending,
        ), (state) => {
          state.status = 'loading';
          state.error = null;
        },
      )
      .addMatcher(
        isAnyOf(
          checkout.rejected, payForOrder.rejected, getOrdersHistory.rejected, getOrder.rejected,
        ), (state, action) => {
          state.status = 'failed';
          state.error = action.error.message ? ParseErrorMessage(action.error.message) : 'Помилка';
        },
      )
  }
});

export const { setInitialOrder } = orderSlice.actions;
export default orderSlice.reducer;
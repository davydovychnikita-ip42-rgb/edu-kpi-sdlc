import { createAsyncThunk, createSlice, isAnyOf } from "@reduxjs/toolkit";
import type { ProfileType } from "../../types/profileTypes";
import { http } from "../../app/api/http";
import type { RequestStatus } from "../../types/types";

interface ProfileState {
  profile: ProfileType | null,
  status: RequestStatus,
  error: string | null,
}

export const getProfile = createAsyncThunk('profile', () => {
  return http<{ status: string, data: { profile: ProfileType } }>('/users/profile');
});

export const enableStorefront = createAsyncThunk('profile/storefront/toggle', () => {
  return http<{ status: string, data: { profile: ProfileType } }>('/users/profile/storefront', {
    method: 'PATCH',
    body: JSON.stringify({
      isStorefrontActive: true,
    }),
  });
});

const initialState: ProfileState = {
  profile: null,
  status: 'idle',
  error: null,
}

const profileSlice = createSlice({
  name: 'profile',
  initialState,
  reducers: {

  },
  extraReducers: (builder) => {
    builder
      .addCase(getProfile.fulfilled, (state, action) => {
        state.status = 'suceeded';
        state.profile = action.payload.data.profile;
      })
      .addCase(enableStorefront.fulfilled, (state, action) => {
        state.status = 'suceeded';
        state.profile = action.payload.data.profile;
      })

      .addMatcher(
        isAnyOf(
          getProfile.pending, enableStorefront.pending,
        ), (state) => {
          state.status = 'loading';
          state.error = null;
        },
      )
      .addMatcher(
        isAnyOf(
          getProfile.rejected, enableStorefront.rejected,
        ), (state, action) => {
          state.status = 'failed';
          state.error = action.error.message ?? 'Request failed';
        },
      )
  },
});

export default profileSlice.reducer;
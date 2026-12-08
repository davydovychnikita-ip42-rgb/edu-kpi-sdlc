import { createAsyncThunk, createSlice, isAnyOf } from "@reduxjs/toolkit"
import type { CredentialsLogin, CredentialsRegister, UserGetMeType, UserType } from "../../types/types";
import { http, TOKEN_LOCAL_STORAGE_NAME } from "../../app/api/http";
import { ParseErrorMessage } from "../../utils/utils";

interface AuthState {
  isLoggedIn: boolean | null,
  token: string | null,
  user: UserType | null,
  status: 'idle' | 'loading' | 'suceeded' | 'failed',
  error: string | null,
}

export const register = createAsyncThunk(
  'auth/register',
  (credentials: CredentialsRegister) => {
    return http<{ status: string, data: { user: UserType } }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
  },
);
export const login = createAsyncThunk(
  'auth/login',
  (credentials: CredentialsLogin) => {
    return http<{ status: string, data: {token: string, user: UserType}}>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
  },
);
export const getMe = createAsyncThunk('auth/me', () => {
  return http<{ status: string, data: { user: UserGetMeType } }>('/auth/me');
});

const initialState: AuthState = {
  isLoggedIn: null,
  token: null,
  user: null,
  status: 'idle',
  error: null,
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setInitialAuth: (state) => {
      state.status = 'idle';
      state.error = null;
    },
    logout: (state) => {
      state.isLoggedIn = false;
      state.token = null;
      localStorage.removeItem(TOKEN_LOCAL_STORAGE_NAME);
      state.user = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(register.fulfilled, (state, action) => {
        state.user = action.payload.data.user;
        state.user.is_banned = false;
      })
      .addCase(login.fulfilled, (state, action) => {
        state.user = action.payload.data.user;
        state.token = action.payload.data.token;
        localStorage.setItem(TOKEN_LOCAL_STORAGE_NAME, action.payload.data.token);
        state.isLoggedIn = true;
      })
      .addCase(getMe.fulfilled, (state, action) => {
        state.user = action.payload.data.user as unknown as UserType;
        state.user.full_name = action.payload.data.user.fullName;
        state.user.is_storefront_active = action.payload.data.user.isStorefrontActive;
        state.user.can_sell = action.payload.data.user.canSell;
        state.user.can_sell = action.payload.data.user.canBuy;
        state.user.can_buy

        state.isLoggedIn = true;
      })

      .addMatcher(
        isAnyOf(
          register.fulfilled, login.fulfilled, getMe.fulfilled,
        ),
        (state) => {
          state.status = 'suceeded';
        },
      )
      .addMatcher(
        isAnyOf(
          register.pending, login.pending, getMe.pending,
        ),
        (state) => {
          state.status = 'loading';
          state.error = null;
        },
      )
      .addMatcher(
        isAnyOf(
          register.rejected, login.rejected, getMe.rejected,
        ),
        (state, action) => {
          state.token = null;
          localStorage.removeItem(TOKEN_LOCAL_STORAGE_NAME);
          state.isLoggedIn = false;
          state.status = 'failed';
          state.error = action.error.message ? ParseErrorMessage(action.error.message) : 'Помилка';
        },
      )
  },
});

export const { setInitialAuth, logout } = authSlice.actions;
export default authSlice.reducer;
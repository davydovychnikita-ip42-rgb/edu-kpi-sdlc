import { createSlice, type PayloadAction } from "@reduxjs/toolkit"
import type { User } from "../../types/types";

interface AuthState {
  isLoggedIn: boolean,
  token: string | null,
  user: User | null,
}

const initialState: AuthState = {
  isLoggedIn: false,
  token: null,
  user: null,
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    logout: (state) => {
      state.isLoggedIn = false;
      state.token = null;
      state.user = null;
    },
    login: (state, action: PayloadAction<User>) => {
      state.isLoggedIn = true;
      state.user = action.payload;
    },
  },
});

export const { logout, login } = authSlice.actions;
export default authSlice.reducer;
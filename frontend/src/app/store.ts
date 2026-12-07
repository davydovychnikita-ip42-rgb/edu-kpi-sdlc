import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../features/Auth/authSlice';
import catalogReducer from '../features/Catalog/catalogSlice';
import cartReducer from '../features/Cart/cartSlice';
import storefrontReducer from '../features/Storefront/storefrontSlice';
import profileReducer from '../features/Profile/profileSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    catalog: catalogReducer,
    cart: cartReducer,
    storefront: storefrontReducer,
    profile: profileReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
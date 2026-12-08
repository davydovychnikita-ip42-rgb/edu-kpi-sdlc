import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router';
import './index.css';
import App from './App.tsx';
import { Provider } from 'react-redux';
import { store } from './app/store.ts';
import Catalog from './features/Catalog/Catalog.tsx';
import Cart from './features/Cart/Cart.tsx';
import Profile from './features/Profile/Profile.tsx';
import Layout from './features/Auth/Layout.tsx';
import Register from './features/Auth/Register/Register.tsx';
import Login from './features/Auth/Login/Login.tsx';
import Storefront from './features/Storefront/Storefront.tsx';
import Checkout from './features/Checkout/Checkout.tsx';
import SuccessPage from './features/Checkout/SuccessPage.tsx';
import { TOKEN_LOCAL_STORAGE_NAME } from './app/api/http.ts';
import { getMe } from './features/Auth/authSlice.ts';
import ProductInfo from './features/Catalog/ProductInfo/ProductInfo.tsx';
import PaymentPage from './features/Checkout/PaymentPage.tsx';
import OrdersHistory from './features/OrdersHistory/OrdersHistory.tsx';
import Dialogs from './features/Chat/Dialogs.tsx';
import Chat from './features/Chat/Chat.tsx';
import { io } from 'socket.io-client';
import { addNewMessage } from './features/Chat/chatSlice.ts';
import type { MessageType } from './types/chatTypes.ts';

if(localStorage.getItem(TOKEN_LOCAL_STORAGE_NAME)) {
  store.dispatch(getMe());
}

const SOCKET_URL = import.meta.env.VITE_SOCKET_SERVER_URL ?? 'http://localhost:5000';
const SOCKET_PATH = import.meta.env.VITE_SOCKET_SERVER_PATH ?? '/ws';
const token = localStorage.getItem(TOKEN_LOCAL_STORAGE_NAME);
export const socket = io(SOCKET_URL, {
  path: SOCKET_PATH,
  extraHeaders: {...(token ? { Authorization: `Bearer ${token}`} : {})}
});
socket.on('connect', () => {
  console.log('Socket Connected');
});
socket.on('chat:message', (response: { status: string, data: MessageType }) => {
  console.log('chate message received');
  console.log(response);
  store.dispatch(addNewMessage(response.data));
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <BrowserRouter>
        <Routes>
          <Route element={<App />}>
            <Route index element={<Catalog />} />
            <Route path='products/:id' element={<ProductInfo />} />
            <Route path='cart' element={<Cart />} />
            <Route path='profile'>
              <Route index element={<Profile />} />
              <Route path='storefront' element={<Storefront />} />
              <Route path='orders-history' element={<OrdersHistory />} />
            </Route>
            <Route path='checkout'>
              <Route index element={<Checkout />} />
            </Route>
            <Route path='order/:id'>
              <Route index element={<PaymentPage />} />
              <Route path='success' element={<SuccessPage />} />
            </Route>
            <Route path='chats'>
              <Route index element={<Dialogs />} />
              <Route path='peer/:peerId' element={<Chat />}/>
            </Route>
          </Route>
          <Route element={<Layout />}>
            <Route path='register' element={<Register />} />
            <Route path='login' element={<Login />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </Provider>
  </StrictMode>,
)

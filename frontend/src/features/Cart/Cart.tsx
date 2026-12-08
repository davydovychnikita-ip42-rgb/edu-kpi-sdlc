import { useNavigate } from 'react-router';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import Product from '../../components/Product/Product';
import styles from './Cart.module.css';
import CartItemQuantity from './CartItemQuantity/CartItemQuantity';
import { clearCart, getCart, removeProductFromCart, setProductQuantityInCart } from './cartSlice';
import { useEffect } from 'react';

function Cart () {
  const cart = useAppSelector((state) => state.cart.items);
  const totalAmount = useAppSelector((state) => state.cart.totalAmount);

  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  
  const handleCheckout = () => {
    navigate('/checkout');
  }

  const handleClearCart = () => {
    dispatch(clearCart());
  };

  useEffect(() => {
    dispatch(getCart());
  }, []);

  return (
    <main>
      <div className={styles.toolbarWrapper}>
        <div className={styles.toolbar}>
        <h2 className={styles.title}>Кошик</h2>
        <button onClick={handleClearCart}>Очистити кошик</button>
        <div className={styles.makeOrderWrapper}>
          {totalAmount !== 0 &&
            <p className={styles.total}>Загальна вартість: {totalAmount}</p>
          }
          <button disabled={totalAmount === 0} onClick={handleCheckout}>Оформити замовлення</button>
        </div>
        </div>
      </div>
      <div className={styles.cart}>
        {cart.map((item) => {
          return (
            <div key={item.id} className={styles.itemWrapper}>
              <Product 
                cartItem={item}
                additional={
                  <CartItemQuantity
                    cartItem={item}
                    handleChangeQuantity={(newQuantity: number) => {dispatch(setProductQuantityInCart({ productId: item.productId, quantity: newQuantity }))}}
                    handleRemoveFromCart={() => {dispatch(removeProductFromCart(item.productId))}}
                  />
                }
                key={item.id}
              />
            </div>
          );
        })}
      </div>
    </main>
  );
}

export default Cart;
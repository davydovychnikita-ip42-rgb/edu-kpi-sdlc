import styles from './Checkout.module.css';
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { clearCart } from '../Cart/cartSlice';

function Checkout () {
  const cartProductsIds = useAppSelector((state) => state.cart.cartItemsId);
  const cartProducts = useAppSelector((state) => state.cart.cartItems);
  const total = useAppSelector((state) => state.cart.total);

  const [cardNumber, setCardNumber] = useState('');

  const navigate = useNavigate();
  const dispatch = useAppDispatch();

  const handleCheckout = () => {
    dispatch(clearCart());
    navigate('success');
  }

  return (
    <main>
      <div className='container'>
        <h2>Оформлення замовлення</h2>
      </div>
      <div className={styles.productsList}>
        <h3 className={styles.listHeading}>Додані продукти:</h3>
        <ol>
          {cartProductsIds.map((id) => {
            return <li className={styles.product} key={id}>{cartProducts[id].product.title}: <b>{cartProducts[id].quantity}</b></li>
          })}
        </ol>
      </div>
      <div className="container">
        <h3 className={styles.total}>До сплати: <u>{total}</u> гривень</h3>
      </div>
      <div className="container">
        <div className='inputWrapper'>
          <label htmlFor='cardNumberInput'>Номер картки (несправжній)</label>
          <input type='text' id='cardNumberInput' value={cardNumber} onChange={(e) => {setCardNumber(e.target.value)}}></input>
        </div>
      </div>
      <div className="container">
        <button onClick={handleCheckout}>Оформити замовлення</button>
      </div>
    </main>
  );
}

export default Checkout;
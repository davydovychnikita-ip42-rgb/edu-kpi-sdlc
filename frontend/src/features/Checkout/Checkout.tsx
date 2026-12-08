import styles from './Checkout.module.css';
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { checkout, setInitialOrder } from './orderSlice';
import type { OrderType } from '../../types/orderTypes';
import { getCart } from '../Cart/cartSlice';

function Checkout () {
  const cartItems = useAppSelector((state) => state.cart.items);
  const total = useAppSelector((state) => state.cart.totalAmount);

  const [cardNumber, setCardNumber] = useState('');
  const [address, setAddress] = useState('');
  const [addressClass, setAddressClass] = useState('');

  const navigate = useNavigate();
  const dispatch = useAppDispatch();

  const errorMessage = useAppSelector((state) => state.order.error);

  const handleCheckout = async () => {
    if (!address) {
      setAddressClass(styles.warning);
      return;
    }
    setAddressClass('');
    const result = await dispatch(checkout(address));
    if ((result as { error: object }).error !== undefined) {
      return;
    }
    const createdOrder = result.payload as OrderType;
    navigate(`/order/${createdOrder.id}`);
  };

  useEffect(() => {
    dispatch(setInitialOrder());
    if (cartItems.length === 0) {
      dispatch(getCart());
    }
  }, []);

  return (
    <main>
      <div className='container'>
        <h2>Оформлення замовлення</h2>
      </div>
      <div className={styles.productsList}>
        <h3 className={styles.listHeading}>Додані продукти:</h3>
        <ol>
          {cartItems.map((item) => {
            return <li className={styles.product} key={item.id}>{item.title}: <b>{item.quantity}</b></li>
          })}
        </ol>
      </div>
      <div className="container">
        <h3 className={styles.total}>До сплати: <u>{total}</u> гривень</h3>
      </div>
      <div className="container">
        <p className='errorMessage'>{errorMessage}</p>
        <div className='inputWrapper'>
          <label htmlFor='addressInput'>Адреса доставки</label>
          <input className={addressClass} type='text' placeholder='Введіть адресу доставки...' id='addressInput' value={address} onChange={(e) => {setAddress(e.target.value)}}></input>
        </div>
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
import styles from './PaymentPage.module.css';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { getOrder, payForOrder } from './orderSlice';
import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router';

function PaymentPage() {
  const currentOrderId = useAppSelector((state) => state.order.currentOrder?.id);
  const currentOrderStatus = useAppSelector((state) => state.order.currentOrder?.status);
  const currentPaymentStatus = useAppSelector((state) => state.order.paymentStatus);

  const dispatch = useAppDispatch();

  const handlePayForOrder = () => {
    if (!currentOrderId) {
      return;
    }
    dispatch(payForOrder({ orderId: currentOrderId }));
  };

  const navigate = useNavigate();
  const params = useParams();

  useEffect(() => {
    if (!params || !params.id) {
      return;
    }
    dispatch(getOrder(params.id));
  }, []);

  useEffect(() => {
    if (currentOrderStatus === 'Paid' || currentPaymentStatus === 'SUCCESS') {
      navigate('success');
    }
  }, [currentOrderStatus, currentPaymentStatus]);

  return (
    <main className={styles.main}>
      <div className="container">
        <h2>Оплата</h2>
      </div>
      <div className="container">
        <button onClick={handlePayForOrder}>
          Оплатити
        </button>
      </div>
    </main>
  );
}

export default PaymentPage;
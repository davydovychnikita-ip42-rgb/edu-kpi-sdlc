import { Link } from "react-router";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { getOrdersHistory } from "../Checkout/orderSlice";
import { useEffect } from "react";
import SendMessage from "../Chat/SendMessage";
import DeliveryStatus from "../Delivery/DeliveryStatus";

function OrdersHistory() {
  const orders = useAppSelector((state) => state.order.ordersHistory);

  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(getOrdersHistory());
  }, []);

  return (
    <main>
      <div className='container'>
        <h2>Історія замовлень</h2>
      </div>
      {orders.map((order) => {
        return (
          <div key={order.id} className='container'>
            <div>
              <h3>Дата створення: {order.created_at.split('T')[0]}</h3>
              {order.items.map((item) => {
                return (
                  <>
                    <p style={{display: 'inline', marginRight: '1rem'}}>{item.title} {item.quantity}шт.</p>
                    <SendMessage receiverId={item.sellerId} />
                  </>
                )
              })}
              <p><b>Вартість замовлення: {order.total_amount}</b></p>
              <p>Статус: {order.status}</p>
              <p>Адреса: {order.delivery_address}</p>
              <DeliveryStatus orderId={order.id} />
              {order.status === 'AwaitingPayment' && (
                <Link to={`/order/${order.id}`}>
                  Оплатити
                </Link>
              )}
              <br></br>
            </div>
          </div>
        )
      })}
    </main>
  );
}

export default OrdersHistory;
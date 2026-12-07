import styles from './CartItemQuantity.module.css';
import type { CartItem } from '../../../types/cartTypes';

interface CartItemQuantityProps {
  cartItem: CartItem,
  handleChangeQuantity: (newQuantity: number) => void,
  handleRemoveFromCart: () => void,
}

function CartItemQuantity({ cartItem, handleChangeQuantity, handleRemoveFromCart }: CartItemQuantityProps) {
  const isIncreaseAllowed = !(cartItem.quantity >= cartItem.stockQuantity);
  const isDecreaseAllowed = cartItem.quantity > 1;

  const handleDecrement = () => {
    if (!isDecreaseAllowed) {
      return;
    }
    handleChangeQuantity(cartItem.quantity - 1);
  };
  const handleIncrement = () => {
    if (!isIncreaseAllowed) {
      return;
    }
    handleChangeQuantity(cartItem.quantity + 1);
  };
  const handleSet = (event: React.ChangeEvent<HTMLInputElement, HTMLInputElement>) => {
    const newQuantity = Number(event.target.value);
    if (newQuantity < 1) {
      handleChangeQuantity(1);
      return;
    }
    if (newQuantity > cartItem.stockQuantity) {
      handleChangeQuantity(cartItem.stockQuantity);
      return;
    }
    handleChangeQuantity(newQuantity);
  }

  return (
    <div className={styles.wrapper}>
      <div className={styles.quantityWrapper}>
        <button onClick={handleDecrement} disabled={!isDecreaseAllowed}>-</button>
        <input
          type='number'
          value={cartItem.quantity}
          onChange={handleSet}
          min={1}
          max={cartItem.stockQuantity}
          required
          onFocus={(event) => {event.target.select()}}
        ></input>
        <button onClick={handleIncrement} disabled={!isIncreaseAllowed}>+</button>
      </div>
      <button className={styles.removeFromCart} onClick={handleRemoveFromCart}>Вилучити з кошика</button>
    </div>
  );
}

export default CartItemQuantity;
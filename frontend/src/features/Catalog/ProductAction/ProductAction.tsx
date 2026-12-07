import styles from './ProductAction.module.css';

interface ProductActionProps {
  handleAddToCart: () => void,
  doesBelongToUser: boolean,
  isInCart: boolean,
  isEnoughAtStock: boolean,
}

function ProductAction ({ handleAddToCart, doesBelongToUser, isInCart, isEnoughAtStock }: ProductActionProps) {  
  return (
    <div className={styles.wrapper}>
      {doesBelongToUser ? (
        <button disabled>Ваш товар</button>
      ) : (
        !isEnoughAtStock ? (
          <button disabled>Нема в наявності</button>
        ) : (
          isInCart ? (
            <button disabled>В кошику</button>
          ) : (
            <button onClick={handleAddToCart}>Додати до кошика</button>
          )
      )
      )}
    </div>
  );
}

export default ProductAction;
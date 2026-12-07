import type { ProductType } from '../../types/types';
import styles from './Product.module.css';

interface ProductProps {
  product: ProductType,
  additional?: React.ReactElement | null,
}

function cropText(text: string, textLength: number) {
  if (text.length <= textLength) {
    return text;
  }
  return text.slice(0, textLength).concat('...');
}

function Product ({ product, additional = null }: ProductProps) {
  return (
    <div className={styles.container}>
      <h2>{cropText(product.title, 20)}</h2>
      <p className={styles.description}>{cropText(product.description, 60)}</p>
      <div className={styles.info}>
        <div className={styles.numbersWrapper}>
          <div className={styles.price}>{product.price}грн</div>
          <div className={styles.quantity}>Кількість: {product.stock_quantity}</div>
        </div>
        <div className={styles.status}>{product.status}</div>
      </div>
      {additional}
    </div>
  );
}

export default Product;
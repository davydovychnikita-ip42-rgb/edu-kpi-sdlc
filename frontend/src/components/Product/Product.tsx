import { useNavigate } from 'react-router';
import type { ProductType } from '../../types/types';
import styles from './Product.module.css';
import type { CartItem } from '../../types/cartTypes';

interface ProductProps {
  product?: ProductType,
  cartItem?: CartItem,
  additional?: React.ReactElement | null,
}

function cropText(text: string, textLength: number) {
  if (!text) {
    return text;
  }
  if (text.length <= textLength) {
    return text;
  }
  return text.slice(0, textLength).concat('...');
}

function Product ({ product, cartItem, additional = null }: ProductProps) {
  const navigate = useNavigate();

  const handleShowProductInfo = () => {
    if (!product) {
      return;
    }
    navigate(`/products/${product.id}`);
  }

  return (
    <div className={styles.container}>
      <h2 style={{cursor: 'pointer'}} onClick={handleShowProductInfo}>
        {product ? 
          cropText(product.title, 20) :
          cartItem && cropText(cartItem.title, 20)
        }
      </h2>
      <p className={styles.description}>
        {product &&
          cropText(product?.description, 60)
        }
      </p>
      <div className={styles.info}>
        <div className={styles.numbersWrapper}>
          <div className={styles.price}>
            {product ?
              product.price :
              cartItem && cartItem.price
            }  
            грн
          </div>
          <div className={styles.quantity}>Кількість: 
            {product ?
              product.stock_quantity :
              cartItem && cartItem.stockQuantity
            }
          </div>
        </div>
        <div className={styles.status}>
          {product ?
            product.status :
            cartItem?.status
          }
        </div>
      </div>
      {additional}
    </div>
  );
}

export default Product;
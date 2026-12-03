import { useState } from 'react';
import type { ProductType } from '../../types/types';
import EditProductForm from './EditProductForm';
import { useAppSelector } from '../../app/hooks';
import Product from '../../components/Product/Product';
import styles from './Storefront.module.css';

function Storefront() {
  const [isProductEdited, setIsProductEdited] = useState(false);
  const [productEdited, setProductEdited] = useState<ProductType | null>(null);

  const products = useAppSelector((state) => state.storefront.products);

  const handleEdit = (product: ProductType) => {
    setProductEdited(product);
    setIsProductEdited(true);
  }

  return (
    <main>
      {!isProductEdited ? (
        <>
          <div className='container'>
            <h2>Вітрина</h2>
          </div>
          <div className='container'>
            {products.map((product) => {
              return (
                <div className={styles.productWrapper}>
                  <Product
                    product={product}
                    key={product.id}
                    additional={(
                      <div className={styles.wrapper}>
                        <button onClick={() => {handleEdit(product)}}>Редагувати</button>
                      </div>
                    )}
                  />
                </div>
              )
            })}
          </div>
          <div className='container'>
            <button 
              onClick={() => {
                setProductEdited(null);
                setIsProductEdited(true);
              }}>
              Створити продукт
            </button>
          </div>
        </>
      ) : (
        <EditProductForm product={productEdited} handleClose={() => {setIsProductEdited(false)}}/>
      )}
    </main>
  );
}

export default Storefront;
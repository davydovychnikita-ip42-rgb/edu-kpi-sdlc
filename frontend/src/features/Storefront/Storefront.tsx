import { useEffect, useState } from 'react';
import type { ProductType } from '../../types/types';
import EditProductForm from './EditProductForm';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import Product from '../../components/Product/Product';
import styles from './Storefront.module.css';
import { deleteProduct, getOwnProducts } from './storefrontSlice';

function Storefront() {
  const [isProductEdited, setIsProductEdited] = useState(false);
  const [productEdited, setProductEdited] = useState<ProductType | null>(null);

  const products = useAppSelector((state) => state.storefront.products);
  const dispatch = useAppDispatch();

  const handleEdit = (product: ProductType) => {
    setProductEdited(product);
    setIsProductEdited(true);
  }

  const handleDelete = (productId: string) => {
    dispatch(deleteProduct(productId));
  }

  useEffect(() => {
    dispatch(getOwnProducts());
  }, []);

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
                        <button onClick={() => {handleDelete(product.id)}}>Видалити</button>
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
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
  
  const pagination = useAppSelector((state) => state.storefront.pagination);
  const [inputPage, setInputPage] = useState(pagination.currentPage);

  const products = useAppSelector((state) => state.storefront.products);

  const dispatch = useAppDispatch();

  const handleSetPage = (event: React.ChangeEvent<HTMLInputElement, HTMLInputElement>) => {
    const newQuantity = Number(event.target.value);
    if (newQuantity < 1) {
      setInputPage(1);
      return;
    }
    if (newQuantity > pagination.totalPages) {
      setInputPage(pagination.totalPages);
      return;
    }
    setInputPage(newQuantity);
  };
  const handleEnterKey = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter') {
      dispatch(getOwnProducts(inputPage));
      document.getElementById('pageInput')?.blur();
    }
  };

  const handleDecrementPage = () => {
    dispatch(getOwnProducts(pagination.currentPage - 1));
  };
  const handleIncrementPage = () => {
    dispatch(getOwnProducts(pagination.currentPage + 1));
  };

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
                <div key={product.id} className={styles.productWrapper}>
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
          <div className='container' style={{padding: '0 0 var(--height-page-picker) 0'}}>
            <button 
              onClick={() => {
                setProductEdited(null);
                setIsProductEdited(true);
              }}>
              Створити продукт
            </button>
          </div>
          <div className={styles.pagesWrapper}>
            <button onClick={handleDecrementPage} disabled={!pagination.hasPrevPage}>-</button>
            <input
              type='number'
              id='pageInput'
              value={inputPage}
              onChange={handleSetPage}
              onKeyDown={handleEnterKey}
              min={1}
              max={pagination.totalPages}
              required
              onFocus={(event) => {event.target.select()}}
            ></input>
            <button onClick={handleIncrementPage} disabled={!pagination.hasNextPage}>+</button>
          </div>
        </>
      ) : (
        <EditProductForm product={productEdited} handleClose={() => {setIsProductEdited(false)}}/>
      )}
    </main>
  );
}

export default Storefront;
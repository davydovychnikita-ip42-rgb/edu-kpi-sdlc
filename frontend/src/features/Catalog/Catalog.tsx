import Product from '../../components/Product/Product';
import styles from './Catalog.module.css';
import searchIcon from '../../assets/search-icon.png';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { addProductToCart, getCart } from '../Cart/cartSlice';
import ProductAction from './ProductAction/ProductAction';
import { useEffect, useState } from 'react';
import { getCategories, getProducts } from './catalogSlice';

function Catalog () {
  const products = useAppSelector((state) => state.catalog.products);
  const cartItems = useAppSelector((state) => state.cart.items);
  const userId = useAppSelector((state) => state.auth.user ? state.auth.user.id : null);

  const pagination = useAppSelector((state) => state.catalog.pagination);
  const [inputPage, setInputPage] = useState(pagination.currentPage);

  const [inputSearch, setInputSearch] = useState('');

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
      dispatch(getProducts({ page: inputPage }));
      document.getElementById('pageInput')?.blur();
    }
  };

  const handleDecrementPage = () => {
    dispatch(getProducts({ page: pagination.currentPage - 1 }));
    setInputPage(pagination.currentPage - 1);
  };
  const handleIncrementPage = () => {
    dispatch(getProducts({ page: pagination.currentPage + 1 }));
    setInputPage(pagination.currentPage + 1);
  };

  useEffect(() => {
    dispatch(getProducts({ page: pagination.currentPage }));
    dispatch(getCategories());
    dispatch(getCart());
  }, []);

  const handleSearch = () => {
    dispatch(getProducts({ search: inputSearch }));
    document.getElementById('search')?.blur();
  }
  const handleEnterKeySearch = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter') {
      handleSearch();
    }
  };

  return (
    <main className={styles.main}>
      <div className={styles.toolbarWrapper}>
        <div className={styles.toolbar}>
        <h2 className={styles.title}>Каталог</h2>
        <div
          className={styles.searchWrapper}
          onClick={
            (event) => {
              if (!event.isPropagationStopped()) {
                document.getElementById('search')?.focus()
              }
            }
          }
        >
          <label className={styles.searchButton} onClick={(event) => {event.stopPropagation(); handleSearch()}}>
            <img className={styles.searchIcon} src={searchIcon} alt='' />
          </label>
          <input
            id='search'
            type='text'
            maxLength={50}
            placeholder='Пошук'
            value={inputSearch}
            onChange={(event) => {setInputSearch(event.target.value)}}
            onFocus={(event) => {event.target.select()}}
            onKeyDown={handleEnterKeySearch}
          ></input>
        </div>
        </div>
      </div>
      <div className={styles.catalog}>
        {products.length > 0 ? (
          products.map((product) => {
            return (
              <div key={product.id} className={styles.productWrapper}>
                <Product 
                  product={product}
                  additional={
                    <ProductAction
                      handleAddToCart={() => {dispatch(addProductToCart({ productId: product.id, quantity: 1 }))}}
                      doesBelongToUser={userId === product.owner_id}
                      isInCart={cartItems.find((item) => item.productId === product.id) !== undefined}
                      isEnoughAtStock={product.stock_quantity > 0}
                    />
                  }
                  key={product.id}
                />
              </div>
            );
          })
        ) : (
          <h3 className={styles.errorMessage}>Не знайдено товарів</h3>
        )}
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
    </main>
  );
}

export default Catalog;
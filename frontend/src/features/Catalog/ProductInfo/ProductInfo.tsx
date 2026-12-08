import { useEffect } from "react";
import { useNavigate, useParams } from "react-router";
import { useAppDispatch, useAppSelector } from "../../../app/hooks";
import { getProductInfo } from "../catalogSlice";
import styles from './ProductInfo.module.css';
import ProductAction from "../ProductAction/ProductAction";
import { addProductToCart } from "../../Cart/cartSlice";

function ProductInfo () {
  const params = useParams();
  
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (!params || !params.id) {
      return;
    }
    dispatch(getProductInfo(params.id));
  }, []);

  const productInfo = useAppSelector((state) => state.catalog.productInfo);
  const cart = useAppSelector((state) => state.cart.items);
  const userId = useAppSelector((state) => state.auth.user ? state.auth.user.id : null);

  const navigate = useNavigate();

  const handleBack = () => {
    navigate(-1);
  }

  return (
    <main>
      <button className={styles.backButton} onClick={handleBack}>Назад</button>
      <h2 className={styles.title}>{productInfo?.title}</h2>
      <p className={styles.description}>{productInfo?.description}</p>
      <p className={styles.material}>Матеріал: {productInfo?.material}</p>
      <p className={styles.category}>Категорія: {productInfo?.category_name}</p>
      <p className={styles.shopName}>Назва вітрини: {productInfo?.shop_name}</p>
      <p className={styles.shopRating}>Рейтинг вітрини: {productInfo?.shop_rating}</p>
      <p className={styles.price}>Ціна: {productInfo?.price}</p>
      <p className={styles.quantity}>Кількість на складі: {productInfo?.stock_quantity}</p>
      <ProductAction
        handleAddToCart={() => {dispatch(addProductToCart({ productId: productInfo!.id, quantity: 1 }))}}
        doesBelongToUser={userId === productInfo?.owner_id}
        isInCart={productInfo !== null && cart.find((item) => item.id === productInfo.id) !== undefined}
        isEnoughAtStock={productInfo !== null && productInfo.stock_quantity > 0}
      />
    </main>
  );
}

export default ProductInfo;
import { useState } from "react";
import type { ProductType } from "../../types/types";
import styles from './EditProductForm.module.css';
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { createProduct, editProduct } from "./storefrontSlice";

interface EditProductFormProps {
  product: ProductType | null,
  handleClose: () => void,
}

function EditProductForm({ product, handleClose }: EditProductFormProps) {
  const availableCategories = useAppSelector((state) => state.catalog.categories);
  
  const [title, setTitle] = useState(product?.title ?? '');
  const [description, setDescription] = useState(product?.description ?? '');
  const [material, setMaterial] = useState(product?.material ?? '');
  const [categoryName, setCategoryName] = useState(availableCategories.find(category => category.id === product?.category_id)?.name ?? '');
  const [price, setPrice] = useState(product?.price.toString() ?? '');
  const [quantity, setQuantity] = useState(product?.stock_quantity.toString() ?? '');

  const [errorMessages, setErrorMessages] = useState<string[]>([]);

  const isProductValid = () => {
    setErrorMessages([]);
    let isValid = true;
    if (title.length < 1) {
      setErrorMessages((previous) => [...previous, 'Вкажіть назву товару']);
      isValid = false;
    }
    if (!price) {
      setErrorMessages((previous) => [...previous, 'Вкажіть ціну товару']);
      isValid = false;
    } else if (parseFloat(price) <= 0) {
      setErrorMessages((previous) => [...previous, 'Ціна має бути більшою за нуль']);
      isValid = false;
    }
    if (!quantity) {
      setErrorMessages((previous) => [...previous, 'Вкажіть кількість товару']);
      isValid = false;
    } else if (parseInt(quantity) < 1) {
      setErrorMessages((previous) => [...previous, 'Кількість товару має бути більшою за нуль']);
      isValid = false;
    }
    if (!categoryName) {
      setErrorMessages((pervious) => [...pervious, 'Виберіть категорію']);
      isValid = false;
    }
    return isValid;
  };
  const dispatch = useAppDispatch();

  const handleProductEdit = () => {
    if (!isProductValid()) {
      return;
    }
    dispatch(editProduct({
      id: product!.id,
      product: {
        title,
        description,
        material,
        categoryId: availableCategories.find((category) => category.name === categoryName)!.id,
        price: parseFloat(price),
        stockQuantity: parseInt(quantity)
      }
    }
  ));
    handleClose();
  };

  const handleProductCreate = () => {
    if (!isProductValid()) {
      return;
    }
    dispatch(createProduct({
      title,
      description,
      material,
      categoryId: availableCategories.find((category) => category.name === categoryName)!.id,
      price: parseFloat(price),
      stockQuantity: parseInt(quantity),
    }));
    handleClose();
  };

  return (
    <main>
      <div className='container'>
        <h2>{product === null ? 'Створення продукту' : `Редагування продукту "${product.title}"`}</h2>
      </div>
      <div className='container'>
        <button onClick={handleClose}>Назад</button>
      </div>
      <div className='container'>
        <div className='form'>
          {errorMessages.map((message, index) => {
            return <p key={index} className={styles.errorMessage}>{message}</p>
          })}
          <div className='inputWrapper'>
            <label htmlFor='titleInput'>Назва</label>
            <input type='text' id='titleInput' value={title} onChange={(e) => {setTitle(e.target.value)}}></input>
          </div>
          <div className='inputWrapper'>
            <label htmlFor='descriptionInput'>Опис</label>
            <textarea id='descriptionInput' value={description} onChange={(e) => {setDescription(e.target.value)}}></textarea>
          </div>
          <div className='inputWrapper'>
            <label htmlFor='materialInput'>Матеріал</label>
            <textarea id='materialInput' value={material} onChange={(e) => {setMaterial(e.target.value)}}></textarea>
          </div>
          <div className='inputWrapper'>
            <label htmlFor='categoryInput'>Категорія</label>
            <select id='categoryInput' value={categoryName} onChange={(e) => {setCategoryName(e.target.value)}}>
              <option></option>
              {availableCategories.map((category) => {
                return (
                  <option key={category.id}>{category.name}</option>
                )
              })}
            </select>
          </div>
          <div className='inputWrapper'>
            <label htmlFor='priceInput'>Ціна (гривні)</label>
            <input type='number' id='priceInput' value={price} onChange={(e) => {setPrice(e.target.value)}} min={0}></input>
          </div>
          <div className='inputWrapper'>
            <label htmlFor='quantityInput'>Кількість продукту</label>
            <input type='number' id='quantityInput' value={quantity} onChange={(e) => {setQuantity(e.target.value)}} min={0}></input>
          </div>
          {product === null ? (
            <button onClick={handleProductCreate}>
              Створити продукт
            </button>
          ) : (
            <button onClick={handleProductEdit}>
              Редагувати Продукт
            </button>
          )}
        </div>
      </div>
    </main>
  );
}

export default EditProductForm;
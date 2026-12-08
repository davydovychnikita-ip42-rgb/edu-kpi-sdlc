import { useNavigate } from 'react-router';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { logout } from '../Auth/authSlice';
import styles from './Profile.module.css';
import { enableStorefront } from './profileSlice';
import { setInitialChat } from '../Chat/chatSlice';

function Profile () {
  const dispatch = useAppDispatch();

  const user = useAppSelector((state) => state.auth.user);

  const navigate = useNavigate();

  const handleLogout = () => {
    dispatch(setInitialChat());
    dispatch(logout());
  };

  const handleActivateStorefront = () => {
    dispatch(enableStorefront());
    
    navigate('storefront');
  };

  const handleShowOrdersHistory = () => {
    navigate('orders-history');
  }

  return (
    <main>
      <div className='container'>
        <h2>Профіль</h2>
      </div>
      <div className='container'>
        <div className={styles.fieldInfo}>
          <h3>Електронна пошта</h3>
          <p>{user?.email}</p>
        </div>
        <div className={styles.fieldInfo}>
          <h3>Повне ім'я</h3>
          <p>{user?.full_name ?? 'Невідомо'}</p>
        </div>
        <div className={styles.fieldInfo}>
          <h3>Номер телефону</h3>
          <p>{user?.phone ?? 'Невідомо'}</p>
        </div>
      </div>
      <div className='container'>
        <button onClick={handleActivateStorefront}>
          Переглянути власну вітрину
        </button>
        <button onClick={handleShowOrdersHistory}>
          Переглянути історію замовлень
        </button>
      </div>
      <div className='container'>
        <button onClick={handleLogout}>
          Вийти з облікового запису
        </button>
      </div>
    </main>
  );
}

export default Profile;